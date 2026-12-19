// Động cơ Đảo Mây 2.5D Chuẩn Game (PixiJS v8 — Master Polish Pass):
// - Xóa sạch 100% VFX hình học thô (chấm tròn, dấu +, gạch thác giả, tia cung vector, +1 rác)
// - Gom toàn bộ đảo chính, 2 đảo phụ, cầu, nước thật (DisplacementFilter) & công trình vào chung islandRoot
// - Chỉ giữ Contact Shadow mềm, 1 radial glow siêu mềm ở tâm Kỳ Quan, nảy đàn hồi 1.0 -> 1.06 -> 1.0
// - Vùng đi lại lõi thảm cỏ trung tâm (loại trừ suối, cầu đá, Bệ Rồng, bậc thang) + siết chặt panBounds + Dev Layout Editor (L).
import {
  Application, Container, DisplacementFilter, Graphics, MeshPlane, Rectangle, Sprite, Text, Texture,
} from 'pixi.js';
import {
  ELEMENT_INFO, SPECIES, TIER_INFO, isSinh,
  type DragonInstance, type Element, type Tier,
} from '../data/dragons';
import type { TerritoryId } from '../data/progression';
import defaultLayoutRaw from '../config/islandLayout.json';
import { drawDragon, type DragonState } from '../renderer/dragonArt';
import { ENV_ASSETS, getCachedTexture, loadTextureSafe } from '../renderer/assetLoader';
import { PortalVortexFilter } from '../renderer/envShaders';
import type { CosmicWeather, Weather } from '../store/gameStore';

export const LAYOUT_STORAGE_KEY = 'dragon_realm_island_layout_v3';

export interface LayoutEntry {
  label: string;
  x: number;
  y: number;
  scale: number;
  zIndex: number;
  rotation?: number;
  obstacleRadius?: number;
}
export type IslandLayoutMap = Record<string, LayoutEntry>;
export interface SelectedLayoutItem { id: string; entry: LayoutEntry }

export interface IslandCallbacks {
  onPortal: () => void;
  onBreedingAltar: () => void;
  onTerritoryLock: (id: TerritoryId) => void;
  onEssence: (n: number) => void;
  onSelect: (uid: string | null) => void;
  onLinks: (links: LinkInfo[]) => void;
  onLayoutSelect?: (item: SelectedLayoutItem | null) => void;
}
export interface LinkInfo { a: string; b: string; from: Element; to: Element }

const TIER_SCALE: Record<Tier, number> = { origin: 0.72, variant: 0.86, emperor: 1.0 };
const MIN_DRAGON_SEP = 118;

/** Vùng lõi thảm cỏ xanh trung tâm (loại trừ hoàn toàn lòng suối, cầu đá, Bệ Rồng trái & bậc thang phải) */
const WALKABLE_POLY: [number, number][] = [
  [-155, -86],
  [52, -86],
  [18, 22],
  [-16, 68],
  [-136, 68],
  [-180, 10],
];

/** Vật cản tĩnh: lòng suối, cầu đá, Bệ Rồng trái, bậc thang phải */
const STATIC_OBSTACLES: { x: number; y: number; r: number }[] = [
  { x: 48, y: 42, r: 62 },    // cầu đá
  { x: 96, y: -6, r: 58 },    // lòng suối trên cầu
  { x: -24, y: 118, r: 60 },  // khe thác trước đảo
  { x: -324, y: -60, r: 120 },// Bệ Rồng trái
  { x: 320, y: -66, r: 84 },  // bậc thang vườn phải
];

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
function lerpColor(a: number, b: number, k: number) {
  const r = lerp((a >> 16) & 255, (b >> 16) & 255, k);
  const g = lerp((a >> 8) & 255, (b >> 8) & 255, k);
  const bl = lerp(a & 255, b & 255, k);
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
}

function cloneDefaultLayout(): IslandLayoutMap {
  return JSON.parse(JSON.stringify(defaultLayoutRaw)) as IslandLayoutMap;
}

