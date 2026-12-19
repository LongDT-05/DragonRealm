// Động cơ 3 Đảo PNG Siêu Nét & Chuyển Đảo Trung Tâm (PixiJS v8 — 60 FPS GPU):
// - Gỡ bỏ hoàn toàn video nền mờ; render 3 đảo PNG cel-shading sắc nét (1344x756) trên nền trời sky_cel_day.png
// - 3-Island Focus Switcher: 1 Đảo Center (cao 82% viewport, centerY = 48%) + 2 Đảo Vệ Tinh (scale 0.30 ở 15%/85%, y: 26%)
// - Hiệu ứng chuyển đảo Focus Swap 550ms easeInOutCubic; CHỈ render đàn rồng thuộc activeIslandId trên Đảo Center
// - Ấn khóa cổ ngữ (seal_rune_lock.png) + ColorMatrixFilter phong ấn + 2 lớp mây ngược chiều trên đảo chưa mở khóa
// - Hoạt ảnh GPU 60 FPS: DisplacementFilter nước chảy vùng suối/thác + hạt vẽ tay (sakura, autumn, wisp, sparkle)
// - Vùng đi lại chuẩn cho từng đảo + tách đàn >= 85px ngay từ Frame 0 + Dev Layout Editor (L).
import {
  Application, Circle, ColorMatrixFilter, Container, DisplacementFilter, Graphics, MeshPlane, Rectangle, Sprite, Text, Texture,
} from 'pixi.js';
import {
  SPECIES, TIER_INFO, isSinh,
  type DragonInstance, type Element, type Tier,
} from '../data/dragons';
import type { TerritoryId } from '../data/progression';
import defaultLayoutRaw from '../config/islandLayout.json';
import { drawDragon, type DragonState } from '../renderer/dragonArt';
import { ENV_ASSETS, VFX_ASSETS, getCachedTexture, loadTextureSafe } from '../renderer/assetLoader';
import type { CosmicWeather, IslandId, Weather } from '../store/gameStore';

export const ISLAND_W = 1344;
export const ISLAND_H = 756;
export const LAYOUT_STORAGE_KEY = 'dragon_realm_3islands_layout_v1';

export interface LayoutEntry {
  label: string;
  nx: number;
  ny: number;
  nr: number;
  x: number;
  y: number;
  scale: number;
  zIndex: number;
}
export type IslandLayoutMap = Record<string, LayoutEntry>;
export interface SelectedLayoutItem { id: string; entry: LayoutEntry }

export interface IslandCallbacks {
  onPortal: () => void;
  onBreedingAltar: () => void;
  onTerritoryLock: (id: TerritoryId) => void;
  onFocusIsland: (id: IslandId) => void;
  onEssence: (n: number) => void;
  onSelect: (uid: string | null) => void;
  onLinks: (links: LinkInfo[]) => void;
  onLayoutSelect?: (item: SelectedLayoutItem | null) => void;
}
export interface LinkInfo { a: string; b: string; from: Element; to: Element }

const TIER_SCALE: Record<Tier, number> = { origin: 0.56, variant: 0.66, emperor: 0.78 };
const MIN_DRAGON_SEP = 88;
const BRIDGE_PT = { x: 0.50 * ISLAND_W, y: 0.49 * ISLAND_H };

const WALKABLE_POLYS: Record<IslandId, [number, number][]> = {
  main: [
    [0.36 * ISLAND_W, 0.43 * ISLAND_H],
    [0.47 * ISLAND_W, 0.43 * ISLAND_H],
    [0.47 * ISLAND_W, 0.468 * ISLAND_H],
    [0.52 * ISLAND_W, 0.468 * ISLAND_H],
    [0.52 * ISLAND_W, 0.37 * ISLAND_H],
    [0.62 * ISLAND_W, 0.37 * ISLAND_H],
    [0.62 * ISLAND_W, 0.55 * ISLAND_H],
    [0.52 * ISLAND_W, 0.55 * ISLAND_H],
    [0.52 * ISLAND_W, 0.512 * ISLAND_H],
    [0.47 * ISLAND_W, 0.512 * ISLAND_H],
    [0.47 * ISLAND_W, 0.65 * ISLAND_H],
    [0.36 * ISLAND_W, 0.65 * ISLAND_H],
  ],
  meadow: [
    [0.30 * ISLAND_W, 0.37 * ISLAND_H],
    [0.63 * ISLAND_W, 0.37 * ISLAND_H],
    [0.63 * ISLAND_W, 0.67 * ISLAND_H],
    [0.30 * ISLAND_W, 0.67 * ISLAND_H],
  ],
  sanctuary: [
    [0.32 * ISLAND_W, 0.35 * ISLAND_H],
    [0.67 * ISLAND_W, 0.35 * ISLAND_H],
    [0.67 * ISLAND_W, 0.60 * ISLAND_H],
    [0.32 * ISLAND_W, 0.60 * ISLAND_H],
  ],
};

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function lerpColor(a: number, b: number, k: number) {
  const r = lerp((a >> 16) & 255, (b >> 16) & 255, k);
  const g = lerp((a >> 8) & 255, (b >> 8) & 255, k);
  const bl = lerp(a & 255, b & 255, k);
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
}

function cloneDefaultLayout(): IslandLayoutMap {
  const raw = JSON.parse(JSON.stringify(defaultLayoutRaw)) as Record<string, Omit<LayoutEntry, 'x' | 'y'>>;
  const out: IslandLayoutMap = {};
  for (const [k, v] of Object.entries(raw)) {
    out[k] = {
      ...v,
      x: Math.round(v.nx * ISLAND_W),
      y: Math.round(v.ny * ISLAND_H),
    };
  }
  return out;
}

function loadSavedLayout(): IslandLayoutMap {
  const base = cloneDefaultLayout();
  try {
    const raw = localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw) as Partial<IslandLayoutMap>;
    for (const key of Object.keys(base)) {
      const ov = saved[key];
      if (ov && typeof ov.nx === 'number' && typeof ov.ny === 'number') {
        base[key] = {
          ...base[key],
          nx: ov.nx,
          ny: ov.ny,
          x: Math.round(ov.nx * ISLAND_W),
          y: Math.round(ov.ny * ISLAND_H),
          scale: typeof ov.scale === 'number' ? ov.scale : base[key].scale,
          zIndex: typeof ov.zIndex === 'number' ? ov.zIndex : base[key].zIndex,
        };
      }
    }
  } catch { /* ignore */ }
  return base;
}

function pointInPoly(x: number, y: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    const intersect = (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-6) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function clampToWalkable(islandId: IslandId, x: number, y: number): { x: number; y: number } {
  const poly = WALKABLE_POLYS[islandId];
  if (pointInPoly(x, y, poly)) return { x, y };
  let bestX = ISLAND_W * 0.5, bestY = ISLAND_H * 0.5, bestD2 = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % poly.length];
    const dx = bx - ax, dy = by - ay;
    const lenSq = dx * dx + dy * dy || 1;
    const u = clamp(((x - ax) * dx + (y - ay) * dy) / lenSq, 0, 1);
    const px = ax + u * dx, py = ay + u * dy;
    const d2 = (x - px) * (x - px) + (y - py) * (y - py);
    if (d2 < bestD2) { bestD2 = d2; bestX = px; bestY = py; }
  }
  return { x: bestX, y: bestY };
}

function randomWalkablePoint(islandId: IslandId): { x: number; y: number } {
  if (islandId === 'main') {
    if (Math.random() < 0.55) {
      return { x: rand(0.37, 0.465) * ISLAND_W, y: rand(0.45, 0.635) * ISLAND_H };
    }
    return { x: rand(0.525, 0.61) * ISLAND_W, y: rand(0.39, 0.535) * ISLAND_H };
  }
  if (islandId === 'meadow') {
    return { x: rand(0.32, 0.61) * ISLAND_W, y: rand(0.39, 0.65) * ISLAND_H };
  }
  return { x: rand(0.34, 0.65) * ISLAND_W, y: rand(0.37, 0.58) * ISLAND_H };
}

function createSoftRadialTexture(cssColor: string, size = 128): Texture {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, cssColor);
  grad.addColorStop(0.45, cssColor.replace('1)', '0.32)'));
  grad.addColorStop(1, cssColor.replace('1)', '0)'));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return Texture.from(c);
}

function createWaterNoiseTexture(size = 128): Texture {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const wx = Math.sin(u * 2 + Math.cos(v * 3)) * 0.5 + Math.cos(v * 4 - u) * 0.5;
      const wy = Math.cos(v * 2 + Math.sin(u * 3)) * 0.5 + Math.sin(u * 4 + v) * 0.5;
      const idx = (y * size + x) * 4;
      d[idx] = Math.round(128 + wx * 90);
      d[idx + 1] = Math.round(128 + wy * 90);
      d[idx + 2] = 128;
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = Texture.from(c);
  tex.source.addressMode = 'repeat';
  return tex;
}

// ------------------------------------------------------------------ Actor Rồng
class Actor {
  c = new Container();
  shadow = new Graphics();
  body = new Container();
  art = new Graphics();
  glow = new Graphics();
  mesh: MeshPlane | null = null;
  meshBase: Float32Array | null = null;
  meshW = 1;
  meshH = 1;
  spriteUrl = '';
  zzz: Text;
  hoverTag = new Container();
  hoverBg = new Graphics();
  hoverTxt: Text;
  hoverKey = '';
  hovered = false;
  hoverK = 0;
  ring = new Graphics();
  bounceT = 0;
  x = ISLAND_W * 0.5; y = ISLAND_H * 0.5; z = 0;
  vx = 0; vy = 0;
  tx = ISLAND_W * 0.5; ty = ISLAND_H * 0.5;
  finalTarget: { x: number; y: number } | null = null;
  state: DragonState = 'idle';
  held = false;
  timer = rand(0.9, 3.4);
  facing = -1;
  tilt = 0;
  phase = rand(0, 10);
  t = rand(0, 100);
  pending: 'eat' | 'sleep' | null = null;
  flyStage: 'up' | 'cruise' | 'down' = 'up';
  linked = 0;
  speciesScale: number;

  constructor(public inst: DragonInstance, public islandId: IslandId) {
    const sp = SPECIES[inst.speciesId];
    this.speciesScale = TIER_SCALE[sp.tier];
    this.body.addChild(this.art);
    this.zzz = new Text({
      text: 'z Z',
      style: { fontFamily: 'Baloo 2, Nunito, sans-serif', fontSize: 13, fontWeight: '800', fill: 0xfff8e6, stroke: { color: 0x3a5a8a, width: 3 } },
    });
    this.zzz.anchor.set(0.5);
    this.zzz.visible = false;

    this.hoverTxt = new Text({
      text: '',
      style: { fontFamily: 'Baloo 2, Nunito, sans-serif', fontSize: 11, fontWeight: '800', fill: 0x3b2410 },
    });
    this.hoverTxt.anchor.set(0.5);
    this.hoverTag.addChild(this.hoverBg, this.hoverTxt);
    this.hoverTag.visible = false;
    this.hoverTag.eventMode = 'none';

    this.c.addChild(this.ring, this.shadow, this.body, this.zzz, this.hoverTag);
    this.c.eventMode = 'static';
    this.c.cursor = 'pointer';
    this.c.hitArea = new Rectangle(-32, -66, 68, 74);
    this.body.scale.set(this.speciesScale);
    const p = randomWalkablePoint(islandId);
    this.x = p.x; this.y = p.y;
    this.tx = p.x; this.ty = p.y;
  }

  get sp() { return SPECIES[this.inst.speciesId]; }

  get gaitProfile(): 'glide' | 'biped' | 'quadruped' {
    if (this.sp.movementType === 'air' || this.sp.elements.includes('thuy')) return 'glide';
    if (this.sp.id === 'hoa_co_ban') return 'biped';
    return 'quadruped';
  }

  moveToward(dt: number, speed: number) {
    const dx = this.tx - this.x, dy = this.ty - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) {
      if (this.finalTarget) {
        this.tx = this.finalTarget.x;
        this.ty = this.finalTarget.y;
        this.finalTarget = null;
        return false;
      }
      this.vx = lerp(this.vx, 0, 1 - Math.exp(-dt * 8));
      this.vy = lerp(this.vy, 0, 1 - Math.exp(-dt * 8));
      return true;
    }
    const s = Math.min(d, speed * dt);
    const stepX = (dx / d) * s;
    const stepY = (dy / d) * s;
    this.x += stepX;
    this.y += stepY;
    this.vx = stepX / Math.max(0.001, dt);
    this.vy = stepY / Math.max(0.001, dt);
    if (Math.abs(dx) > 1.0) this.facing = dx > 0 ? 1 : -1;
    return false;
  }

  go(x: number, y: number, state: 'walk' | 'run' | 'fly', pending: 'eat' | 'sleep' | null = null) {
    const dest = clampToWalkable(this.islandId, x, y);
    if (this.islandId === 'main' && state !== 'fly') {
      const curLeft = this.x < 0.49 * ISLAND_W;
      const destLeft = dest.x < 0.49 * ISLAND_W;
      if (curLeft !== destLeft) {
        this.tx = BRIDGE_PT.x;
        this.ty = BRIDGE_PT.y;
        this.finalTarget = dest;
      } else {
        this.tx = dest.x;
        this.ty = dest.y;
        this.finalTarget = null;
      }
    } else {
      this.tx = dest.x;
      this.ty = dest.y;
      this.finalTarget = null;
    }
    this.state = state;
    this.pending = pending;
    this.flyStage = 'up';
  }

  pickNext(weather: Weather) {
    const night = weather === 'moon', storm = weather === 'storm', sunny = weather === 'sunny';
    const opts: [string, number][] = [
      ['walk', 38], ['run', sunny ? 14 : 6], ['fly', storm ? 3 : sunny ? 14 : 8],
      ['sleep', night ? 30 : storm ? 14 : 8], ['idle', 18],
    ];
    let total = 0; for (const o of opts) total += o[1];
    let r = Math.random() * total;
    let choice = 'idle';
    for (const [k, w] of opts) { r -= w; if (r <= 0) { choice = k; break; } }
    const pt = randomWalkablePoint(this.islandId);
    if (choice === 'walk') this.go(pt.x, pt.y, 'walk');
    else if (choice === 'run') this.go(pt.x, pt.y, 'run');
    else if (choice === 'fly') this.go(pt.x, pt.y, 'fly');
    else if (choice === 'sleep') this.go(pt.x, pt.y, 'walk', 'sleep');
    else { this.state = 'idle'; this.timer = rand(1.8, 4.5); }
  }

  update(dt: number, weather: Weather) {
    this.t += dt;
    let zTarget = 0;
    if (this.held) {
      zTarget = 22;
    } else {
      switch (this.state) {
        case 'idle':
          this.timer -= dt;
          if (this.timer <= 0) this.pickNext(weather);
          break;
        case 'walk':
        case 'run': {
          const sp = (this.state === 'run' ? 84 : 34) * (0.85 + (this.sp.attack.speed / 60) * 0.2);
          this.phase += dt * (this.state === 'run' ? 13 : 7.5);
          if (this.moveToward(dt, sp)) this.arrive();
          break;
        }
        case 'fly': {
          if (this.flyStage === 'up') {
            zTarget = 56;
            if (this.z > 50) this.flyStage = 'cruise';
          } else if (this.flyStage === 'cruise') {
            zTarget = 56 + Math.sin(this.t * 2) * 5;
            if (this.moveToward(dt, 96)) this.flyStage = 'down';
          } else {
            zTarget = 0;
            if (this.z < 1.5) { this.state = 'idle'; this.timer = rand(1.2, 3.2); }
          }
          break;
        }
        case 'eat':
        case 'sleep':
          this.timer -= dt;
          if (this.timer <= 0) { this.state = 'idle'; this.timer = rand(1.2, 3); }
          break;
      }
    }
    this.z = lerp(this.z, zTarget, 1 - Math.exp(-dt * (this.held ? 14 : 5)));
    if (this.z < 0.2 && zTarget === 0) this.z = 0;
  }

  arrive() {
    if (this.pending === 'sleep') { this.state = 'sleep'; this.timer = rand(12, 18); }
    else { this.state = 'idle'; this.timer = rand(1.5, 3.5); }
    this.pending = null;
  }

  syncSprite() {
    const sp = this.sp;
    const url = sp.sprites ? (this.inst.stage === 'baby' ? sp.sprites.baby : sp.sprites.adult) : '';
    if (!url) {
      if (this.mesh) this.mesh.visible = false;
      this.art.visible = true;
      return;
    }
    if (url !== this.spriteUrl) {
      this.spriteUrl = url;
      const cached = getCachedTexture(url);
      if (cached) this.applyTexture(cached);
      else loadTextureSafe(url).then((tex) => { if (tex && this.spriteUrl === url) this.applyTexture(tex); });
    }
  }

  private applyTexture(tex: Texture) {
    if (this.mesh) {
      this.body.removeChild(this.mesh);
      this.mesh.destroy();
      this.mesh = null;
      this.meshBase = null;
    }
    const mesh = new MeshPlane({ texture: tex, verticesX: 10, verticesY: 10 });
    mesh.pivot.set(tex.width * 0.5, tex.height * 0.88);
    const posBuf = mesh.geometry.getBuffer('aPosition');
    this.meshBase = new Float32Array(posBuf.data as Float32Array);
    this.meshW = Math.max(1, tex.width);
    this.meshH = Math.max(1, tex.height);
    this.mesh = mesh;
    this.body.addChild(mesh);
    this.art.visible = false;
  }

  private deformMesh(vis: DragonState) {
    if (!this.mesh || !this.meshBase) return;
    const posBuf = this.mesh.geometry.getBuffer('aPosition');
    const data = posBuf.data as Float32Array;
    const base = this.meshBase;
    const w = this.meshW, h = this.meshH, t = this.t;
    const profile = this.gaitProfile;
    const flying = vis === 'fly';
    const moving = vis === 'walk' || vis === 'run';
    const sleeping = vis === 'sleep';
    const breath = Math.sin(t * 2.2);
    const ampScale = Math.min(w, h) * 0.013;
    const wingFreq = profile === 'glide' ? (flying ? 6.2 : 2.0) : (flying ? 8.5 : 2.1);

    for (let i = 0; i < data.length; i += 2) {
      const bx = base[i], by = base[i + 1];
      const u = bx / w, v = by / h;
      let dx = 0, dy = 0;

      const cx = u - 0.44, cy = v - 0.55;
      const chestMask = Math.max(0, 1 - (cx * cx * 5 + cy * cy * 5));
      dx += cx * breath * ampScale * 2.0 * chestMask;
      dy += cy * breath * ampScale * 2.4 * chestMask;

      if (v < 0.58) {
        const wingMask = (0.58 - v) / 0.58;
        const flapAmp = profile === 'glide' ? (flying ? 3.8 : 0.9) : (flying ? 2.8 : 0.5);
        dy += Math.sin(t * wingFreq - u * 3.0) * flapAmp * ampScale * wingMask;
      }
      if (u > 0.56) {
        const tailMask = (u - 0.56) / 0.44;
        const tailPhase = profile === 'biped' && moving ? this.phase * 1.15 : t * 2.8;
        dy += Math.sin(tailPhase - u * 5.0) * (moving ? 2.2 : 1.2) * ampScale * tailMask * tailMask;
      }
      if (sleeping) dy += (1 - v) * 2.0 * ampScale;

      data[i] = bx + dx;
      data[i + 1] = by + dy;
    }
    posBuf.update();
  }

  triggerFeed() { this.state = 'eat'; this.timer = 4.0; this.bounceT = 1.0; }
  triggerBounce() { this.bounceT = 1.0; }

  render(dt: number, selected: boolean, envTint: number) {
    this.syncSprite();
    const vis: DragonState = this.held ? 'fly' : this.state;
    const profile = this.gaitProfile;
    const stageMult = this.inst.stage === 'baby' ? 0.78 : 1;
    const sc = this.speciesScale * stageMult;
    const usingMesh = !!(this.mesh && this.mesh.visible);

    const targetTilt = vis === 'fly'
      ? clamp(this.vx / 240, -0.15, 0.15)
      : vis === 'run' || vis === 'walk'
        ? clamp(this.vx / 380, -0.07, 0.07)
        : 0;
    this.tilt = lerp(this.tilt, targetTilt, 0.14);

    let bounceY = 0;
    let bounceSquash = 0;
    if (this.bounceT > 0) {
      this.bounceT = Math.max(0, this.bounceT - 0.032);
      bounceY = Math.sin(this.bounceT * Math.PI) * 16;
      bounceSquash = this.bounceT < 0.25 ? Math.sin((this.bounceT / 0.25) * Math.PI) * 0.07 : 0;
    }

    if (usingMesh && this.mesh) {
      this.deformMesh(vis);
      const moving = vis === 'walk' || vis === 'run';
      let bob = 0;
      let gaitSquash = 0;
      if (profile === 'glide') bob = vis === 'fly' ? Math.sin(this.t * 2.6) * 6 : Math.sin(this.t * 2.2) * 1.8;
      else if (profile === 'biped' && moving) {
        const hop = Math.abs(Math.sin(this.phase));
        bob = hop * (vis === 'run' ? 8 : 5);
        gaitSquash = (0.45 - hop) * 0.08;
      } else if (moving) {
        bob = Math.abs(Math.sin(this.phase)) * 2.0;
      }
      const totalSquash = bounceSquash + gaitSquash;
      const baseH = this.inst.stage === 'baby' ? 76 : 118;
      const baseS = baseH / Math.max(1, this.meshH);
      this.mesh.scale.set(baseS * (1 + totalSquash), baseS * (1 - totalSquash));
      this.mesh.y = -bob + (vis === 'sleep' ? 4 : 0);
      this.mesh.tint = envTint;
    } else {
      drawDragon(this.art, this.glow, this.sp, { t: this.t, state: vis, walkPhase: this.phase });
      this.art.tint = envTint;
    }

    this.c.x = this.x; this.c.y = this.y;
    this.c.zIndex = this.y;
    const flipX = usingMesh ? (this.facing > 0 ? -1 : 1) : (this.facing > 0 ? 1 : -1);
    this.body.scale.x = flipX * Math.abs(sc);
    this.body.scale.y = Math.abs(sc);
    this.body.y = -(this.z + bounceY);
    this.body.rotation = this.tilt;

    const height = clamp((this.z + bounceY) / 70, 0, 1);
    const sleeping = this.state === 'sleep' && !this.held;
    const w = (sleeping ? 30 : 24) * sc * (1 - height * 0.45);
    this.shadow.clear();
    this.shadow.ellipse(0, 1, w * 1.18, w * 0.32).fill({ color: 0x1a301a, alpha: 0.22 * (1 - height * 0.6) });
    this.shadow.ellipse(0, 1, w * 0.78, w * 0.2).fill({ color: 0x122413, alpha: 0.42 * (1 - height * 0.7) });

    this.ring.clear();
    if (selected) {
      this.ring.ellipse(0, 2, 36 * sc, 11 * sc).stroke({ width: 2.2, color: 0xffd04a, alpha: 0.9 });
    }

    this.zzz.visible = sleeping;
    if (sleeping) {
      const k = (this.t * 0.55) % 1;
      this.zzz.position.set(18 * this.facing + Math.sin(this.t * 2) * 3, -38 - k * 20);
      this.zzz.alpha = 1 - k;
      this.zzz.scale.set(0.75 + k * 0.35);
    }

    const headY = -(this.z + bounceY) - (this.inst.stage === 'baby' ? 58 : 82) * sc;
    this.hoverK = lerp(this.hoverK, this.hovered && !this.held ? 1 : 0, 1 - Math.exp(-dt * 12));
    this.hoverTag.visible = this.hoverK > 0.02;
    if (this.hoverTag.visible) {
      const tierInfo = TIER_INFO[this.sp.tier];
      const tagStr = `${this.inst.name} · Lv.${this.inst.level} · ${tierInfo.name}`;
      if (tagStr !== this.hoverKey) {
        this.hoverKey = tagStr;
        this.hoverTxt.text = tagStr;
        const padW = Math.max(88, this.hoverTxt.width + 18);
        this.hoverBg.clear();
        this.hoverBg.roundRect(-padW / 2, -12, padW, 24, 9)
          .fill({ color: 0xfbf0d4, alpha: 0.96 })
          .stroke({ width: 2, color: 0xc89b44, alpha: 0.98 });
      }
      this.hoverTag.alpha = this.hoverK;
      this.hoverTag.position.set(0, headY - 12 - (1 - this.hoverK) * 5);
    }
  }
}