function loadSavedLayout(): IslandLayoutMap {
  const base = cloneDefaultLayout();
  try {
    const raw = localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw) as Partial<IslandLayoutMap>;
    for (const key of Object.keys(base)) {
      const ov = saved[key];
      if (ov && typeof ov.x === 'number' && typeof ov.y === 'number') {
        base[key] = {
          ...base[key],
          x: ov.x,
          y: ov.y,
          scale: typeof ov.scale === 'number' ? ov.scale : base[key].scale,
          zIndex: typeof ov.zIndex === 'number' ? ov.zIndex : base[key].zIndex,
          rotation: typeof ov.rotation === 'number' ? ov.rotation : base[key].rotation,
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

function clampToWalkable(x: number, y: number): { x: number; y: number } {
  if (pointInPoly(x, y, WALKABLE_POLY)) return { x, y };
  let bestX = -70, bestY = -10, bestD2 = Infinity;
  for (let i = 0; i < WALKABLE_POLY.length; i++) {
    const [ax, ay] = WALKABLE_POLY[i];
    const [bx, by] = WALKABLE_POLY[(i + 1) % WALKABLE_POLY.length];
    const dx = bx - ax, dy = by - ay;
    const lenSq = dx * dx + dy * dy || 1;
    const u = clamp(((x - ax) * dx + (y - ay) * dy) / lenSq, 0, 1);
    const px = ax + u * dx, py = ay + u * dy;
    const d2 = (x - px) * (x - px) + (y - py) * (y - py);
    if (d2 < bestD2) { bestD2 = d2; bestX = px; bestY = py; }
  }
  return { x: bestX, y: bestY };
}

function juicyHoverScale(t: number): number {
  // 1.0 -> 1.06 -> 1.0 mượt trong 180ms
  if (t <= 0 || t >= 1) return 1;
  return 1 + Math.sin(t * Math.PI) * 0.06;
}

/** Tạo texture hào quang chuyển sắc siêu mềm (không viền cứng) dùng 1 lần cho tâm Kỳ Quan & sương chân thác */
function createSoftRadialTexture(cssColor: string, size = 128): Texture {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, cssColor);
  grad.addColorStop(0.45, cssColor.replace('1)', '0.35)'));
  grad.addColorStop(1, cssColor.replace('1)', '0)'));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return Texture.from(c);
}

/** Tạo texture nhiễu sóng mượt (repeat) cho DisplacementFilter của nước thật */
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
  x = -60; y = -10; z = 0;
  vx = 0; vy = 0;
  tx = -60; ty = -10;
  state: DragonState = 'idle';
  held = false;
  timer = rand(0.8, 3.2);
  facing = -1;
  tilt = 0;
  phase = rand(0, 10);
  t = rand(0, 100);
  pending: 'eat' | 'sleep' | null = null;
  flyStage: 'up' | 'cruise' | 'down' = 'up';
  linked = 0;
  speciesScale: number;

  constructor(public inst: DragonInstance) {
    const sp = SPECIES[inst.speciesId];
    this.speciesScale = TIER_SCALE[sp.tier];
    this.body.addChild(this.art);
    this.zzz = new Text({
      text: 'z Z',
      style: { fontFamily: 'Baloo 2, Nunito, sans-serif', fontSize: 15, fontWeight: '800', fill: 0xfff8e6, stroke: { color: 0x3a5a8a, width: 3.5 } },
    });
    this.zzz.anchor.set(0.5);
    this.zzz.visible = false;

    this.hoverTxt = new Text({
      text: '',
      style: { fontFamily: 'Baloo 2, Nunito, sans-serif', fontSize: 12, fontWeight: '800', fill: 0x3b2410 },
    });
    this.hoverTxt.anchor.set(0.5);
    this.hoverTag.addChild(this.hoverBg, this.hoverTxt);
    this.hoverTag.visible = false;
    this.hoverTag.eventMode = 'none';

    this.c.addChild(this.ring, this.shadow, this.body, this.zzz, this.hoverTag);
    this.c.eventMode = 'static';
    this.c.cursor = 'pointer';
    this.c.hitArea = new Rectangle(-36, -74, 76, 84);
    this.body.scale.set(this.speciesScale);
    const p = clampToWalkable(rand(-145, 20), rand(-65, 55));
    this.x = p.x; this.y = p.y;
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
    if (d < 3) {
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
    if (Math.abs(dx) > 1.2) this.facing = dx > 0 ? 1 : -1;
    return false;
  }

  go(x: number, y: number, state: 'walk' | 'run' | 'fly', pending: 'eat' | 'sleep' | null = null) {
    const p = clampToWalkable(x, y);
    this.tx = p.x; this.ty = p.y;
    this.state = state;
    this.pending = pending;
    this.flyStage = 'up';
  }

  pickNext(weather: Weather) {
    const night = weather === 'moon', storm = weather === 'storm', sunny = weather === 'sunny';
    const opts: [string, number][] = [
      ['walk', 36], ['run', sunny ? 14 : 6], ['fly', storm ? 3 : sunny ? 14 : 8],
      ['sleep', night ? 30 : storm ? 14 : 8], ['idle', 18],
    ];
    let total = 0; for (const o of opts) total += o[1];
    let r = Math.random() * total;
    let choice = 'idle';
    for (const [k, w] of opts) { r -= w; if (r <= 0) { choice = k; break; } }
    const rx = rand(-150, 26), ry = rand(-70, 58);
    if (choice === 'walk') this.go(rx, ry, 'walk');
    else if (choice === 'run') this.go(rx, ry, 'run');
    else if (choice === 'fly') this.go(rx, ry, 'fly');
    else if (choice === 'sleep') this.go(rx, ry, 'walk', 'sleep');
    else { this.state = 'idle'; this.timer = rand(1.8, 4.5); }
  }

  update(dt: number, weather: Weather) {
    this.t += dt;
    let zTarget = 0;
    if (this.held) {
      zTarget = 24;
    } else {
      switch (this.state) {
        case 'idle':
          this.timer -= dt;
          if (this.timer <= 0) this.pickNext(weather);
          break;
        case 'walk':
        case 'run': {
          const sp = (this.state === 'run' ? 96 : 36) * (0.85 + (this.sp.attack.speed / 60) * 0.2);
          this.phase += dt * (this.state === 'run' ? 13 : 7.5);
          if (this.moveToward(dt, sp)) this.arrive();
          break;
        }
        case 'fly': {
          if (this.flyStage === 'up') {
            zTarget = 68;
            if (this.z > 62) this.flyStage = 'cruise';
          } else if (this.flyStage === 'cruise') {
            zTarget = 68 + Math.sin(this.t * 2) * 6;
            if (this.moveToward(dt, 108)) this.flyStage = 'down';
          } else {
            zTarget = 0;
            if (this.z < 1.5) { this.state = 'idle'; this.timer = rand(1.2, 3.2); }
          }
          break;
        }
        case 'eat':
          this.timer -= dt;
          if (this.timer <= 0) { this.state = 'idle'; this.timer = rand(1.2, 3); }
          break;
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
      ? clamp(this.vx / 260, -0.16, 0.16)
      : vis === 'run' || vis === 'walk'
        ? clamp(this.vx / 420, -0.07, 0.07)
        : 0;
    this.tilt = lerp(this.tilt, targetTilt, 0.14);

    let bounceY = 0;
    let bounceSquash = 0;
    if (this.bounceT > 0) {
      this.bounceT = Math.max(0, this.bounceT - 0.032);
      bounceY = Math.sin(this.bounceT * Math.PI) * 20;
      bounceSquash = this.bounceT < 0.25 ? Math.sin((this.bounceT / 0.25) * Math.PI) * 0.07 : 0;
    }

    if (usingMesh && this.mesh) {
      this.deformMesh(vis);
      const moving = vis === 'walk' || vis === 'run';
      let bob = 0;
      let gaitSquash = 0;
      if (profile === 'glide') bob = vis === 'fly' ? Math.sin(this.t * 2.6) * 7 : Math.sin(this.t * 2.2) * 2.0;
      else if (profile === 'biped' && moving) {
        const hop = Math.abs(Math.sin(this.phase));
        bob = hop * (vis === 'run' ? 10 : 6);
        gaitSquash = (0.45 - hop) * 0.08;
      } else if (moving) {
        bob = Math.abs(Math.sin(this.phase)) * 2.2;
      }
      const totalSquash = bounceSquash + gaitSquash;
      const baseH = this.inst.stage === 'baby' ? 94 : 146;
      const baseS = baseH / Math.max(1, this.meshH);
      this.mesh.scale.set(baseS * (1 + totalSquash), baseS * (1 - totalSquash));
      this.mesh.y = -bob + (vis === 'sleep' ? 5 : 0);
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

    // Bóng tiếp xúc mềm dưới chân rồng (alpha ~0.45)
    const height = clamp((this.z + bounceY) / 90, 0, 1);
    const sleeping = this.state === 'sleep' && !this.held;
    const w = (sleeping ? 36 : 29) * sc * (1 - height * 0.45);
    this.shadow.clear();
    this.shadow.ellipse(0, 1, w * 1.18, w * 0.32).fill({ color: 0x1a301a, alpha: 0.22 * (1 - height * 0.6) });
    this.shadow.ellipse(0, 1, w * 0.78, w * 0.2).fill({ color: 0x122413, alpha: 0.42 * (1 - height * 0.7) });

    this.ring.clear();
    if (selected) {
      this.ring.ellipse(0, 2, 42 * sc, 13 * sc).stroke({ width: 2.5, color: 0xffd04a, alpha: 0.9 });
    }

    this.zzz.visible = sleeping;
    if (sleeping) {
      const k = (this.t * 0.55) % 1;
      this.zzz.position.set(22 * this.facing + Math.sin(this.t * 2) * 3, -44 - k * 24);
      this.zzz.alpha = 1 - k;
      this.zzz.scale.set(0.75 + k * 0.35);
    }

    const headY = -(this.z + bounceY) - (this.inst.stage === 'baby' ? 72 : 104) * sc;
    this.hoverK = lerp(this.hoverK, this.hovered && !this.held ? 1 : 0, 1 - Math.exp(-dt * 12));
    this.hoverTag.visible = this.hoverK > 0.02;
    if (this.hoverTag.visible) {
      const tierInfo = TIER_INFO[this.sp.tier];
      const tagStr = `${this.inst.name} · Lv.${this.inst.level} · ${tierInfo.name}`;
      if (tagStr !== this.hoverKey) {
        this.hoverKey = tagStr;
        this.hoverTxt.text = tagStr;
        const padW = Math.max(96, this.hoverTxt.width + 20);
        this.hoverBg.clear();
        this.hoverBg.roundRect(-padW / 2, -13, padW, 26, 10)
          .fill({ color: 0xfbf0d4, alpha: 0.96 })
          .stroke({ width: 2.2, color: 0xc89b44, alpha: 0.98 });
      }
      this.hoverTag.alpha = this.hoverK;
      this.hoverTag.position.set(0, headY - 14 - (1 - this.hoverK) * 6);
    }
  }
}

// ------------------------------------------------------------------ Editable Node & Engine
interface EditableNode {
  id: string;
  target: Container;
  baseScale: number;
  flipX?: boolean;
  bounceT: number;
  hoverTip?: Container;
}
interface ParallaxCloud { s: Sprite; speed: number; baseY: number; layer: number }
interface SwayTree { s: Sprite; phase: number; amp: number }
interface SoftGlow { s: Sprite; phase: number }
interface SoftMote { s: Sprite; ox: number; oy: number; age: number; max: number; driftX: number; riseY: number }
interface TerritoryVisual {
  id: TerritoryId;
  island: Container;
  bridge: Container;
  fog: Sprite;
  lock: Container;
  unlockK: number;
}

export class IslandEngine {
  private app!: Application;
  private host!: HTMLElement;
  private destroyed = false;
  private ready = false;

  private bgLayer = new Container();
  private skySprite: Sprite | null = null;
  private astralOverlay = new Graphics();

  private cloudBack = new Container();
  private cloudFront = new Container();
  private clouds: ParallaxCloud[] = [];

  private world = new Container();
  /** Container gốc duy nhất gom đảo chính, đảo phụ, cầu, nước thật & công trình — không bao giờ lệch khi zoom/resize */
  private islandRoot = new Container();
  private subIslandsLayer = new Container();
  private mainIslandLayer = new Container();
  private waterLayer = new Container();
  private objects = new Container();
  private editorHighlightG = new Graphics();
  private zoneLabelLayer = new Container();

  private mainIslandSprite: Sprite | null = null;
  private waterDispSprite: Sprite | null = null;
  private waterDispFilter: DisplacementFilter | null = null;
  private waterfallMistSprite: Sprite | null = null;
  private portalFilter = new PortalVortexFilter();
  private portalPlane = new Graphics();
  private portalHovered = false;
  private portalHoverK = 0;

  private layoutMap: IslandLayoutMap = loadSavedLayout();
  private editableNodes = new Map<string, EditableNode>();
  private layoutEditMode = false;
  private selectedLayoutId: string | null = null;
  private layoutDrag: { id: string; ox: number; oy: number } | null = null;

  private territories: Record<TerritoryId, TerritoryVisual | null> = { sanctuary: null, meadow: null };
  private unlockedState: Record<TerritoryId, boolean> = { sanctuary: false, meadow: false };
  private swayTrees: SwayTree[] = [];
  private wonderGlows: SoftGlow[] = [];
  private wonderMotes: SoftMote[] = [];

  private rainG = new Graphics();
  private overlay = new Graphics();
  private rain: { x: number; y: number; v: number }[] = [];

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
  private camZoom = 1;
  private userZoom = 1;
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
      backgroundAlpha: 0,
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

    this.objects.sortableChildren = true;
    this.subIslandsLayer.sortableChildren = true;

    this.islandRoot.addChild(
      this.subIslandsLayer,
      this.mainIslandLayer,
      this.waterLayer,
      this.objects,
      this.editorHighlightG,
      this.zoneLabelLayer,
    );
    this.world.addChild(this.islandRoot);
    app.stage.addChild(
      this.bgLayer,
      this.astralOverlay,
      this.cloudBack,
      this.world,
      this.cloudFront,
      this.rainG,
      this.overlay,
    );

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
    app.renderer.on('resize', () => this.layout());
    this.layout();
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

  // -------------------------------------------------------------- Dev Layout Editor API
  setLayoutEditMode(on: boolean) {
    this.layoutEditMode = on;
    if (!on) this.selectLayoutItem(null);
    this.editorHighlightG.visible = on;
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

  private applyNodeLayout(id: string) {
    const node = this.editableNodes.get(id);
    const entry = this.layoutMap[id];
    if (!node || !entry) return;
    node.target.position.set(entry.x, entry.y);
    node.target.zIndex = entry.zIndex;
    const sc = node.baseScale * entry.scale;
    node.target.scale.set(node.flipX ? -sc : sc, sc);
    if (typeof entry.rotation === 'number') node.target.rotation = entry.rotation;
  }

  nudgeSelectedScale(delta: number) {
    if (!this.layoutEditMode || !this.selectedLayoutId) return;
    const e = this.layoutMap[this.selectedLayoutId];
    if (!e) return;
    e.scale = Math.round(clamp(e.scale + delta, 0.35, 2.5) * 100) / 100;
    this.applyNodeLayout(this.selectedLayoutId);
    this.persistLayout();
  }

  nudgeSelectedZ(delta: number) {
    if (!this.layoutEditMode || !this.selectedLayoutId) return;
    const e = this.layoutMap[this.selectedLayoutId];
    if (!e) return;
    e.zIndex = Math.round(e.zIndex + delta);
    this.applyNodeLayout(this.selectedLayoutId);
    this.persistLayout();
  }

  exportLayoutJson(): string { return JSON.stringify(this.layoutMap, null, 2); }

  resetLayout() {
    this.layoutMap = cloneDefaultLayout();
    try { localStorage.removeItem(LAYOUT_STORAGE_KEY); } catch { /* ignore */ }
    for (const id of this.editableNodes.keys()) this.applyNodeLayout(id);
    this.selectLayoutItem(this.selectedLayoutId);
  }

  // -------------------------------------------------------------- Public Game API
  syncDragons(list: DragonInstance[]) {
    this.pendingDragons = list;
    if (!this.ready) return;
    const ids = new Set(list.map((d) => d.uid));
    for (const [id, a] of this.actors) {
      if (!ids.has(id)) { a.c.destroy({ children: true }); this.actors.delete(id); }
    }
    for (const d of list) {
      const ex = this.actors.get(d.uid);
      if (ex) { ex.inst = d; continue; }
      const a = new Actor(d);
      let bestX = -70, bestY = -10;
      for (let tries = 0; tries < 18; tries++) {
        const cand = this.avoidObstacles(rand(-150, 20), rand(-65, 55));
        const tooClose = [...this.actors.values()].some((o) => Math.hypot(o.x - cand.x, o.y - cand.y) < MIN_DRAGON_SEP);
        bestX = cand.x; bestY = cand.y;
        if (!tooClose) break;
      }
      a.x = bestX; a.y = bestY;
      a.c.on('pointerdown', (e) => this.onDownDragon(a, e.global.x, e.global.y));
      a.c.on('pointerover', () => { a.hovered = true; });
      a.c.on('pointerout', () => { a.hovered = false; });
      this.objects.addChild(a.c);
      this.actors.set(d.uid, a);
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
  zoomBy(delta: number) { this.followUid = null; this.userZoom = clamp(this.userZoom + delta, 0.72, 1.75); }
  resetCamera() { this.followUid = null; this.userZoom = 1; this.panX = 0; this.panY = 0; }

  // -------------------------------------------------------------- Asset Loading & Clean Scene Assembly
  private createAntiqueTooltip(text: string): Container {
    const c = new Container();
    const t = new Text({
      text,
      style: { fontFamily: 'Baloo 2, Nunito, sans-serif', fontSize: 12, fontWeight: '800', fill: 0x3b2410 },
    });
    t.anchor.set(0.5);
    const padW = Math.max(96, t.width + 20);
    const bg = new Graphics();
    bg.roundRect(-padW / 2, -13, padW, 26, 10)
      .fill({ color: 0xfbf0d4, alpha: 0.96 })
      .stroke({ width: 2.2, color: 0xc89b44, alpha: 0.98 });
    c.addChild(bg, t);
    c.visible = false;
    c.eventMode = 'none';
    return c;
  }

  private registerEditable(
    id: string,
    target: Container,
    baseScale: number,
    opts?: { flipX?: boolean; onGameClick?: () => void; hoverTip?: Container },
  ) {
    const node: EditableNode = { id, target, baseScale, flipX: opts?.flipX, bounceT: 0, hoverTip: opts?.hoverTip };
    this.editableNodes.set(id, node);
    this.applyNodeLayout(id);

    target.eventMode = 'static';
    target.cursor = 'pointer';
    target.on('pointerover', () => {
      if (node.hoverTip) node.hoverTip.visible = true;
      if (!this.layoutEditMode) node.bounceT = 0.001;
    });
    target.on('pointerout', () => {
      if (node.hoverTip) node.hoverTip.visible = false;
    });
    target.on('pointerdown', (e) => {
      if (this.layoutEditMode) {
        e.stopPropagation();
        this.panning = null;
        this.selectLayoutItem(id);
        const parent = target.parent ?? this.islandRoot;
        const lp = parent.toLocal({ x: e.global.x, y: e.global.y });
        const cur = this.layoutMap[id];
        this.layoutDrag = { id, ox: cur.x - lp.x, oy: cur.y - lp.y };
        return;
      }
      e.stopPropagation();
      node.bounceT = 0.001;
      opts?.onGameClick?.();
    });
  }

  private async loadAllAssets() {
    const keys = Object.keys(ENV_ASSETS) as (keyof typeof ENV_ASSETS)[];
    const loaded = await Promise.all(keys.map((k) => loadTextureSafe(ENV_ASSETS[k])));
    if (this.destroyed) return;
    const tex = Object.fromEntries(keys.map((k, i) => [k, loaded[i]])) as Record<keyof typeof ENV_ASSETS, Texture | null>;

    // 1. Nền bầu trời ban ngày (1920x1080 sạch watermark)
    if (tex.skyDay) {
      this.skySprite = new Sprite(tex.skyDay);
      this.bgLayer.addChild(this.skySprite);
    }

    // 2. Mây trôi parallax
    const cloudSpecs = [
      { t: tex.cloudWide, layer: 0, yFrac: 0.14, w: 360, speed: 6, alpha: 0.72 },
      { t: tex.cloudFluffy, layer: 0, yFrac: 0.28, w: 250, speed: 10, alpha: 0.76 },
      { t: tex.cloudWide, layer: 0, yFrac: 0.68, w: 420, speed: 8, alpha: 0.62 },
      { t: tex.cloudFluffy, layer: 1, yFrac: 0.84, w: 340, speed: 14, alpha: 0.42 },
      { t: tex.cloudWide, layer: 1, yFrac: 0.91, w: 460, speed: 18, alpha: 0.30 },
    ];
    const sw = this.app.screen.width || 1280, sh = this.app.screen.height || 720;
    cloudSpecs.forEach((spec, idx) => {
      if (!spec.t) return;
      const s = new Sprite(spec.t);
      s.anchor.set(0.5);
      s.scale.set(spec.w / Math.max(1, spec.t.width));
      s.alpha = spec.alpha;
      s.x = ((idx + 0.3) / cloudSpecs.length) * (sw + 320) - 160;
      s.y = sh * spec.yFrac;
      (spec.layer === 0 ? this.cloudBack : this.cloudFront).addChild(s);
      this.clouds.push({ s, speed: spec.speed, baseY: spec.yFrac, layer: spec.layer });
    });

    // 3. Đế Đảo Mây chính
    if (tex.islandBase) {
      const sp = new Sprite(tex.islandBase);
      sp.anchor.set(0.5, 0.48);
      sp.scale.set(1080 / Math.max(1, tex.islandBase.width));
      this.mainIslandSprite = sp;
      this.mainIslandLayer.addChild(sp);
    }

    // 4. Hai Đảo Phụ đối xứng + 2 Cầu Đá Bay + Sương Khóa + Bia Phong Ấn (zIndex lock = 100 > fog = -200!)
    this.buildTerritory('sanctuary', tex.islandSanctuary, tex.bridgeFloating, tex.fogLock, tex.lockMarker, false);
    this.buildTerritory('meadow', tex.islandMeadow, tex.bridgeFloating, tex.fogLock, tex.lockMarker, true);

    // 5. Hệ thống Nước Thật (water_stream.png + water_waterfall.png + DisplacementFilter mượt 3.5px + 1 sương radial mềm)
    const noiseTex = createWaterNoiseTexture(128);
    this.waterDispSprite = new Sprite(noiseTex);
    this.waterDispSprite.scale.set(2.2);
    this.waterLayer.addChild(this.waterDispSprite);
    this.waterDispFilter = new DisplacementFilter({ sprite: this.waterDispSprite, scale: { x: 3, y: 3 } });

    if (tex.waterStream) {
      const c = new Container();
      const ws = new Sprite(tex.waterStream);
      ws.anchor.set(0.5, 0.5);
      ws.alpha = 0.94;
      ws.filters = [this.waterDispFilter];
      c.addChild(ws);
      this.waterLayer.addChild(c);
      this.registerEditable('water_stream', c, 178 / Math.max(1, tex.waterStream.width));
    }
    if (tex.waterWaterfall) {
      const c = new Container();
      const wf = new Sprite(tex.waterWaterfall);
      wf.anchor.set(0.5, 0.06);
      wf.alpha = 0.95;
      wf.filters = [this.waterDispFilter];
      c.addChild(wf);
      this.waterLayer.addChild(c);
      this.registerEditable('water_waterfall', c, 118 / Math.max(1, tex.waterWaterfall.width));
    }
    // 1 texture radial gradient sương siêu mềm duy nhất ở chân thác (không vòng tròn cứng!)
    const mistTex = createSoftRadialTexture('rgba(235, 248, 255, 1)', 160);
    this.waterfallMistSprite = new Sprite(mistTex);
    this.waterfallMistSprite.anchor.set(0.5, 0.5);
    this.waterfallMistSprite.scale.set(1.35, 0.72);
    this.waterfallMistSprite.alpha = 0.2;
    this.waterLayer.addChild(this.waterfallMistSprite);

    // 6. Lớp Y-Sort: 5 Kỳ Quan (Contact Shadow + 1 radial glow siêu mềm ở tâm), Đài Lai Tạo, Cổng Thế Giới, cây rìa
    const placeBuilding = (
      id: string,
      t: Texture | null,
      targetW: number,
      shadowRx: number,
      shadowRy: number,
      opts?: { onGameClick?: () => void; glowRgba?: string; glowOffsetY?: number; swayTree?: boolean },
    ) => {
      if (!t) return;
      const c = new Container();
      const sh = new Graphics();
      sh.ellipse(0, 2, shadowRx, shadowRy).fill({ color: 0x1b331c, alpha: 0.24 });
      sh.ellipse(0, 2, shadowRx * 0.68, shadowRy * 0.62).fill({ color: 0x122413, alpha: 0.44 });

      const s = new Sprite(t);
      s.anchor.set(0.5, 0.88);
      s.scale.set(targetW / Math.max(1, t.width));
      c.addChild(sh, s);

      if (opts?.glowRgba) {
        const softTex = createSoftRadialTexture(opts.glowRgba, 128);
        const gs = new Sprite(softTex);
        gs.anchor.set(0.5);
        gs.blendMode = 'add';
        gs.position.set(0, opts.glowOffsetY ?? -s.height * 0.48);
        gs.scale.set(0.95);
        gs.alpha = 0.18;
        c.addChild(gs);
        this.wonderGlows.push({ s: gs, phase: rand(0, Math.PI * 2) });

        // 3 hạt nguyên tố siêu mềm bằng soft-radial Sprite (không viền cứng) bay chậm rồi tan biến (alpha -> 0)
        for (let m = 0; m < 3; m++) {
          const ms = new Sprite(softTex);
          ms.anchor.set(0.5);
          ms.blendMode = 'add';
          ms.scale.set(rand(0.11, 0.19));
          ms.alpha = 0;
          const ox = rand(-22, 22);
          const oy = (opts.glowOffsetY ?? -s.height * 0.42) + rand(-8, 12);
          ms.position.set(ox, oy);
          c.addChild(ms);
          this.wonderMotes.push({
            s: ms, ox, oy, age: rand(0, 2.8), max: rand(2.4, 3.6),
            driftX: rand(-10, 10), riseY: rand(34, 54),
          });
        }
      }

      if (opts?.swayTree) {
        this.swayTrees.push({ s, phase: rand(0, Math.PI * 2), amp: 0.015 });
      }

      const tip = this.createAntiqueTooltip(this.layoutMap[id]?.label ?? id);
      tip.position.set(0, -s.height * 0.94);
      c.addChild(tip);
      this.objects.addChild(c);
      this.registerEditable(id, c, 1, { onGameClick: opts?.onGameClick, hoverTip: tip });
    };

    placeBuilding('wonder_metal', tex.wonderMetal, 112, 46, 15, { glowRgba: 'rgba(255, 224, 130, 1)' });
    placeBuilding('wonder_wood', tex.wonderWood, 120, 48, 16, { glowRgba: 'rgba(255, 178, 214, 1)' });
    placeBuilding('wonder_water', tex.wonderWater, 110, 45, 15, { glowRgba: 'rgba(110, 225, 255, 1)' });
    placeBuilding('wonder_earth', tex.wonderEarth, 116, 48, 16, { glowRgba: 'rgba(245, 196, 82, 1)' });
    placeBuilding('wonder_fire', tex.wonderFire, 116, 48, 16, { glowRgba: 'rgba(255, 122, 48, 1)' });
    placeBuilding('breeding_altar', tex.breedingAltar, 142, 60, 21, {
      onGameClick: () => this.cb.onBreedingAltar(),
      glowRgba: 'rgba(255, 232, 140, 1)',
      glowOffsetY: -36,
    });

    // Cổng Thế Giới Rồng che kín tàn tích đá vỡ ở chính giữa rìa trên + PortalVortexFilter trong vòm rỗng
    if (tex.worldGate) {
      const gateC = new Container();
      const sh = new Graphics();
      sh.ellipse(0, 4, 82, 22).fill({ color: 0x1b331c, alpha: 0.30 });
      this.portalPlane.clear();
      this.portalPlane.ellipse(0, -82, 40, 56).fill({ color: 0xffffff, alpha: 1 });
      this.portalPlane.filters = [this.portalFilter];
      this.portalPlane.blendMode = 'add';
      this.portalPlane.alpha = 0.86;
      const gateSp = new Sprite(tex.worldGate);
      gateSp.anchor.set(0.5, 0.88);
      gateSp.scale.set(212 / Math.max(1, tex.worldGate.width));
      const tip = this.createAntiqueTooltip(this.layoutMap.world_gate.label);
      tip.position.set(0, -gateSp.height * 0.94);
      gateC.addChild(sh, this.portalPlane, gateSp, tip);
      this.objects.addChild(gateC);
      this.registerEditable('world_gate', gateC, 1, { onGameClick: () => this.cb.onPortal(), hoverTip: tip });
      gateC.on('pointerover', () => { this.portalHovered = true; });
      gateC.on('pointerout', () => { this.portalHovered = false; });
    }

    // Cây & đá ở góc rìa trống (không đè wonder_wood, wonder_earth, wonder_fire)
    placeBuilding('prop_sakura_far', tex.propSakura, 118, 40, 14, { swayTree: true });
    placeBuilding('prop_tree_top', tex.propTreeGreen, 108, 36, 12, { swayTree: true });
    placeBuilding('prop_rock_bottom', tex.propRockRune, 78, 32, 11);

    this.layout();
  }

  private buildTerritory(
    id: TerritoryId,
    islTex: Texture | null,
    bridgeTex: Texture | null,
    fogTex: Texture | null,
    lockTex: Texture | null,
    flipBridge: boolean,
  ) {
    if (!islTex || !bridgeTex || !fogTex || !lockTex) return;
    const bridgeC = new Container();
    const bSp = new Sprite(bridgeTex);
    bSp.anchor.set(0.5, 0.5);
    bridgeC.addChild(bSp);

    const islC = new Container();
    const iSp = new Sprite(islTex);
    iSp.anchor.set(0.5, 0.5);
    islC.addChild(iSp);

    const fog = new Sprite(fogTex);
    fog.anchor.set(0.5, 0.5);
    fog.scale.set(490 / Math.max(1, fogTex.width));
    fog.zIndex = -200; // luôn nằm trên đảo phụ (-400) và DƯỚI Bia Phong Ấn (+100)!

    const lockC = new Container();
    const lSp = new Sprite(lockTex);
    lSp.anchor.set(0.5, 0.85);
    const lockTip = this.createAntiqueTooltip(id === 'sanctuary' ? 'Mở Đảo Thánh Điện' : 'Mở Đảo Bốn Mùa');
    lockTip.position.set(0, -lSp.height * (92 / Math.max(1, lockTex.width)) - 10);
    lockC.addChild(lSp, lockTip);

    this.subIslandsLayer.addChild(bridgeC, islC, fog, lockC);

    this.registerEditable(`bridge_${id}`, bridgeC, 210 / Math.max(1, bridgeTex.width), { flipX: flipBridge });
    this.registerEditable(`territory_${id}`, islC, 395 / Math.max(1, islTex.width));
    this.registerEditable(`lock_${id}`, lockC, 92 / Math.max(1, lockTex.width), {
      onGameClick: () => this.cb.onTerritoryLock(id),
      hoverTip: lockTip,
    });

    this.territories[id] = {
      id, island: islC, bridge: bridgeC, fog, lock: lockC,
      unlockK: this.unlockedState[id] ? 1 : 0,
    };
  }

  private layout() {
    const w = this.app.screen.width, h = this.app.screen.height;
    if (this.skySprite) {
      const sp = this.skySprite;
      const sc = Math.max(w / Math.max(1, sp.texture.width), h / Math.max(1, sp.texture.height));
      sp.scale.set(sc);
      sp.position.set((w - sp.texture.width * sc) / 2, (h - sp.texture.height * sc) / 2);
    }
    for (const c of this.clouds) c.s.y = h * c.baseY;
    this.rain = Array.from({ length: 120 }, () => ({ x: Math.random() * w, y: Math.random() * h, v: rand(680, 960) }));
  }

  private avoidObstacles(x: number, y: number): { x: number; y: number } {
    let rx = x, ry = y;
    for (const entry of Object.values(this.layoutMap)) {
      if (!entry.obstacleRadius) continue;
      const dx = rx - entry.x, dy = ry - entry.y;
      const d = Math.hypot(dx, dy);
      if (d < entry.obstacleRadius) {
        const nx = d > 0.01 ? dx / d : 0;
        const ny = d > 0.01 ? dy / d : 1;
        rx = entry.x + nx * entry.obstacleRadius;
        ry = entry.y + ny * entry.obstacleRadius;
      }
    }
    for (const o of STATIC_OBSTACLES) {
      const dx = rx - o.x, dy = ry - o.y;
      const d = Math.hypot(dx, dy);
      if (d < o.r) {
        const nx = d > 0.01 ? dx / d : 0;
        const ny = d > 0.01 ? dy / d : 1;
        rx = o.x + nx * o.r;
        ry = o.y + ny * o.r;
      }
    }
    return clampToWalkable(rx, ry);
  }

  private spawnManualHarvest(a: Actor, amount: number) {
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
    const sy = a.y - a.z - 56 * a.speciesScale;
    c.position.set(sx, sy);
    c.eventMode = 'none';
    this.zoneLabelLayer.addChild(c);
    this.harvestPopups.push({ c, x: sx, y: sy, age: 0, max: 1.15 });
  }

  // -------------------------------------------------------------- Input
  private onWheel(e: WheelEvent) {
    e.preventDefault();
    if (this.layoutEditMode && this.selectedLayoutId) {
      this.nudgeSelectedScale(e.deltaY > 0 ? -0.05 : 0.05);
      return;
    }
    this.userZoom = clamp(this.userZoom + (e.deltaY > 0 ? -0.1 : 0.1), 0.72, 1.75);
    if (this.followUid) this.followUid = null;
  }

  private onDownDragon(a: Actor, gx: number, gy: number) {
    if (this.layoutEditMode) return;
    this.panning = null;
    const p = this.objects.toLocal({ x: gx, y: gy });
    this.drag = { a, ox: a.x - p.x, oy: a.y - p.y, sx: gx, sy: gy, moved: false };
  }

  private onMove(gx: number, gy: number) {
    const w = this.app.screen.width, h = this.app.screen.height;
    this.par.tx = gx / Math.max(1, w) - 0.5;
    this.par.ty = gy / Math.max(1, h) - 0.5;

    if (this.layoutDrag && this.layoutEditMode) {
      const node = this.editableNodes.get(this.layoutDrag.id);
      const entry = this.layoutMap[this.layoutDrag.id];
      if (node && entry) {
        const parent = node.target.parent ?? this.islandRoot;
        const lp = parent.toLocal({ x: gx, y: gy });
        entry.x = Math.round(lp.x + this.layoutDrag.ox);
        entry.y = Math.round(lp.y + this.layoutDrag.oy);
        if (!this.layoutDrag.id.startsWith('lock_') && !this.layoutDrag.id.startsWith('bridge_') && !this.layoutDrag.id.startsWith('territory_')) {
          entry.zIndex = entry.y;
        }
        this.applyNodeLayout(this.layoutDrag.id);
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
        // Siết chặt panBounds theo vùng đảo đang mở (không bao giờ kéo đảo trôi khỏi màn hình)
        const hasExp = this.unlockedState.sanctuary || this.unlockedState.meadow;
        const maxPanX = (hasExp ? 290 : 185) * Math.max(0.9, this.camZoom);
        const maxPanY = (hasExp ? 165 : 115) * Math.max(0.9, this.camZoom);
        this.panX = clamp(this.panning.ox + dx, -maxPanX, maxPanX);
        this.panY = clamp(this.panning.oy + dy, -maxPanY, maxPanY);
      }
      return;
    }

    const d = this.drag;
    if (!d) return;
    if (!d.moved && Math.hypot(gx - d.sx, gy - d.sy) < 6) return;
    if (!d.moved) { d.moved = true; d.a.held = true; d.a.pending = null; this.app.canvas.style.cursor = 'grabbing'; }
    const p = this.objects.toLocal({ x: gx, y: gy });
    const c = this.avoidObstacles(p.x + d.ox, p.y + d.oy);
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
      // Chỉ hiện số bay gọn đẹp khi người chơi CHỦ ĐỘNG bấm vào rồng để thu hoạch nhẹ
      if (d.a.inst.stage === 'adult') {
        this.cb.onEssence(2);
        this.spawnManualHarvest(d.a, 2);
      }
      this.cb.onSelect(d.a.inst.uid);
    }
  }

  // -------------------------------------------------------------- 60 FPS Main Loop
  private update(dt: number) {
    this.t += dt;
    const w = this.app.screen.width, h = this.app.screen.height;

    const nt = !this.genesis && this.weather === 'moon' ? 1 : 0;
    const st = !this.genesis && this.weather === 'storm' ? 1 : 0;
    this.nightK = lerp(this.nightK, nt, 1 - Math.exp(-dt * 1.6));
    this.stormK = lerp(this.stormK, st, 1 - Math.exp(-dt * 1.6));
    this.genesisK = lerp(this.genesisK, this.genesis ? 1 : 0, 1 - Math.exp(-dt * 1.1));
    const gk = this.genesisK;

    this.astralOverlay.clear();
    if (gk > 0.01) this.astralOverlay.rect(0, 0, w, h).fill({ color: 0x0b0528, alpha: 0.72 * gk });
    const ovA = Math.min(0.38, this.nightK * 0.30 + this.stormK * 0.24);
    this.overlay.clear();
    if (ovA > 0.01) this.overlay.rect(0, 0, w, h).fill({ color: this.stormK > 0.2 ? 0x1b2434 : 0x0d1542, alpha: ovA });

    // Parallax clouds
    this.par.x = lerp(this.par.x, this.par.tx, 1 - Math.exp(-dt * 3));
    this.par.y = lerp(this.par.y, this.par.ty, 1 - Math.exp(-dt * 3));
    this.cloudBack.x = -this.par.x * 20; this.cloudBack.y = -this.par.y * 8;
    this.cloudFront.x = -this.par.x * 52; this.cloudFront.y = -this.par.y * 18;
    const cloudTint = lerpColor(lerpColor(0xffffff, 0x99a8d8, this.nightK), 0x828c9c, this.stormK);
    for (const c of this.clouds) {
      c.s.x += c.speed * (1 + this.stormK * 0.6) * dt;
      c.s.tint = gk > 0.3 ? lerpColor(cloudTint, 0x5c4a8a, gk) : cloudTint;
      if (c.s.x > w + 280) c.s.x = -280;
    }

    // Camera cân đối chính giữa, thấp thoáng 2 đảo phụ + Bia Phong Ấn hai bên, khóa cứng panBounds
    const baseS = Math.min(w / 1280, h / 800);
    const followActor = this.followUid && !this.layoutEditMode ? this.actors.get(this.followUid) : null;
    this.camZoom = lerp(this.camZoom, followActor ? 1.32 : this.userZoom, 1 - Math.exp(-dt * 5));
    const s = baseS * this.camZoom;
    this.world.scale.set(s);
    const hasExp = this.unlockedState.sanctuary || this.unlockedState.meadow;
    const maxPanX = (hasExp ? 290 : 185) * Math.max(0.9, this.camZoom);
    const maxPanY = (hasExp ? 165 : 115) * Math.max(0.9, this.camZoom);
    this.panX = clamp(this.panX, -maxPanX, maxPanX);
    this.panY = clamp(this.panY, -maxPanY, maxPanY);
    const targetOffX = followActor ? -followActor.x * s : this.panX;
    const targetOffY = followActor ? -(followActor.y - followActor.z * 0.4) * s : this.panY;
    this.camOffX = lerp(this.camOffX, targetOffX, 1 - Math.exp(-dt * 5));
    this.camOffY = lerp(this.camOffY, targetOffY, 1 - Math.exp(-dt * 5));
    this.world.x = w / 2 + this.camOffX - this.par.x * 8;
    this.world.y = h * 0.54 + this.camOffY - this.par.y * 5;
    this.islandRoot.y = Math.sin(this.t * 0.85) * 2.5; // bồng bềnh rất nhẹ ±2.5px cho cả khối đảo

    // Cuộn DisplacementFilter dọc theo chiều dòng chảy nước thật
    if (this.waterDispSprite) {
      this.waterDispSprite.y = (this.t * 42) % 256;
      this.waterDispSprite.x = (this.t * 14) % 256;
    }
    if (this.waterfallMistSprite) {
      const wf = this.layoutMap.water_waterfall;
      this.waterfallMistSprite.position.set((wf?.x ?? -28) + 4, (wf?.y ?? 122) + 148);
      this.waterfallMistSprite.alpha = 0.14 + (0.5 + 0.5 * Math.sin(this.t * 1.8)) * 0.08;
    }

    // 1 lớp hào quang chuyển sắc siêu mềm thở nhẹ (0.12 -> 0.25) tại tâm Kỳ Quan + hạt nguyên tố mềm tan dần
    for (const wg of this.wonderGlows) {
      wg.s.alpha = 0.12 + (0.5 + 0.5 * Math.sin(this.t * 1.8 + wg.phase)) * 0.13;
    }
    for (const wm of this.wonderMotes) {
      wm.age += dt;
      if (wm.age >= wm.max) wm.age -= wm.max;
      const u = wm.age / wm.max;
      wm.s.position.set(wm.ox + Math.sin(this.t * 1.4 + wm.ox) * 6 + wm.driftX * u, wm.oy - wm.riseY * u);
      wm.s.alpha = Math.sin(u * Math.PI) * 0.34;
    }

    // Dao động gió cực nhẹ CHỈ cho tán cây (anchor ở gốc; khóa cứng toàn bộ công trình đá!)
    for (const tr of this.swayTrees) {
      tr.s.rotation = Math.sin(this.t * 1.4 + tr.phase) * tr.amp;
    }

    // Phản hồi bấm Juicy 1.0 -> 1.06 -> 1.0 trong 160ms
    for (const node of this.editableNodes.values()) {
      if (node.bounceT > 0) {
        node.bounceT += dt / 0.16;
        const entry = this.layoutMap[node.id];
        if (entry) {
          const mul = node.bounceT >= 1 ? 1 : juicyHoverScale(node.bounceT);
          const sc = node.baseScale * entry.scale * mul;
          node.target.scale.set(node.flipX ? -sc : sc, sc);
        }
        if (node.bounceT >= 1) node.bounceT = 0;
      }
    }

    // 2 Đảo phụ + Bia Phong Ấn luôn nổi trên fog_lock
    (['sanctuary', 'meadow'] as TerritoryId[]).forEach((id) => {
      const tv = this.territories[id];
      if (!tv) return;
      tv.unlockK = lerp(tv.unlockK, this.unlockedState[id] ? 1 : 0, 1 - Math.exp(-dt * 2.2));
      const uk = tv.unlockK;
      const islEntry = this.layoutMap[`territory_${id}`];
      tv.fog.position.set(islEntry.x, islEntry.y - 8);
      tv.fog.alpha = Math.max(0, (1 - uk) * 0.88);
      tv.fog.visible = tv.fog.alpha > 0.02;
      tv.lock.alpha = Math.max(0, 1 - uk * 1.4);
      tv.lock.visible = this.layoutEditMode || tv.lock.alpha > 0.02;
      tv.bridge.alpha = 0.55 + uk * 0.45;
    });

    // Portal Vortex trong vòm rỗng world_gate
    this.portalHoverK = lerp(this.portalHoverK, this.portalHovered ? 1 : 0, 1 - Math.exp(-dt * 9));
    this.portalFilter.time = this.t;
    this.portalFilter.swirl = lerp(3.6, 5.4, this.portalHoverK);
    this.portalFilter.intensity = (0.78 + gk * 0.25) * (1 + this.portalHoverK * 0.3);

    this.drawEditorHighlight();

    // Đàn rồng: khóa trong lõi thảm cỏ, né vật cản & tách khoảng cách 114px
    const envTint = gk > 0.35 ? lerpColor(0xffffff, 0xd8e4ff, gk) : this.nightK > 0.3 ? lerpColor(0xffffff, 0xbecbf0, this.nightK) : 0xffffff;
    if (this.mainIslandSprite) this.mainIslandSprite.tint = envTint;

    const actorList = [...this.actors.values()];
    for (const a of actorList) {
      a.update(dt, this.weather);
      if (!a.held) {
        const safe = this.avoidObstacles(a.x, a.y);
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
          const pA = this.avoidObstacles(A.x + nx * push * 0.5, A.y + ny * push * 0.5);
          const pB = this.avoidObstacles(B.x - nx * push * 0.5, B.y - ny * push * 0.5);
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
    const g = this.editorHighlightG;
    g.clear();
    if (!this.layoutEditMode || !this.selectedLayoutId) return;
    const e = this.layoutMap[this.selectedLayoutId];
    if (!e) return;
    g.circle(e.x, e.y, 8).fill({ color: 0xffd24a, alpha: 0.92 });
    g.circle(e.x, e.y, 44 * e.scale).stroke({ width: 2.2, color: 0xffe48a, alpha: 0.95 });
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

  /** Chỉ tính toán trạng thái Tương Sinh ngầm (KHÔNG vẽ tia cung vector rác trên mặt đảo) */
  private updateSynergyStateOnly() {
    const list = [...this.actors.values()];
    const links: LinkInfo[] = [];
    for (const a of list) a.linked = 0;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const A = list[i], B = list[j];
        if (A.held || B.held || Math.hypot(A.x - B.x, (A.y - B.y) * 1.5) > 175) continue;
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
      f.y -= 36 * dt;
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