// ------------------------------------------------------------------ VFX Particles (Sprite vẽ tay 100%)
interface SpriteParticle {
  s: Sprite;
  kind: 'petal' | 'leaf' | 'wisp' | 'sparkle';
  box: { x0: number; x1: number; y0: number; y1: number };
  age: number;
  max: number;
  vx: number;
  vy: number;
  spin: number;
  baseScale: number;
  phase: number;
}

interface SoftGlow { s: Sprite; phase: number; minA: number; maxA: number }

interface HitboxNode {
  id: string;
  target: Container;
  hovered: boolean;
  hoverK: number;
  hoverGlow: Sprite;
  hoverTip: Container;
}

type SlotPos = 'center' | 'left' | 'right';

interface IslandNode {
  id: IslandId;
  root: Container;
  artWrap: Container;
  baseSprite: Sprite;
  waterSprite: Sprite;
  waterMask: Graphics;
  vfxLayer: Container;
  hitboxLayer: Container;
  dragonLayer: Container;
  editorG: Graphics;
  labelLayer: Container;
  sealWrap: Container;
  sealCloudA: Sprite;
  sealCloudB: Sprite;
  sealSprite: Sprite;
  sealTip: Container;
  sealFilter: ColorMatrixFilter;
  sealHovered: boolean;
  sealHoverK: number;
  unlockK: number;
  bobPhase: number;
  glows: SoftGlow[];
  particles: SpriteParticle[];
  // Animation state cho Focus Swap (550ms easeInOutCubic)
  slot: SlotPos;
  curX: number; curY: number; curScale: number;
  fromX: number; fromY: number; fromScale: number;
  toX: number; toY: number; toScale: number;
  swapT: number; // 0..1 (1 = settled)
  contentAlpha: number;
}

interface SkyCloud { s: Sprite; speed: number; baseYFrac: number }

export class IslandEngine {
  private app!: Application;
  private host!: HTMLElement;
  private destroyed = false;
  private ready = false;

  private skyLayer = new Container();
  private skySprite: Sprite | null = null;
  private skyClouds: SkyCloud[] = [];
  private skyWeatherFilter = new ColorMatrixFilter();

  private islandsStage = new Container();
  private islands: Record<IslandId, IslandNode | null> = { main: null, meadow: null, sanctuary: null };
  private waterDispSprite: Sprite | null = null;
  private waterDispFilter: DisplacementFilter | null = null;

  private rainG = new Graphics();
  private rain: { x: number; y: number; v: number }[] = [];

  private layoutMap: IslandLayoutMap = loadSavedLayout();
  private hitboxNodes = new Map<string, HitboxNode>();
  private layoutEditMode = false;
  private selectedLayoutId: string | null = null;
  private layoutDrag: { id: string; ox: number; oy: number } | null = null;

  private activeIslandId: IslandId = 'main';
  private unlockedState: Record<TerritoryId, boolean> = { sanctuary: false, meadow: false };
  private dragonIslandMap: Record<string, IslandId> = {};

  private actors = new Map<string, Actor>();
  private pendingDragons: DragonInstance[] = [];
  private harvestPopups: { c: Container; x: number; y: number; age: number; max: number }[] = [];

  private weather: Weather = 'sunny';
  private cosmicWeather: CosmicWeather = 'nebula';
  private genesis = false;
  private genesisK = 0;
  private nightK = 0;
  private stormK = 0;
  private t = 0;
  private prodAcc = 0;
  private prodTimer = 0;

  private selected: string | null = null;
  private followUid: string | null = null;
  private userZoom = 1;
  private camZoom = 1;
  private panX = 0;
  private panY = 0;
  private camOffX = 0;
  private camOffY = 0;
  private par = { x: 0, y: 0, tx: 0, ty: 0 };
  private panning: { sx: number; sy: number; ox: number; oy: number; moved: boolean } | null = null;
  private drag: { a: Actor; ox: number; oy: number; sx: number; sy: number; moved: boolean } | null = null;
  private linkKey = '';

  private onWheelBound = (e: WheelEvent) => this.onWheel(e);

  constructor(private cb: IslandCallbacks) {}

  async init(host: HTMLElement) {
    this.host = host;
    const app = new Application();
    await app.init({
      resizeTo: host,
      backgroundColor: 0x6ec3e8,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
      powerPreference: 'high-performance',
    });
    if (this.destroyed) { app.destroy(true); return; }
    this.app = app;
    host.appendChild(app.canvas);
    app.stage.eventMode = 'static';
    app.stage.hitArea = app.screen;

    this.islandsStage.sortableChildren = true;
    this.skyLayer.filters = [this.skyWeatherFilter];
    app.stage.addChild(this.skyLayer, this.islandsStage, this.rainG);

    await this.loadAllAssets();

    app.canvas.addEventListener('wheel', this.onWheelBound, { passive: false });
    app.stage.on('pointermove', (e) => this.onMove(e.global.x, e.global.y));
    app.stage.on('pointerup', () => this.onUp());
    app.stage.on('pointerupoutside', () => this.onUp());
    app.stage.on('pointerdown', (e) => {
      if (e.target === app.stage) {
        if (this.layoutEditMode) this.selectLayoutItem(null);
        this.panning = { sx: e.global.x, sy: e.global.y, ox: this.panX, oy: this.panY, moved: false };
      }
    });
    app.renderer.on('resize', () => this.layout(true));
    this.layout(true);
    this.ready = true;
    this.syncDragons(this.pendingDragons);
    app.ticker.add((tk) => this.update(Math.min(0.05, tk.deltaMS / 1000)));
  }

  destroy() {
    this.destroyed = true;
    if (this.ready) {
      this.app.canvas.removeEventListener('wheel', this.onWheelBound);
      this.app.destroy({ removeView: true }, { children: true, texture: true });
    }
    this.ready = false;
  }

  // -------------------------------------------------------------- 3-Island Focus Switcher API
  setActiveIsland(id: IslandId) {
    if (id !== 'main' && !this.unlockedState[id]) return;
    if (id === this.activeIslandId) return;
    const prevId = this.activeIslandId;
    this.activeIslandId = id;
    this.selected = null;
    this.followUid = null;
    this.userZoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.cb.onSelect(null);

    const nextNode = this.islands[id];
    const prevNode = this.islands[prevId];
    if (nextNode && prevNode) {
      const vacatedSlot = nextNode.slot === 'center' ? 'left' : nextNode.slot;
      nextNode.slot = 'center';
      prevNode.slot = vacatedSlot;
      nextNode.contentAlpha = 0; // fadeIn 250ms cho đàn rồng & hitbox đảo mới
      this.startFocusSwapTween();
    }
    this.syncDragons(this.pendingDragons);
  }

  setDragonIslandMap(map: Record<string, IslandId>) {
    this.dragonIslandMap = map;
    if (this.ready) this.syncDragons(this.pendingDragons);
  }

  private getSlotTransform(slot: SlotPos): { x: number; y: number; scale: number } {
    const w = this.app.screen.width || 1280;
    const h = this.app.screen.height || 720;
    // Đảo Center cao 82% chiều cao viewport, centerY = 48% để lộ trọn đáy đá & sương cầu vồng
    const centerScale = Math.min((h * 0.82) / ISLAND_H, (w * 0.88) / ISLAND_W);
    if (slot === 'center') {
      return { x: w * 0.5, y: h * 0.48, scale: centerScale };
    }
    const satScale = centerScale * 0.30;
    return {
      x: slot === 'left' ? w * 0.15 : w * 0.85,
      y: h * 0.26,
      scale: satScale,
    };
  }

  private startFocusSwapTween() {
    (['main', 'meadow', 'sanctuary'] as IslandId[]).forEach((id) => {
      const n = this.islands[id];
      if (!n) return;
      const dst = this.getSlotTransform(n.slot);
      n.fromX = n.curX; n.fromY = n.curY; n.fromScale = n.curScale;
      n.toX = dst.x; n.toY = dst.y; n.toScale = dst.scale;
      n.swapT = 0;
      n.root.zIndex = n.slot === 'center' ? 20 : 5;
    });
  }

  // -------------------------------------------------------------- Dev Layout Editor API (Phím L)
  setLayoutEditMode(on: boolean) {
    this.layoutEditMode = on;
    if (!on) this.selectLayoutItem(null);
    const main = this.islands.main;
    if (main) main.editorG.visible = on;
  }

  private selectLayoutItem(id: string | null) {
    this.selectedLayoutId = id;
    if (!id || !this.layoutMap[id]) { this.cb.onLayoutSelect?.(null); return; }
    this.cb.onLayoutSelect?.({ id, entry: { ...this.layoutMap[id] } });
  }

  private persistLayout() {
    try { localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(this.layoutMap)); } catch { /* ignore */ }
    if (this.selectedLayoutId && this.layoutMap[this.selectedLayoutId]) {
      this.cb.onLayoutSelect?.({ id: this.selectedLayoutId, entry: { ...this.layoutMap[this.selectedLayoutId] } });
    }
  }

  private applyHitboxLayout(id: string) {
    const node = this.hitboxNodes.get(id);
    const e = this.layoutMap[id];
    if (!node || !e) return;
    node.target.position.set(e.x, e.y);
    node.target.scale.set(e.scale);
  }

  nudgeSelectedScale(delta: number) {
    if (!this.layoutEditMode || !this.selectedLayoutId) return;
    const e = this.layoutMap[this.selectedLayoutId];
    if (!e) return;
    e.scale = Math.round(clamp(e.scale + delta, 0.4, 2.2) * 100) / 100;
    this.applyHitboxLayout(this.selectedLayoutId);
    this.persistLayout();
  }

  nudgeSelectedZ(delta: number) {
    if (!this.layoutEditMode || !this.selectedLayoutId) return;
    const e = this.layoutMap[this.selectedLayoutId];
    if (!e) return;
    e.zIndex = Math.round(e.zIndex + delta);
    this.persistLayout();
  }

  exportLayoutJson(): string { return JSON.stringify(this.layoutMap, null, 2); }

  resetLayout() {
    this.layoutMap = cloneDefaultLayout();
    try { localStorage.removeItem(LAYOUT_STORAGE_KEY); } catch { /* ignore */ }
    for (const id of this.hitboxNodes.keys()) this.applyHitboxLayout(id);
    this.selectLayoutItem(this.selectedLayoutId);
  }

  // -------------------------------------------------------------- Public Game API
  syncDragons(list: DragonInstance[]) {
    this.pendingDragons = list;
    if (!this.ready) return;
    const centerNode = this.islands[this.activeIslandId];
    if (!centerNode) return;

    // CHỈ render đàn rồng thuộc activeIslandId trên Đảo Center (2 đảo vệ tinh KHÔNG hiện rồng)
    const activeList = list.filter((d) => (this.dragonIslandMap[d.uid] ?? 'main') === this.activeIslandId);
    const activeIds = new Set(activeList.map((d) => d.uid));

    for (const [uid, a] of this.actors) {
      if (!activeIds.has(uid) || a.islandId !== this.activeIslandId) {
        a.c.destroy({ children: true });
        this.actors.delete(uid);
      }
    }

    let addedAny = false;
    for (const d of activeList) {
      const ex = this.actors.get(d.uid);
      if (ex) { ex.inst = d; continue; }
      const a = new Actor(d, this.activeIslandId);
      const pt = this.pickSpreadSpawn(this.activeIslandId);
      a.x = pt.x; a.y = pt.y;
      a.tx = pt.x; a.ty = pt.y;
      a.c.on('pointerdown', (e) => this.onDownDragon(a, e.global.x, e.global.y));
      a.c.on('pointerover', () => { a.hovered = true; });
      a.c.on('pointerout', () => { a.hovered = false; });
      centerNode.dragonLayer.addChild(a.c);
      this.actors.set(d.uid, a);
      addedAny = true;
    }

    // Áp dụng lực đẩy tách đàn >= 85px NGAY LÚC KHỞI TẠO (Frame 0) để đàn rồng đứng dàn đều đẹp mắt
    if (addedAny) this.relaxDragonPositions(24);
  }

  private pickSpreadSpawn(islandId: IslandId): { x: number; y: number } {
    let best = randomWalkablePoint(islandId);
    let bestMinD = -1;
    for (let tries = 0; tries < 24; tries++) {
      const cand = this.avoidObstacles(islandId, randomWalkablePoint(islandId).x, randomWalkablePoint(islandId).y);
      let minD = Infinity;
      for (const o of this.actors.values()) {
        minD = Math.min(minD, Math.hypot(o.x - cand.x, o.y - cand.y));
      }
      if (minD >= MIN_DRAGON_SEP) return cand;
      if (minD > bestMinD) { bestMinD = minD; best = cand; }
    }
    return best;
  }

  private relaxDragonPositions(iterations: number) {
    const list = [...this.actors.values()];
    for (let iter = 0; iter < iterations; iter++) {
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const A = list[i], B = list[j];
          const dx = A.x - B.x, dy = A.y - B.y, d = Math.hypot(dx, dy);
          if (d < MIN_DRAGON_SEP) {
            const nx = d > 0.01 ? dx / d : Math.cos(i * 1.9 + j);
            const ny = d > 0.01 ? dy / d : Math.sin(i * 1.9 + j);
            const push = (MIN_DRAGON_SEP - d) * 0.52;
            const pA = this.avoidObstacles(A.islandId, A.x + nx * push, A.y + ny * push);
            const pB = this.avoidObstacles(B.islandId, B.x - nx * push, B.y - ny * push);
            A.x = pA.x; A.y = pA.y; A.tx = pA.x; A.ty = pA.y;
            B.x = pB.x; B.y = pB.y; B.tx = pB.x; B.ty = pB.y;
          }
        }
      }
    }
  }

  setTerritories(unlocked: Record<TerritoryId, boolean>) {
    (['sanctuary', 'meadow'] as TerritoryId[]).forEach((id) => {
      this.unlockedState[id] = Boolean(unlocked[id]);
    });
  }

  setWeather(w: Weather, instant = false) {
    this.weather = w;
    if (instant) { this.nightK = w === 'moon' ? 1 : 0; this.stormK = w === 'storm' ? 1 : 0; }
  }
  setCosmicWeather(cw: CosmicWeather) { this.cosmicWeather = cw; }
  setGenesis(on: boolean) { this.genesis = on; }
  setSelected(uid: string | null) { this.selected = uid; if (!uid) this.followUid = null; }
  setFollow(uid: string | null) { this.followUid = uid; }
  triggerFeed(uid: string) { this.actors.get(uid)?.triggerFeed(); }
  getState(uid: string) { return this.actors.get(uid)?.state ?? 'idle'; }
  zoomBy(delta: number) { this.followUid = null; this.userZoom = clamp(this.userZoom + delta, 0.85, 1.85); }
  resetCamera() { this.followUid = null; this.userZoom = 1; this.panX = 0; this.panY = 0; }

  // -------------------------------------------------------------- Asset Loading & 3-Island Construction
  private createAntiqueTooltip(text: string): Container {
    const c = new Container();
    const t = new Text({
      text,
      style: { fontFamily: 'Baloo 2, Nunito, sans-serif', fontSize: 13, fontWeight: '800', fill: 0x3b2410 },
    });
    t.anchor.set(0.5);
    const padW = Math.max(108, t.width + 22);
    const bg = new Graphics();
    bg.roundRect(-padW / 2, -14, padW, 28, 10)
      .fill({ color: 0xfbf0d4, alpha: 0.96 })
      .stroke({ width: 2.2, color: 0xc89b44, alpha: 0.98 });
    c.addChild(bg, t);
    c.visible = false;
    c.eventMode = 'none';
    return c;
  }

  private async loadAllAssets() {
    const [
      skyTex, mainTex, meadowTex, sancTex, sealTex, cloudWide, cloudFluffy, fogTex,
      petalTex, leafTex, wispTex, sparkleTex,
    ] = await Promise.all([
      loadTextureSafe(ENV_ASSETS.skyCelDay),
      loadTextureSafe(ENV_ASSETS.islandMain),
      loadTextureSafe(ENV_ASSETS.islandMeadow),
      loadTextureSafe(ENV_ASSETS.islandSanctuary),
      loadTextureSafe(ENV_ASSETS.sealRuneLock),
      loadTextureSafe(ENV_ASSETS.cloudWide),
      loadTextureSafe(ENV_ASSETS.cloudFluffy),
      loadTextureSafe(ENV_ASSETS.fogLock),
      loadTextureSafe(VFX_ASSETS.petalSakura),
      loadTextureSafe(VFX_ASSETS.leafAutumn),
      loadTextureSafe(VFX_ASSETS.wispFire),
      loadTextureSafe(VFX_ASSETS.sparkleStar),
    ]);
    if (this.destroyed) return;

    // 1. Nền trời chung sky_cel_day.png + 3 cụm mây mềm trôi chậm (alpha 0.35)
    if (skyTex) {
      this.skySprite = new Sprite(skyTex);
      this.skyLayer.addChild(this.skySprite);
    }
    const sw = this.app.screen.width || 1280, sh = this.app.screen.height || 720;
    const cloudDefs = [
      { t: cloudWide, yFrac: 0.16, w: 380, speed: 6 },
      { t: cloudFluffy, yFrac: 0.42, w: 290, speed: 9 },
      { t: cloudWide, yFrac: 0.78, w: 440, speed: 7 },
    ];
    cloudDefs.forEach((cd, idx) => {
      if (!cd.t) return;
      const s = new Sprite(cd.t);
      s.anchor.set(0.5);
      s.scale.set(cd.w / Math.max(1, cd.t.width));
      s.alpha = 0.35;
      s.x = ((idx + 0.25) / cloudDefs.length) * (sw + 320) - 160;
      s.y = sh * cd.yFrac;
      this.skyLayer.addChild(s);
      this.skyClouds.push({ s, speed: cd.speed, baseYFrac: cd.yFrac });
    });

    // 2. Bộ DisplacementFilter GPU dùng chung cho vùng nước chảy của 3 đảo (speed 0.6, biên độ 2.8–3.2px)
    const noiseTex = createWaterNoiseTexture(128);
    this.waterDispSprite = new Sprite(noiseTex);
    this.waterDispSprite.scale.set(2.0);
    this.app.stage.addChild(this.waterDispSprite);
    this.waterDispSprite.visible = false;
    this.waterDispFilter = new DisplacementFilter({ sprite: this.waterDispSprite, scale: { x: 2.8, y: 3.2 } });

    // 3. Dựng 3 Đảo độc lập trong container riêng 1344x756
    const vfxTex = { petal: petalTex, leaf: leafTex, wisp: wispTex, sparkle: sparkleTex };
    if (mainTex) {
      this.islands.main = this.buildIslandNode('main', mainTex, 'center', sealTex, fogTex, vfxTex, 0);
    }
    if (meadowTex) {
      this.islands.meadow = this.buildIslandNode('meadow', meadowTex, 'left', sealTex, fogTex, vfxTex, 2.1);
    }
    if (sancTex) {
      this.islands.sanctuary = this.buildIslandNode('sanctuary', sancTex, 'right', sealTex, fogTex, vfxTex, 4.2);
    }
  }

  private buildIslandNode(
    id: IslandId,
    tex: Texture,
    initialSlot: SlotPos,
    sealTex: Texture | null,
    fogTex: Texture | null,
    vfxTex: { petal: Texture | null; leaf: Texture | null; wisp: Texture | null; sparkle: Texture | null },
    bobPhase: number,
  ): IslandNode {
    const root = new Container();
    root.pivot.set(ISLAND_W / 2, ISLAND_H / 2);
    root.zIndex = initialSlot === 'center' ? 20 : 5;

    const artWrap = new Container();
    const baseSprite = new Sprite(tex);
    baseSprite.width = ISLAND_W;
    baseSprite.height = ISLAND_H;

    // Lớp nước chảy GPU (bản sao sprite đảo được mask đúng vùng dòng suối + thác nước, gắn DisplacementFilter)
    const waterSprite = new Sprite(tex);
    waterSprite.width = ISLAND_W;
    waterSprite.height = ISLAND_H;
    const waterMask = new Graphics();
    this.drawIslandWaterMask(id, waterMask);
    waterSprite.mask = waterMask;
    if (this.waterDispFilter) waterSprite.filters = [this.waterDispFilter];

    const vfxLayer = new Container();
    const hitboxLayer = new Container();
    const dragonLayer = new Container();
    dragonLayer.sortableChildren = true;
    const editorG = new Graphics();
    editorG.visible = false;
    const labelLayer = new Container();

    artWrap.addChild(baseSprite, waterSprite, waterMask, vfxLayer);

    // Ấn khóa hòa nhập cho Đảo Vệ Tinh chưa mở khóa (KHÔNG dùng trụ đá lạc tông)
    const sealFilter = new ColorMatrixFilter();
    const sealWrap = new Container();
    const sealCloudA = new Sprite(fogTex ?? Texture.EMPTY);
    sealCloudA.anchor.set(0.5);
    sealCloudA.scale.set(920 / Math.max(1, fogTex?.width ?? 1));
    sealCloudA.position.set(ISLAND_W * 0.48, ISLAND_H * 0.52);
    sealCloudA.alpha = 0.55;

    const sealCloudB = new Sprite(fogTex ?? Texture.EMPTY);
    sealCloudB.anchor.set(0.5);
    sealCloudB.scale.set(-860 / Math.max(1, fogTex?.width ?? 1), 860 / Math.max(1, fogTex?.width ?? 1));
    sealCloudB.position.set(ISLAND_W * 0.52, ISLAND_H * 0.56);
    sealCloudB.alpha = 0.48;

    const sealSprite = new Sprite(sealTex ?? Texture.EMPTY);
    sealSprite.anchor.set(0.5);
    sealSprite.scale.set(310 / Math.max(1, sealTex?.width ?? 1));
    sealSprite.position.set(ISLAND_W * 0.5, ISLAND_H * 0.48);

    const lockTitle = id === 'meadow' ? 'Mở Khóa Đảo Bốn Mùa' : 'Mở Khóa Đảo Thánh Điện';
    const sealTip = this.createAntiqueTooltip(lockTitle);
    sealTip.position.set(ISLAND_W * 0.5, ISLAND_H * 0.24);
    sealTip.scale.set(2.4); // phóng chữ sắc nét khi đảo ở kích thước vệ tinh 0.30

    sealWrap.addChild(sealCloudA, sealCloudB, sealSprite, sealTip);
    sealWrap.visible = id !== 'main' && !this.unlockedState[id];

    root.addChild(artWrap, hitboxLayer, dragonLayer, editorG, labelLayer, sealWrap);
    this.islandsStage.addChild(root);

    const glows: SoftGlow[] = [];
    const particles: SpriteParticle[] = [];
    this.populateIslandVfx(id, vfxLayer, glows, particles, vfxTex);

    if (id === 'main') {
      this.populateMainHitboxes(hitboxLayer);
    }

    const tf = this.getSlotTransform(initialSlot);
    const node: IslandNode = {
      id, root, artWrap, baseSprite, waterSprite, waterMask,
      vfxLayer, hitboxLayer, dragonLayer, editorG, labelLayer,
      sealWrap, sealCloudA, sealCloudB, sealSprite, sealTip, sealFilter,
      sealHovered: false, sealHoverK: 0,
      unlockK: id === 'main' || this.unlockedState[id] ? 1 : 0,
      bobPhase, glows, particles,
      slot: initialSlot,
      curX: tf.x, curY: tf.y, curScale: tf.scale,
      fromX: tf.x, fromY: tf.y, fromScale: tf.scale,
      toX: tf.x, toY: tf.y, toScale: tf.scale,
      swapT: 1,
      contentAlpha: initialSlot === 'center' ? 1 : 0,
    };

    // Click & hover cho Đảo Vệ Tinh (chuyển đảo nếu đã mở khóa; mở popup Mở Rộng nếu đang bị khóa)
    artWrap.eventMode = 'static';
    artWrap.hitArea = new Rectangle(ISLAND_W * 0.08, ISLAND_H * 0.08, ISLAND_W * 0.84, ISLAND_H * 0.84);
    artWrap.on('pointerover', () => {
      if (node.slot !== 'center') {
        artWrap.cursor = 'pointer';
        if (id !== 'main' && !this.unlockedState[id]) {
          node.sealHovered = true;
          node.sealTip.visible = true;
        }
      } else {
        artWrap.cursor = 'default';
      }
    });
    artWrap.on('pointerout', () => {
      node.sealHovered = false;
      node.sealTip.visible = false;
    });
    artWrap.on('pointerdown', (e) => {
      if (node.slot === 'center') return;
      e.stopPropagation();
      if (id !== 'main' && !this.unlockedState[id]) {
        this.cb.onTerritoryLock(id);
      } else {
        this.cb.onFocusIsland(id);
      }
    });

    return node;
  }

  private drawIslandWaterMask(id: IslandId, g: Graphics) {
    g.clear();
    if (id === 'main') {
      // Dòng suối giữa đảo + thác nước đổ xuống đáy
      g.ellipse(ISLAND_W * 0.50, ISLAND_H * 0.41, 44, 58).fill(0xffffff);
      g.ellipse(ISLAND_W * 0.495, ISLAND_H * 0.59, 46, 86).fill(0xffffff);
      g.ellipse(ISLAND_W * 0.485, ISLAND_H * 0.77, 56, 78).fill(0xffffff);
    } else if (id === 'meadow') {
      // Suối hồ băng & thác nhỏ phía trước Đảo Bốn Mùa
      g.ellipse(ISLAND_W * 0.52, ISLAND_H * 0.55, 68, 44).fill(0xffffff);
      g.ellipse(ISLAND_W * 0.48, ISLAND_H * 0.72, 48, 72).fill(0xffffff);
    } else {
      // Dòng nước thánh quanh sân Đảo Thánh Điện
      g.ellipse(ISLAND_W * 0.50, ISLAND_H * 0.66, 62, 56).fill(0xffffff);
    }
  }

  private populateIslandVfx(
    id: IslandId,
    layer: Container,
    glows: SoftGlow[],
    particles: SpriteParticle[],
    tex: { petal: Texture | null; leaf: Texture | null; wisp: Texture | null; sparkle: Texture | null },
  ) {
    const addGlow = (nx: number, ny: number, rgba: string, radius: number, minA = 0.15, maxA = 0.28) => {
      const sp = new Sprite(createSoftRadialTexture(rgba, 128));
      sp.anchor.set(0.5);
      sp.blendMode = 'add';
      sp.position.set(nx * ISLAND_W, ny * ISLAND_H);
      sp.width = radius * 2;
      sp.height = radius * 2;
      sp.alpha = minA;
      layer.addChild(sp);
      glows.push({ s: sp, phase: rand(0, Math.PI * 2), minA, maxA });
    };

    const addParticles = (
      t: Texture | null,
      kind: SpriteParticle['kind'],
      count: number,
      box: { x0: number; x1: number; y0: number; y1: number },
      sizePx: [number, number],
      vxRange: [number, number],
      vyRange: [number, number],
    ) => {
      if (!t) return;
      for (let i = 0; i < count; i++) {
        const sp = new Sprite(t);
        sp.anchor.set(0.5);
        const target = rand(sizePx[0], sizePx[1]);
        const baseScale = target / Math.max(1, Math.max(t.width, t.height));
        sp.scale.set(baseScale);
        if (kind === 'wisp' || kind === 'sparkle') sp.blendMode = 'add';
        const p: SpriteParticle = {
          s: sp, kind, box,
          age: rand(0, 3.6), max: rand(2.6, 4.4),
          vx: rand(vxRange[0], vxRange[1]),
          vy: rand(vyRange[0], vyRange[1]),
          spin: rand(-1.6, 1.6),
          baseScale,
          phase: rand(0, Math.PI * 2),
        };
        sp.position.set(rand(box.x0, box.x1) * ISLAND_W, rand(box.y0, box.y1) * ISLAND_H);
        layer.addChild(sp);
        particles.push(p);
      }
    };

    if (id === 'main') {
      // Cánh hoa anh đào chỉ rơi từ đúng tán cây anh đào (x: 0.14–0.24, y: 0.47–0.56)
      addParticles(tex.petal, 'petal', 7, { x0: 0.14, x1: 0.24, y0: 0.47, y1: 0.56 }, [11, 17], [10, 22], [14, 24]);
      // Đốm lửa wisp nhỏ bay nhẹ lên từ tâm Hỏa Đỉnh (0.67, 0.48)
      addParticles(tex.wisp, 'wisp', 5, { x0: 0.655, x1: 0.685, y0: 0.465, y1: 0.495 }, [12, 19], [-6, 6], [-24, -14]);
      // Hào quang chuyển sắc siêu mềm tại Cổng Thế Giới & Đài Lai Tạo
      addGlow(0.575, 0.235, 'rgba(170, 225, 255, 1)', 74, 0.15, 0.28);
      addGlow(0.325, 0.495, 'rgba(255, 228, 130, 1)', 68, 0.15, 0.28);
    } else if (id === 'meadow') {
      addParticles(tex.petal, 'petal', 7, { x0: 0.15, x1: 0.29, y0: 0.30, y1: 0.44 }, [11, 17], [8, 20], [12, 22]);
      addParticles(tex.leaf, 'leaf', 7, { x0: 0.53, x1: 0.73, y0: 0.14, y1: 0.31 }, [13, 20], [-18, -6], [14, 24]);
      addParticles(tex.sparkle, 'sparkle', 6, { x0: 0.71, x1: 0.81, y0: 0.38, y1: 0.52 }, [10, 16], [-5, 5], [-12, -4]);
    } else {
      // Đảo Thánh Điện: sparkle quanh 5 trụ nguyên tố + hào quang ấm ở 2 lư hương
      const pillars = [
        { x0: 0.28, x1: 0.34, y0: 0.28, y1: 0.42 },
        { x0: 0.40, x1: 0.46, y0: 0.20, y1: 0.34 },
        { x0: 0.54, x1: 0.60, y0: 0.20, y1: 0.34 },
        { x0: 0.66, x1: 0.72, y0: 0.28, y1: 0.42 },
        { x0: 0.47, x1: 0.53, y0: 0.16, y1: 0.28 },
      ];
      pillars.forEach((b) => addParticles(tex.sparkle, 'sparkle', 2, b, [10, 16], [-4, 4], [-14, -6]));
      addGlow(0.35, 0.54, 'rgba(255, 196, 98, 1)', 56, 0.14, 0.26);
      addGlow(0.65, 0.54, 'rgba(255, 196, 98, 1)', 56, 0.14, 0.26);
    }
  }

  private populateMainHitboxes(hitboxLayer: Container) {
    const meta: Record<string, { glowRgba: string; onClick?: () => void }> = {
      wonder_metal: { glowRgba: 'rgba(255, 224, 130, 1)' },
      wonder_earth: { glowRgba: 'rgba(245, 196, 82, 1)' },
      world_gate: { glowRgba: 'rgba(175, 225, 255, 1)', onClick: () => this.cb.onPortal() },
      wonder_water: { glowRgba: 'rgba(110, 225, 255, 1)' },
      breeding_altar: { glowRgba: 'rgba(255, 232, 140, 1)', onClick: () => this.cb.onBreedingAltar() },
      wonder_wood: { glowRgba: 'rgba(255, 178, 214, 1)' },
      wonder_fire: { glowRgba: 'rgba(255, 122, 48, 1)' },
    };

    for (const [id, m] of Object.entries(meta)) {
      const e = this.layoutMap[id];
      if (!e) continue;
      const radius = Math.round(e.nr * ISLAND_W);
      const c = new Container();
      c.hitArea = new Circle(0, 0, radius);
      c.position.set(e.x, e.y);
      c.scale.set(e.scale);
      c.eventMode = 'static';
      c.cursor = 'pointer';

      const glowSp = new Sprite(createSoftRadialTexture(m.glowRgba, 128));
      glowSp.anchor.set(0.5);
      glowSp.blendMode = 'add';
      glowSp.width = radius * 2.1;
      glowSp.height = radius * 2.1;
      glowSp.alpha = 0;

      const tip = this.createAntiqueTooltip(e.label);
      tip.position.set(0, -radius - 14);
      c.addChild(glowSp, tip);
      hitboxLayer.addChild(c);

      const node: HitboxNode = { id, target: c, hovered: false, hoverK: 0, hoverGlow: glowSp, hoverTip: tip };
      this.hitboxNodes.set(id, node);

      c.on('pointerover', () => {
        if (this.activeIslandId !== 'main') return;
        node.hovered = true;
        tip.visible = true;
      });
      c.on('pointerout', () => {
        node.hovered = false;
        tip.visible = false;
      });
      c.on('pointerdown', (ev) => {
        if (this.activeIslandId !== 'main') return;
        if (this.layoutEditMode) {
          ev.stopPropagation();
          this.panning = null;
          this.selectLayoutItem(id);
          const lp = hitboxLayer.toLocal({ x: ev.global.x, y: ev.global.y });
          const cur = this.layoutMap[id];
          this.layoutDrag = { id, ox: cur.x - lp.x, oy: cur.y - lp.y };
          return;
        }
        ev.stopPropagation();
        m.onClick?.();
      });
    }
  }

  private layout(snap = false) {
    const w = this.app.screen.width, h = this.app.screen.height;
    if (this.skySprite) {
      const sc = Math.max((w + 40) / Math.max(1, this.skySprite.texture.width), (h + 40) / Math.max(1, this.skySprite.texture.height));
      this.skySprite.scale.set(sc);
      this.skySprite.position.set((w - this.skySprite.texture.width * sc) / 2, (h - this.skySprite.texture.height * sc) / 2);
    }
    for (const c of this.skyClouds) c.s.y = h * c.baseYFrac;
    this.rain = Array.from({ length: 120 }, () => ({ x: Math.random() * w, y: Math.random() * h, v: rand(680, 960) }));

    (['main', 'meadow', 'sanctuary'] as IslandId[]).forEach((id) => {
      const n = this.islands[id];
      if (!n) return;
      const dst = this.getSlotTransform(n.slot);
      n.toX = dst.x; n.toY = dst.y; n.toScale = dst.scale;
      if (snap || n.swapT >= 1) {
        n.curX = dst.x; n.curY = dst.y; n.curScale = dst.scale;
        n.fromX = dst.x; n.fromY = dst.y; n.fromScale = dst.scale;
        n.swapT = 1;
      }
    });
  }

  private avoidObstacles(islandId: IslandId, x: number, y: number): { x: number; y: number } {
    let rx = x, ry = y;
    if (islandId === 'main') {
      for (const e of Object.values(this.layoutMap)) {
        const rad = e.nr * ISLAND_W * e.scale * 0.92;
        const dx = rx - e.x, dy = ry - e.y;
        const d = Math.hypot(dx, dy);
        if (d < rad) {
          const nx = d > 0.01 ? dx / d : 0;
          const ny = d > 0.01 ? dy / d : 1;
          rx = e.x + nx * rad;
          ry = e.y + ny * rad;
        }
      }
    }
    return clampToWalkable(islandId, rx, ry);
  }

  private spawnManualHarvest(a: Actor, amount: number) {
    const center = this.islands[this.activeIslandId];
    if (!center) return;
    const c = new Container();
    const txt = new Text({
      text: `+${amount} Tinh Hoa`,
      style: {
        fontFamily: 'Baloo 2, Nunito, sans-serif',
        fontSize: 13,
        fontWeight: '800',
        fill: 0xffe999,
        stroke: { color: 0x1b3f35, width: 3.5 },
      },
    });
    txt.anchor.set(0.5);
    c.addChild(txt);
    const sx = a.x;
    const sy = a.y - a.z - 52 * a.speciesScale;
    c.position.set(sx, sy);
    c.eventMode = 'none';
    center.labelLayer.addChild(c);
    this.harvestPopups.push({ c, x: sx, y: sy, age: 0, max: 1.15 });
  }

  // -------------------------------------------------------------- Input
  private onWheel(e: WheelEvent) {
    e.preventDefault();
    if (this.layoutEditMode && this.selectedLayoutId) {
      this.nudgeSelectedScale(e.deltaY > 0 ? -0.05 : 0.05);
      return;
    }
    this.userZoom = clamp(this.userZoom + (e.deltaY > 0 ? -0.1 : 0.1), 0.85, 1.85);
    if (this.followUid) this.followUid = null;
  }

  private onDownDragon(a: Actor, gx: number, gy: number) {
    if (this.layoutEditMode) return;
    const center = this.islands[this.activeIslandId];
    if (!center) return;
    this.panning = null;
    const p = center.dragonLayer.toLocal({ x: gx, y: gy });
    this.drag = { a, ox: a.x - p.x, oy: a.y - p.y, sx: gx, sy: gy, moved: false };
  }

  private onMove(gx: number, gy: number) {
    const w = this.app.screen.width, h = this.app.screen.height;
    this.par.tx = gx / Math.max(1, w) - 0.5;
    this.par.ty = gy / Math.max(1, h) - 0.5;

    if (this.layoutDrag && this.layoutEditMode) {
      const main = this.islands.main;
      const e = this.layoutMap[this.layoutDrag.id];
      if (main && e) {
        const lp = main.hitboxLayer.toLocal({ x: gx, y: gy });
        e.x = Math.round(clamp(lp.x + this.layoutDrag.ox, 0, ISLAND_W));
        e.y = Math.round(clamp(lp.y + this.layoutDrag.oy, 0, ISLAND_H));
        e.nx = Math.round((e.x / ISLAND_W) * 1000) / 1000;
        e.ny = Math.round((e.y / ISLAND_H) * 1000) / 1000;
        e.zIndex = e.y;
        this.applyHitboxLayout(this.layoutDrag.id);
        this.persistLayout();
      }
      return;
    }

    if (this.panning) {
      const dx = gx - this.panning.sx, dy = gy - this.panning.sy;
      if (!this.panning.moved && Math.hypot(dx, dy) > 5) {
        this.panning.moved = true;
        this.followUid = null;
        this.app.canvas.style.cursor = 'grabbing';
      }
      if (this.panning.moved) {
        const maxPanX = 240 * Math.max(0.85, this.camZoom);
        const maxPanY = 145 * Math.max(0.85, this.camZoom);
        this.panX = clamp(this.panning.ox + dx, -maxPanX, maxPanX);
        this.panY = clamp(this.panning.oy + dy, -maxPanY, maxPanY);
      }
      return;
    }

    const d = this.drag;
    if (!d) return;
    if (!d.moved && Math.hypot(gx - d.sx, gy - d.sy) < 6) return;
    if (!d.moved) { d.moved = true; d.a.held = true; d.a.pending = null; this.app.canvas.style.cursor = 'grabbing'; }
    const center = this.islands[this.activeIslandId];
    if (!center) return;
    const p = center.dragonLayer.toLocal({ x: gx, y: gy });
    const c = this.avoidObstacles(d.a.islandId, p.x + d.ox, p.y + d.oy);
    d.a.x = c.x; d.a.y = c.y;
  }

  private onUp() {
    if (this.layoutDrag) { this.layoutDrag = null; return; }
    if (this.panning) {
      const moved = this.panning.moved;
      this.panning = null;
      this.app.canvas.style.cursor = '';
      if (!moved && !this.layoutEditMode) {
        this.setSelected(null);
        this.cb.onSelect(null);
      }
      return;
    }
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    this.app.canvas.style.cursor = '';
    if (d.moved) {
      d.a.held = false;
      d.a.state = 'idle'; d.a.timer = rand(2, 4);
    } else {
      this.selected = d.a.inst.uid;
      this.followUid = d.a.inst.uid;
      d.a.triggerBounce();
      if (d.a.inst.stage === 'adult') {
        this.cb.onEssence(2);
        this.spawnManualHarvest(d.a, 2);
      }
      this.cb.onSelect(d.a.inst.uid);
    }
  }

  // -------------------------------------------------------------- ColorMatrixFilter Thời tiết
  private applyWeatherMatrix(filter: ColorMatrixFilter, nk: number, sk: number, gk: number) {
    filter.reset();
    if (nk < 0.005 && sk < 0.005 && gk < 0.005) return;
    let rGain = 1 - nk * 0.36 - sk * 0.26 - gk * 0.14;
    let gGain = 1 - nk * 0.24 - sk * 0.22 - gk * 0.18;
    let bGain = 1 + nk * 0.08 - sk * 0.12 + gk * 0.18;
    if (gk > 0.2 && this.cosmicWeather === 'solar_storm') gGain += 0.08 * gk;

    const sat = 1 - sk * 0.34 - nk * 0.14;
    const invS = 1 - sat;
    const lr = 0.299 * invS, lg = 0.587 * invS, lb = 0.114 * invS;

    const m = filter.matrix;
    m[0] = (lr + sat) * rGain; m[1] = lg * rGain;         m[2] = lb * rGain;         m[3] = 0; m[4] = gk * 0.03;
    m[5] = lr * gGain;         m[6] = (lg + sat) * gGain; m[7] = lb * gGain;         m[8] = 0; m[9] = 0;
    m[10] = lr * bGain;        m[11] = lg * bGain;        m[12] = (lb + sat) * bGain; m[13] = 0; m[14] = nk * 0.06 + gk * 0.08;
    m[15] = 0;                 m[16] = 0;                 m[17] = 0;                 m[18] = 1; m[19] = 0;
  }

  private applySealedFilter(filter: ColorMatrixFilter, lockedK: number) {
    filter.reset();
    if (lockedK < 0.01) return;
    // Giảm độ sáng -> 0.78 và độ bão hòa -> 0.45, hơi ngả sắc sương lam trên chính sprite đảo bị phong ấn
    const bri = lerp(1, 0.78, lockedK);
    const sat = lerp(1, 0.45, lockedK);
    const invS = 1 - sat;
    const lr = 0.299 * invS, lg = 0.587 * invS, lb = 0.114 * invS;
    const rG = bri * lerp(1, 0.92, lockedK);
    const gG = bri * lerp(1, 0.98, lockedK);
    const bG = bri * lerp(1, 1.08, lockedK);
    const m = filter.matrix;
    m[0] = (lr + sat) * rG; m[1] = lg * rG;         m[2] = lb * rG;         m[3] = 0; m[4] = 0;
    m[5] = lr * gG;         m[6] = (lg + sat) * gG; m[7] = lb * gG;         m[8] = 0; m[9] = 0.01 * lockedK;
    m[10] = lr * bG;        m[11] = lg * bG;        m[12] = (lb + sat) * bG; m[13] = 0; m[14] = 0.04 * lockedK;
    m[15] = 0;              m[16] = 0;              m[17] = 0;              m[18] = 1; m[19] = 0;
  }

  // -------------------------------------------------------------- 60 FPS Main Loop
  private update(dt: number) {
    this.t += dt;
    const w = this.app.screen.width, h = this.app.screen.height;

    const nt = !this.genesis && this.weather === 'moon' ? 1 : 0;
    const st = !this.genesis && this.weather === 'storm' ? 1 : 0;
    this.nightK = lerp(this.nightK, nt, 1 - Math.exp(-dt * 2.0));
    this.stormK = lerp(this.stormK, st, 1 - Math.exp(-dt * 2.0));
    this.genesisK = lerp(this.genesisK, this.genesis ? 1 : 0, 1 - Math.exp(-dt * 1.4));
    this.applyWeatherMatrix(this.skyWeatherFilter, this.nightK, this.stormK, this.genesisK);

    // Parallax bầu trời & mây trôi chậm
    this.par.x = lerp(this.par.x, this.par.tx, 1 - Math.exp(-dt * 3));
    this.par.y = lerp(this.par.y, this.par.ty, 1 - Math.exp(-dt * 3));
    if (this.skySprite) {
      const sc = this.skySprite.scale.x;
      this.skySprite.position.set(
        (w - this.skySprite.texture.width * sc) / 2 - this.par.x * 14 - this.camOffX * 0.05,
        (h - this.skySprite.texture.height * sc) / 2 - this.par.y * 8 - this.camOffY * 0.05,
      );
    }
    for (const c of this.skyClouds) {
      c.s.x += c.speed * (1 + this.stormK * 0.5) * dt;
      if (c.s.x > w + 280) c.s.x = -280;
    }

    // Cuộn DisplacementFilter dọc liên tục cho nước chảy của 3 đảo (speed 0.6)
    if (this.waterDispSprite) {
      this.waterDispSprite.y = (this.t * 36) % 256;
      this.waterDispSprite.x = (this.t * 8) % 256;
    }

    // Camera zoom/pan áp dụng cho Đảo Center
    const followActor = this.followUid && !this.layoutEditMode ? this.actors.get(this.followUid) : null;
    this.camZoom = lerp(this.camZoom, followActor ? 1.32 : this.userZoom, 1 - Math.exp(-dt * 5));
    const maxPanX = 240 * Math.max(0.85, this.camZoom);
    const maxPanY = 145 * Math.max(0.85, this.camZoom);
    this.panX = clamp(this.panX, -maxPanX, maxPanX);
    this.panY = clamp(this.panY, -maxPanY, maxPanY);

    const centerNode = this.islands[this.activeIslandId];
    const centerBaseS = centerNode ? centerNode.curScale : 1;
    const targetOffX = followActor ? clamp(-(followActor.x - ISLAND_W / 2) * centerBaseS * this.camZoom, -maxPanX, maxPanX) : this.panX;
    const targetOffY = followActor ? clamp(-(followActor.y - ISLAND_H / 2 - followActor.z * 0.3) * centerBaseS * this.camZoom, -maxPanY, maxPanY) : this.panY;
    this.camOffX = lerp(this.camOffX, targetOffX, 1 - Math.exp(-dt * 6));
    this.camOffY = lerp(this.camOffY, targetOffY, 1 - Math.exp(-dt * 6));

    const envTint = this.genesisK > 0.35
      ? lerpColor(0xffffff, 0xd8e4ff, this.genesisK)
      : this.nightK > 0.25
        ? lerpColor(0xffffff, 0xb8c8ee, this.nightK)
        : this.stormK > 0.25
          ? lerpColor(0xffffff, 0xcad4e0, this.stormK)
          : 0xffffff;

    // Cập nhật 3 Đảo (Focus Swap 550ms easeInOutCubic, bồng bềnh ±4px / ±6px, Ấn Khóa & VFX GPU)
    (['main', 'meadow', 'sanctuary'] as IslandId[]).forEach((id) => {
      const n = this.islands[id];
      if (!n) return;

      if (n.swapT < 1) {
        n.swapT = Math.min(1, n.swapT + dt / 0.55);
        const k = easeInOutCubic(n.swapT);
        n.curX = lerp(n.fromX, n.toX, k);
        n.curY = lerp(n.fromY, n.toY, k);
        n.curScale = lerp(n.fromScale, n.toScale, k);
      }

      const isCenter = n.slot === 'center';
      const bobAmp = isCenter ? 4 : 6;
      const bobY = Math.sin(this.t * 1.15 + n.bobPhase) * bobAmp;

      if (isCenter) {
        n.root.position.set(n.curX + this.camOffX, n.curY + this.camOffY + bobY);
        n.root.scale.set(n.curScale * this.camZoom);
        n.contentAlpha = Math.min(1, n.contentAlpha + dt / 0.25); // fadeIn 250ms
      } else {
        n.root.position.set(n.curX - this.par.x * 8, n.curY + bobY - this.par.y * 5);
        n.root.scale.set(n.curScale);
        n.contentAlpha = Math.max(0, n.contentAlpha - dt / 0.2);
      }

      n.dragonLayer.visible = isCenter && n.contentAlpha > 0.01;
      n.dragonLayer.alpha = n.contentAlpha;
      n.hitboxLayer.visible = isCenter && id === 'main';
      n.hitboxLayer.alpha = n.contentAlpha;

      // Ấn khóa hòa nhập cho đảo chưa mở khóa
      const isLocked = id !== 'main' && !this.unlockedState[id];
      n.unlockK = lerp(n.unlockK, isLocked ? 0 : 1, 1 - Math.exp(-dt * 2.5));
      const lockedK = 1 - n.unlockK;
      if (lockedK > 0.01) {
        this.applySealedFilter(n.sealFilter, lockedK);
        n.baseSprite.filters = [n.sealFilter];
        n.sealWrap.visible = true;
        n.sealWrap.alpha = lockedK;
        n.sealHoverK = lerp(n.sealHoverK, n.sealHovered ? 1 : 0, 1 - Math.exp(-dt * 10));
        const breath = 1 + Math.sin(this.t * 2.2) * 0.025 + n.sealHoverK * 0.06;
        const baseSealS = 310 / Math.max(1, n.sealSprite.texture.width);
        n.sealSprite.scale.set(baseSealS * breath);
        n.sealSprite.rotation = Math.sin(this.t * 0.7) * 0.06;
        n.sealSprite.tint = lerpColor(0xe6f2ff, 0xfff3b8, n.sealHoverK);
        // 2 lớp mây trôi ngược chiều nhau
        n.sealCloudA.x = ISLAND_W * 0.48 + Math.sin(this.t * 0.45) * 42;
        n.sealCloudB.x = ISLAND_W * 0.52 - Math.sin(this.t * 0.38) * 46;
      } else {
        if (n.baseSprite.filters && n.baseSprite.filters.length > 0) n.baseSprite.filters = [];
        n.sealWrap.visible = false;
      }

      n.baseSprite.tint = envTint;
      n.waterSprite.tint = envTint;

      // Hào quang chuyển sắc siêu mềm + hạt vẽ tay trên từng đảo
      for (const gl of n.glows) {
        gl.s.alpha = gl.minA + (0.5 + 0.5 * Math.sin(this.t * 1.9 + gl.phase)) * (gl.maxA - gl.minA);
      }
      for (const p of n.particles) {
        p.age += dt;
        if (p.age >= p.max) {
          p.age = 0;
          p.s.position.set(rand(p.box.x0, p.box.x1) * ISLAND_W, rand(p.box.y0, p.box.y1) * ISLAND_H);
        }
        const u = p.age / p.max;
        if (p.kind === 'petal' || p.kind === 'leaf') {
          p.s.x += (p.vx + Math.sin(this.t * 2.0 + p.phase) * 10) * dt;
          p.s.y += p.vy * dt;
          p.s.rotation += p.spin * dt;
          p.s.alpha = Math.sin(u * Math.PI) * 0.88;
        } else if (p.kind === 'wisp') {
          p.s.x += Math.sin(this.t * 2.6 + p.phase) * 8 * dt;
          p.s.y += p.vy * dt;
          p.s.scale.set(p.baseScale * (1 - u * 0.45));
          p.s.alpha = Math.sin(u * Math.PI) * 0.85;
        } else {
          p.s.x += p.vx * dt;
          p.s.y += p.vy * dt;
          const twinkle = 0.65 + 0.35 * Math.sin(this.t * 4.5 + p.phase);
          p.s.scale.set(p.baseScale * twinkle);
          p.s.alpha = Math.sin(u * Math.PI) * 0.82 * twinkle;
        }
      }
    });

    // Hover glow siêu mềm trên 7 hitbox Đảo Chính
    for (const hb of this.hitboxNodes.values()) {
      hb.hoverK = lerp(hb.hoverK, hb.hovered && this.activeIslandId === 'main' ? 1 : 0, 1 - Math.exp(-dt * 10));
      hb.hoverGlow.alpha = hb.hoverK * (0.20 + Math.sin(this.t * 3.0) * 0.04);
    }

    this.drawEditorHighlight();

    // Đàn rồng CHỈ chạy trên Đảo Center hiện tại
    const actorList = [...this.actors.values()];
    for (const a of actorList) {
      a.update(dt, this.weather);
      if (!a.held) {
        const safe = this.avoidObstacles(a.islandId, a.x, a.y);
        a.x = lerp(a.x, safe.x, 1 - Math.exp(-dt * 12));
        a.y = lerp(a.y, safe.y, 1 - Math.exp(-dt * 12));
      }
    }
    for (let i = 0; i < actorList.length; i++) {
      for (let j = i + 1; j < actorList.length; j++) {
        const A = actorList[i], B = actorList[j];
        if (A.held || B.held) continue;
        const dx = A.x - B.x, dy = A.y - B.y, d = Math.hypot(dx, dy);
        if (d < MIN_DRAGON_SEP) {
          const nx = d > 0.01 ? dx / d : Math.cos(i * 1.7 + j);
          const ny = d > 0.01 ? dy / d : Math.sin(i * 1.7 + j);
          const push = (MIN_DRAGON_SEP - d) * 3.0 * dt;
          const pA = this.avoidObstacles(A.islandId, A.x + nx * push * 0.5, A.y + ny * push * 0.5);
          const pB = this.avoidObstacles(B.islandId, B.x - nx * push * 0.5, B.y - ny * push * 0.5);
          A.x = pA.x; A.y = pA.y; B.x = pB.x; B.y = pB.y;
        }
      }
    }
    for (const a of actorList) a.render(dt, a.inst.uid === this.selected, envTint);

    this.updateRain(dt, w, h);
    this.updateSynergyStateOnly();
    this.updateProduction(dt);
    this.updateHarvestPopups(dt);
  }

  private drawEditorHighlight() {
    const main = this.islands.main;
    if (!main) return;
    const g = main.editorG;
    g.clear();
    g.visible = this.layoutEditMode && this.activeIslandId === 'main';
    if (!g.visible) return;
    g.poly(WALKABLE_POLYS.main.flat()).stroke({ width: 2, color: 0x4ade80, alpha: 0.6 });
    for (const [id, e] of Object.entries(this.layoutMap)) {
      const isSel = id === this.selectedLayoutId;
      const r = e.nr * ISLAND_W * e.scale;
      g.circle(e.x, e.y, r).stroke({ width: isSel ? 3 : 1.5, color: isSel ? 0xffe48a : 0x7dd3fc, alpha: isSel ? 0.98 : 0.6 });
      g.circle(e.x, e.y, isSel ? 6 : 3.5).fill({ color: isSel ? 0xffd24a : 0x7dd3fc, alpha: 0.9 });
    }
  }

  private updateRain(dt: number, w: number, h: number) {
    const g = this.rainG;
    g.clear();
    if (this.stormK < 0.03 || this.genesisK > 0.4) return;
    const k = this.stormK * (1 - this.genesisK);
    for (const d of this.rain) {
      d.y += d.v * dt; d.x -= 140 * dt;
      if (d.y > h) { d.y = -20; d.x = Math.random() * (w + 180); }
      g.moveTo(d.x, d.y).lineTo(d.x + 5, d.y + 18).stroke({ width: 1.3, color: 0xcfe3ff, alpha: 0.4 * k });
    }
  }

  private updateSynergyStateOnly() {
    const list = [...this.actors.values()];
    const links: LinkInfo[] = [];
    for (const a of list) a.linked = 0;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const A = list[i], B = list[j];
        if (A.held || B.held || Math.hypot(A.x - B.x, (A.y - B.y) * 1.5) > 190) continue;
        let found: { from: Element; to: Element } | null = null;
        for (const x of A.sp.elements) for (const y of B.sp.elements) {
          if (isSinh(x, y)) found = { from: x, to: y };
          else if (isSinh(y, x)) found = { from: y, to: x };
          if (found) break;
        }
        if (!found) continue;
        A.linked++; B.linked++;
        links.push({ a: A.inst.uid, b: B.inst.uid, from: found.from, to: found.to });
      }
    }
    const key = links.map((l) => l.a + l.b + l.from + l.to).join('|');
    if (key !== this.linkKey) { this.linkKey = key; this.cb.onLinks(links); }
  }

  private updateHarvestPopups(dt: number) {
    for (let i = this.harvestPopups.length - 1; i >= 0; i--) {
      const f = this.harvestPopups[i];
      f.age += dt;
      if (f.age >= f.max) { f.c.destroy({ children: true }); this.harvestPopups.splice(i, 1); continue; }
      const u = f.age / f.max;
      f.y -= 32 * dt;
      f.c.position.set(f.x, f.y);
      f.c.alpha = clamp(u / 0.15, 0, 1) * clamp((1 - u) / 0.35, 0, 1);
    }
  }

  private updateProduction(dt: number) {
    for (const a of this.actors.values()) {
      if (a.inst.stage === 'baby') continue;
      let rate = 0.22 * (1 + (a.inst.level - 1) * 0.05) * TIER_INFO[a.sp.tier].essenceMult * (this.genesis ? 1.5 : 1);
      if (a.linked > 0) rate *= 1 + 0.5 * Math.min(2, a.linked);
      this.prodAcc += rate * dt;
    }
    this.prodTimer += dt;
    if (this.prodTimer >= 1) {
      this.prodTimer = 0;
      if (this.prodAcc >= 0.5) {
        this.cb.onEssence(Math.round(this.prodAcc));
        this.prodAcc = 0;
      }
    }
  }
}
