// Động cơ Đảo Mây Live Animated Map 2.5D (PixiJS v8):
// - Nạp video lặp mượt island_live.webm (fallback island_live.mp4) làm VideoSource nền chính (1920x1080)
// - Hiển thị tức thì island_live_poster.jpg trong lúc chờ video; tự mở phát an toàn sau click đầu nếu bị chặn autoplay
// - ColorMatrixFilter chuyển sắc ấm/lạnh theo Thời tiết (Ngày / Đêm Trăng / Mưa Bão / Ngân Hà)
// - 7 Hitbox công trình + 2 Đảo Phụ (fog_lock + territory_lock_marker) theo tọa độ chuẩn hóa 0..1 trong islandRoot
// - Vùng đi lại 2 bãi cỏ nối qua cầu đá trung tâm (0.50, 0.49), né suối & 7 công trình, siết chặt panBounds 1920x1080
// - Giữ nguyên Dev Layout Editor (phím L) kéo thả & xuất JSON tọa độ.
import {
  Application, Circle, ColorMatrixFilter, Container, Graphics, MeshPlane, Rectangle, Sprite, Text, Texture, VideoSource,
} from 'pixi.js';
import {
  SPECIES, TIER_INFO, isSinh,
  type DragonInstance, type Element, type Tier,
} from '../data/dragons';
import type { TerritoryId } from '../data/progression';
import defaultLayoutRaw from '../config/islandLayout.json';
import { drawDragon, type DragonState } from '../renderer/dragonArt';
import { ENV_ASSETS, getCachedTexture, loadTextureSafe } from '../renderer/assetLoader';
import type { CosmicWeather, Weather } from '../store/gameStore';

export const MAP_W = 1920;
export const MAP_H = 1080;
export const LAYOUT_STORAGE_KEY = 'dragon_realm_live_island_layout_v1';

export interface LayoutEntry {
  label: string;
  x: number;
  y: number;
  nx?: number;
  ny?: number;
  nr?: number;
  scale: number;
  zIndex: number;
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

const TIER_SCALE: Record<Tier, number> = { origin: 0.78, variant: 0.92, emperor: 1.08 };
const MIN_DRAGON_SEP = 92;

const BRIDGE_PT = { x: 0.50 * MAP_W, y: 0.49 * MAP_H };

/**
 * Vùng đi lại của Đàn Rồng trong hệ tọa độ 1920x1080:
 * - Bãi cỏ trái:  x: 0.38–0.48, y: 0.45–0.67
 * - Bãi cỏ phải:  x: 0.52–0.62, y: 0.37–0.59
 * - Nối qua cầu đá trung tâm tại (0.50, 0.49); tuyệt đối né dòng suối trên/dưới cầu.
 */
const WALKABLE_POLY: [number, number][] = [
  [0.38 * MAP_W, 0.45 * MAP_H],
  [0.48 * MAP_W, 0.45 * MAP_H],
  [0.48 * MAP_W, 0.468 * MAP_H],
  [0.52 * MAP_W, 0.468 * MAP_H],
  [0.52 * MAP_W, 0.37 * MAP_H],
  [0.62 * MAP_W, 0.37 * MAP_H],
  [0.62 * MAP_W, 0.59 * MAP_H],
  [0.52 * MAP_W, 0.59 * MAP_H],
  [0.52 * MAP_W, 0.512 * MAP_H],
  [0.48 * MAP_W, 0.512 * MAP_H],
  [0.48 * MAP_W, 0.67 * MAP_H],
  [0.38 * MAP_W, 0.67 * MAP_H],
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
          nx: Math.round((ov.x / MAP_W) * 1000) / 1000,
          ny: Math.round((ov.y / MAP_H) * 1000) / 1000,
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

function clampToWalkable(x: number, y: number): { x: number; y: number } {
  if (pointInPoly(x, y, WALKABLE_POLY)) return { x, y };
  let bestX = BRIDGE_PT.x, bestY = BRIDGE_PT.y, bestD2 = Infinity;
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

function randomWalkablePoint(): { x: number; y: number } {
  if (Math.random() < 0.5) {
    return { x: rand(0.385, 0.475) * MAP_W, y: rand(0.46, 0.66) * MAP_H };
  }
  return { x: rand(0.525, 0.615) * MAP_W, y: rand(0.38, 0.58) * MAP_H };
}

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
  x = BRIDGE_PT.x; y = BRIDGE_PT.y; z = 0;
  vx = 0; vy = 0;
  tx = BRIDGE_PT.x; ty = BRIDGE_PT.y;
  finalTarget: { x: number; y: number } | null = null;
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
    this.c.hitArea = new Rectangle(-38, -78, 80, 88);
    this.body.scale.set(this.speciesScale);
    const p = randomWalkablePoint();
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
    if (d < 5) {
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
    if (Math.abs(dx) > 1.2) this.facing = dx > 0 ? 1 : -1;
    return false;
  }

  go(x: number, y: number, state: 'walk' | 'run' | 'fly', pending: 'eat' | 'sleep' | null = null) {
    const dest = clampToWalkable(x, y);
    const curLeft = this.x < 0.49 * MAP_W;
    const destLeft = dest.x < 0.49 * MAP_W;
    // Nếu đi bộ/chạy sang bãi cỏ bên kia -> đi qua cầu đá trung tâm (0.50, 0.49) để né dòng suối
    if (state !== 'fly' && curLeft !== destLeft) {
      this.tx = BRIDGE_PT.x;
      this.ty = BRIDGE_PT.y;
      this.finalTarget = dest;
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
    const pt = randomWalkablePoint();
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
      zTarget = 26;
    } else {
      switch (this.state) {
        case 'idle':
          this.timer -= dt;
          if (this.timer <= 0) this.pickNext(weather);
          break;
        case 'walk':
        case 'run': {
          const sp = (this.state === 'run' ? 115 : 46) * (0.85 + (this.sp.attack.speed / 60) * 0.2);
          this.phase += dt * (this.state === 'run' ? 13 : 7.5);
          if (this.moveToward(dt, sp)) this.arrive();
          break;
        }
        case 'fly': {
          if (this.flyStage === 'up') {
            zTarget = 72;
            if (this.z > 65) this.flyStage = 'cruise';
          } else if (this.flyStage === 'cruise') {
            zTarget = 72 + Math.sin(this.t * 2) * 6;
            if (this.moveToward(dt, 130)) this.flyStage = 'down';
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
      const baseH = this.inst.stage === 'baby' ? 84 : 130;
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

    // Contact Shadow mềm dưới chân rồng (alpha ~0.42)
    const height = clamp((this.z + bounceY) / 90, 0, 1);
    const sleeping = this.state === 'sleep' && !this.held;
    const w = (sleeping ? 34 : 28) * sc * (1 - height * 0.45);
    this.shadow.clear();
    this.shadow.ellipse(0, 1, w * 1.18, w * 0.32).fill({ color: 0x1a301a, alpha: 0.22 * (1 - height * 0.6) });
    this.shadow.ellipse(0, 1, w * 0.78, w * 0.2).fill({ color: 0x122413, alpha: 0.42 * (1 - height * 0.7) });

    this.ring.clear();
    if (selected) {
      this.ring.ellipse(0, 2, 40 * sc, 12 * sc).stroke({ width: 2.5, color: 0xffd04a, alpha: 0.9 });
    }

    this.zzz.visible = sleeping;
    if (sleeping) {
      const k = (this.t * 0.55) % 1;
      this.zzz.position.set(22 * this.facing + Math.sin(this.t * 2) * 3, -44 - k * 24);
      this.zzz.alpha = 1 - k;
      this.zzz.scale.set(0.75 + k * 0.35);
    }

    const headY = -(this.z + bounceY) - (this.inst.stage === 'baby' ? 68 : 96) * sc;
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
  kind: 'hitbox' | 'territory';
  hovered: boolean;
  hoverK: number;
  hoverGlow?: Sprite;
  hoverTip?: Container;
}

interface TerritoryVisual {
  id: TerritoryId;
  root: Container;
  fog: Sprite;
  lock: Sprite;
  unlockK: number;
}

export class IslandEngine {
  private app!: Application;
  private host!: HTMLElement;
  private destroyed = false;
  private ready = false;

  private world = new Container();
  /** Container gốc 1920x1080 gom videoSprite, hitbox công trình, 2 đảo phụ khóa sương mù và đàn rồng */
  private islandRoot = new Container();
  private mapLayer = new Container();
  private territoryLayer = new Container();
  private hitboxLayer = new Container();
  private objects = new Container();
  private editorHighlightG = new Graphics();
  private zoneLabelLayer = new Container();

  private posterSprite: Sprite | null = null;
  private videoSprite: Sprite | null = null;
  private videoEl: HTMLVideoElement | null = null;
  private videoSource: VideoSource | null = null;
  private weatherFilter = new ColorMatrixFilter();

  private layoutMap: IslandLayoutMap = loadSavedLayout();
  private editableNodes = new Map<string, EditableNode>();
  private layoutEditMode = false;
  private selectedLayoutId: string | null = null;
  private layoutDrag: { id: string; ox: number; oy: number } | null = null;

  private territories: Record<TerritoryId, TerritoryVisual | null> = { sanctuary: null, meadow: null };
  private unlockedState: Record<TerritoryId, boolean> = { sanctuary: false, meadow: false };

  private rainG = new Graphics();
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
  private panning: { sx: number; sy: number; ox: number; oy: number; moved: boolean } | null = null;
  private drag: { a: Actor; ox: number; oy: number; sx: number; sy: number; moved: boolean } | null = null;
  private linkKey = '';

  private onWheelBound = (e: WheelEvent) => this.onWheel(e);
  private onUnlockAudioVideoBound = () => this.tryPlayVideo();

  constructor(private cb: IslandCallbacks) {}

  async init(host: HTMLElement) {
    this.host = host;
    const app = new Application();
    await app.init({
      resizeTo: host,
      backgroundColor: 0x0b1622,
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
    this.islandRoot.pivot.set(MAP_W / 2, MAP_H / 2);
    this.mapLayer.filters = [this.weatherFilter];

    this.islandRoot.addChild(
      this.mapLayer,
      this.territoryLayer,
      this.hitboxLayer,
      this.objects,
      this.editorHighlightG,
      this.zoneLabelLayer,
    );
    this.world.addChild(this.islandRoot);
    app.stage.addChild(this.world, this.rainG);

    await this.loadLiveMapAndOverlays();

    window.addEventListener('pointerdown', this.onUnlockAudioVideoBound, { passive: true });
    window.addEventListener('keydown', this.onUnlockAudioVideoBound, { passive: true });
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
    window.removeEventListener('pointerdown', this.onUnlockAudioVideoBound);
    window.removeEventListener('keydown', this.onUnlockAudioVideoBound);
    if (this.videoEl) {
      try {
        this.videoEl.pause();
        this.videoEl.innerHTML = '';
        this.videoEl.load();
      } catch { /* ignore */ }
      this.videoEl = null;
    }
    this.videoSource = null;
    if (this.ready) {
      this.app.canvas.removeEventListener('wheel', this.onWheelBound);
      this.app.destroy({ removeView: true }, { children: true, texture: true });
    }
    this.ready = false;
  }

  private tryPlayVideo() {
    if (!this.videoEl) return;
    if (this.videoEl.paused) {
      this.videoEl.play().catch(() => { /* chờ tương tác tiếp theo nếu bị chặn */ });
    }
  }

  // -------------------------------------------------------------- Dev Layout Editor API (Phím L)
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
    node.target.scale.set(sc, sc);
  }

  nudgeSelectedScale(delta: number) {
    if (!this.layoutEditMode || !this.selectedLayoutId) return;
    const e = this.layoutMap[this.selectedLayoutId];
    if (!e) return;
    e.scale = Math.round(clamp(e.scale + delta, 0.35, 2.5) * 100) / 100;
    if (typeof e.nr === 'number') {
      e.obstacleRadius = Math.round(e.nr * MAP_W * e.scale);
    }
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
      let best = randomWalkablePoint();
      for (let tries = 0; tries < 18; tries++) {
        const cand = this.avoidObstacles(randomWalkablePoint().x, randomWalkablePoint().y);
        const tooClose = [...this.actors.values()].some((o) => Math.hypot(o.x - cand.x, o.y - cand.y) < MIN_DRAGON_SEP);
        best = cand;
        if (!tooClose) break;
      }
      a.x = best.x; a.y = best.y;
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
  zoomBy(delta: number) { this.followUid = null; this.userZoom = clamp(this.userZoom + delta, 1.0, 1.85); }
  resetCamera() { this.followUid = null; this.userZoom = 1; this.panX = 0; this.panY = 0; }

  // -------------------------------------------------------------- Live Video Map + Hitboxes + Territories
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

  private registerEditable(
    id: string,
    target: Container,
    baseScale: number,
    kind: 'hitbox' | 'territory',
    opts?: { onGameClick?: () => void; hoverTip?: Container; hoverGlow?: Sprite },
  ) {
    const node: EditableNode = {
      id, target, baseScale, kind,
      hovered: false, hoverK: 0,
      hoverTip: opts?.hoverTip, hoverGlow: opts?.hoverGlow,
    };
    this.editableNodes.set(id, node);
    this.applyNodeLayout(id);

    target.eventMode = 'static';
    target.cursor = 'pointer';
    target.on('pointerover', () => {
      node.hovered = true;
      if (node.hoverTip) node.hoverTip.visible = true;
    });
    target.on('pointerout', () => {
      node.hovered = false;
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
      opts?.onGameClick?.();
    });
  }

  private async loadLiveMapAndOverlays() {
    // 1. Nạp ảnh chờ Poster tức thì (hiển thị ngay trong khi video tải) + fog_lock & territory_lock_marker
    const [posterTex, fogTex, lockTex] = await Promise.all([
      loadTextureSafe(ENV_ASSETS.islandLivePoster),
      loadTextureSafe(ENV_ASSETS.fogLock),
      loadTextureSafe(ENV_ASSETS.lockMarker),
    ]);
    if (this.destroyed) return;

    if (posterTex) {
      const pSp = new Sprite(posterTex);
      pSp.width = MAP_W;
      pSp.height = MAP_H;
      pSp.position.set(0, 0);
      this.posterSprite = pSp;
      this.mapLayer.addChild(pSp);
    }

    // 2. Tạo thẻ <video> ẩn ưu tiên WebM (VP9), fallback MP4 (H.264) -> nạp thành PixiJS v8 VideoSource
    this.initLiveVideoElement();

    // 3. Xây 7 Hitbox Công Trình theo tọa độ chuẩn hóa 0..1 trong islandLayout.json
    const buildingMeta: Record<string, { glowRgba: string; onClick?: () => void }> = {
      wonder_metal: { glowRgba: 'rgba(255, 224, 130, 1)' },
      wonder_earth: { glowRgba: 'rgba(245, 196, 82, 1)' },
      world_gate: { glowRgba: 'rgba(175, 225, 255, 1)', onClick: () => this.cb.onPortal() },
      wonder_water: { glowRgba: 'rgba(110, 225, 255, 1)' },
      breeding_altar: { glowRgba: 'rgba(255, 232, 140, 1)', onClick: () => this.cb.onBreedingAltar() },
      wonder_wood: { glowRgba: 'rgba(255, 178, 214, 1)' },
      wonder_fire: { glowRgba: 'rgba(255, 122, 48, 1)' },
    };

    for (const [id, meta] of Object.entries(buildingMeta)) {
      const entry = this.layoutMap[id];
      if (!entry) continue;
      const radius = Math.round((entry.nr ?? 0.045) * MAP_W);
      const c = new Container();
      c.hitArea = new Circle(0, 0, radius);

      // 1 lớp quầng sáng chuyển sắc siêu mềm chỉ rực nhẹ khi hover (không vẽ chấm/viền cứng!)
      const glowTex = createSoftRadialTexture(meta.glowRgba, 128);
      const glowSp = new Sprite(glowTex);
      glowSp.anchor.set(0.5);
      glowSp.blendMode = 'add';
      glowSp.width = radius * 2.1;
      glowSp.height = radius * 2.1;
      glowSp.alpha = 0;

      const tip = this.createAntiqueTooltip(entry.label);
      tip.position.set(0, -radius - 16);

      c.addChild(glowSp, tip);
      this.hitboxLayer.addChild(c);
      this.registerEditable(id, c, 1, 'hitbox', {
        onGameClick: meta.onClick,
        hoverTip: tip,
        hoverGlow: glowSp,
      });
    }

    // 4. Hai Đảo Phụ Mở Rộng Lãnh Thổ: Đảo Bốn Mùa (0.21, 0.31) & Đảo Thánh Điện (0.79, 0.29)
    this.buildTerritory('meadow', fogTex, lockTex);
    this.buildTerritory('sanctuary', fogTex, lockTex);

    this.layout();
  }

  private initLiveVideoElement() {
    const video = document.createElement('video');
    video.muted = true;
    video.loop = true;
    video.autoplay = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.crossOrigin = 'anonymous';
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');

    const sWebm = document.createElement('source');
    sWebm.src = ENV_ASSETS.islandLiveWebm;
    sWebm.type = 'video/webm';
    const sMp4 = document.createElement('source');
    sMp4.src = ENV_ASSETS.islandLiveMp4;
    sMp4.type = 'video/mp4';
    video.appendChild(sWebm);
    video.appendChild(sMp4);
    this.videoEl = video;

    const attachVideoTexture = () => {
      if (this.destroyed || this.videoSprite || !this.videoEl) return;
      const vSource = new VideoSource({
        resource: this.videoEl,
        autoPlay: true,
        loop: true,
        muted: true,
        playsinline: true,
        autoLoad: true,
      });
      this.videoSource = vSource;
      const vTex = new Texture({ source: vSource });
      const vSp = new Sprite(vTex);
      vSp.width = MAP_W;
      vSp.height = MAP_H;
      vSp.position.set(0, 0);
      this.videoSprite = vSp;
      this.mapLayer.addChild(vSp);
      if (this.posterSprite) this.posterSprite.visible = false;
      this.tryPlayVideo();
    };

    video.addEventListener('loadeddata', attachVideoTexture, { once: true });
    video.addEventListener('canplay', attachVideoTexture, { once: true });
    video.load();
    this.tryPlayVideo();
  }

  private buildTerritory(id: TerritoryId, fogTex: Texture | null, lockTex: Texture | null) {
    if (!fogTex || !lockTex) return;
    const key = `territory_${id}`;
    const entry = this.layoutMap[key];
    if (!entry) return;

    const root = new Container();
    const fog = new Sprite(fogTex);
    fog.anchor.set(0.5, 0.5);
    fog.scale.set(420 / Math.max(1, fogTex.width));
    fog.alpha = 0.88;

    const lock = new Sprite(lockTex);
    lock.anchor.set(0.5, 0.72);
    lock.scale.set(96 / Math.max(1, lockTex.width));

    const tip = this.createAntiqueTooltip(id === 'sanctuary' ? 'Mở Đảo Thánh Điện' : 'Mở Đảo Bốn Mùa');
    tip.position.set(0, -108);

    root.addChild(fog, lock, tip);
    this.territoryLayer.addChild(root);

    this.registerEditable(key, root, 1, 'territory', {
      onGameClick: () => this.cb.onTerritoryLock(id),
      hoverTip: tip,
    });

    this.territories[id] = {
      id, root, fog, lock,
      unlockK: this.unlockedState[id] ? 1 : 0,
    };
  }

  private layout() {
    const w = this.app.screen.width, h = this.app.screen.height;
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
    return clampToWalkable(rx, ry);
  }

  private spawnManualHarvest(a: Actor, amount: number) {
    const c = new Container();
    const txt = new Text({
      text: `+${amount} Tinh Hoa`,
      style: {
        fontFamily: 'Baloo 2, Nunito, sans-serif',
        fontSize: 14,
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

  private getPanLimits(scale: number): { maxX: number; maxY: number } {
    const w = this.app.screen.width, h = this.app.screen.height;
    return {
      maxX: Math.max(0, (MAP_W * scale - w) / 2),
      maxY: Math.max(0, (MAP_H * scale - h) / 2),
    };
  }

  // -------------------------------------------------------------- Input
  private onWheel(e: WheelEvent) {
    e.preventDefault();
    if (this.layoutEditMode && this.selectedLayoutId) {
      this.nudgeSelectedScale(e.deltaY > 0 ? -0.05 : 0.05);
      return;
    }
    this.userZoom = clamp(this.userZoom + (e.deltaY > 0 ? -0.1 : 0.1), 1.0, 1.85);
    if (this.followUid) this.followUid = null;
  }

  private onDownDragon(a: Actor, gx: number, gy: number) {
    if (this.layoutEditMode) return;
    this.panning = null;
    const p = this.objects.toLocal({ x: gx, y: gy });
    this.drag = { a, ox: a.x - p.x, oy: a.y - p.y, sx: gx, sy: gy, moved: false };
  }

  private onMove(gx: number, gy: number) {
    if (this.layoutDrag && this.layoutEditMode) {
      const node = this.editableNodes.get(this.layoutDrag.id);
      const entry = this.layoutMap[this.layoutDrag.id];
      if (node && entry) {
        const parent = node.target.parent ?? this.islandRoot;
        const lp = parent.toLocal({ x: gx, y: gy });
        entry.x = Math.round(clamp(lp.x + this.layoutDrag.ox, 0, MAP_W));
        entry.y = Math.round(clamp(lp.y + this.layoutDrag.oy, 0, MAP_H));
        entry.nx = Math.round((entry.x / MAP_W) * 1000) / 1000;
        entry.ny = Math.round((entry.y / MAP_H) * 1000) / 1000;
        if (node.kind === 'hitbox') entry.zIndex = entry.y;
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
        const w = this.app.screen.width, h = this.app.screen.height;
        const coverS = Math.max(w / MAP_W, h / MAP_H);
        const { maxX, maxY } = this.getPanLimits(coverS * this.camZoom);
        this.panX = clamp(this.panning.ox + dx, -maxX, maxX);
        this.panY = clamp(this.panning.oy + dy, -maxY, maxY);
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
      if (d.a.inst.stage === 'adult') {
        this.cb.onEssence(2);
        this.spawnManualHarvest(d.a, 2);
      }
      this.cb.onSelect(d.a.inst.uid);
    }
  }

  // -------------------------------------------------------------- ColorMatrixFilter Thời tiết
  private applyWeatherColorMatrix() {
    const nk = this.nightK;
    const sk = this.stormK;
    const gk = this.genesisK;
    this.weatherFilter.reset();
    if (nk < 0.005 && sk < 0.005 && gk < 0.005) return;

    // Tính hệ số R/G/B mượt cho Đêm Trăng (lạnh lam dịu), Mưa Bão (xám lam ẩm) & Ngân Hà (tím tinh vân)
    let rGain = 1 - nk * 0.34 - sk * 0.24 - gk * 0.14;
    let gGain = 1 - nk * 0.22 - sk * 0.20 - gk * 0.18;
    let bGain = 1 + nk * 0.06 - sk * 0.12 + gk * 0.16;

    // Giảm bão hòa nhẹ khi bão
    const sat = 1 - sk * 0.32 - nk * 0.14;
    const invS = 1 - sat;
    const lr = 0.299 * invS, lg = 0.587 * invS, lb = 0.114 * invS;

    // Nếu Cõi Ngân Hà + Bão Từ Vũ Trụ -> ánh ngọc lam nhẹ
    if (gk > 0.2 && this.cosmicWeather === 'solar_storm') {
      gGain += 0.08 * gk;
    }

    const m = this.weatherFilter.matrix;
    m[0] = (lr + sat) * rGain; m[1] = lg * rGain;         m[2] = lb * rGain;         m[3] = 0; m[4] = gk * 0.03;
    m[5] = lr * gGain;         m[6] = (lg + sat) * gGain; m[7] = lb * gGain;         m[8] = 0; m[9] = 0;
    m[10] = lr * bGain;        m[11] = lg * bGain;        m[12] = (lb + sat) * bGain; m[13] = 0; m[14] = nk * 0.05 + gk * 0.07;
    m[15] = 0;                 m[16] = 0;                 m[17] = 0;                 m[18] = 1; m[19] = 0;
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
    this.applyWeatherColorMatrix();

    // Camera siết chặt trong khung 1920x1080 (coverScale * zoom) — tuyệt đối không bao giờ hở viền đen 4 mép
    const coverS = Math.max(w / MAP_W, h / MAP_H);
    const followActor = this.followUid && !this.layoutEditMode ? this.actors.get(this.followUid) : null;
    this.camZoom = lerp(this.camZoom, followActor ? 1.35 : this.userZoom, 1 - Math.exp(-dt * 5));
    const s = coverS * this.camZoom;
    this.world.scale.set(s);

    const { maxX, maxY } = this.getPanLimits(s);
    this.panX = clamp(this.panX, -maxX, maxX);
    this.panY = clamp(this.panY, -maxY, maxY);

    const targetOffX = followActor ? clamp(-(followActor.x - MAP_W / 2) * s, -maxX, maxX) : this.panX;
    const targetOffY = followActor ? clamp(-(followActor.y - MAP_H / 2 - followActor.z * 0.3) * s, -maxY, maxY) : this.panY;
    this.camOffX = clamp(lerp(this.camOffX, targetOffX, 1 - Math.exp(-dt * 6)), -maxX, maxX);
    this.camOffY = clamp(lerp(this.camOffY, targetOffY, 1 - Math.exp(-dt * 6)), -maxY, maxY);
    this.world.x = w / 2 + this.camOffX;
    this.world.y = h / 2 + this.camOffY;

    // Hover glow siêu mềm trên 7 hitbox công trình
    for (const node of this.editableNodes.values()) {
      if (node.hoverGlow) {
        node.hoverK = lerp(node.hoverK, node.hovered ? 1 : 0, 1 - Math.exp(-dt * 10));
        node.hoverGlow.alpha = node.hoverK * (0.20 + Math.sin(this.t * 3.0) * 0.04);
      }
    }

    // 2 Đảo phụ khóa sương mù (fog_lock + territory_lock_marker)
    (['sanctuary', 'meadow'] as TerritoryId[]).forEach((id) => {
      const tv = this.territories[id];
      if (!tv) return;
      tv.unlockK = lerp(tv.unlockK, this.unlockedState[id] ? 1 : 0, 1 - Math.exp(-dt * 2.2));
      const uk = tv.unlockK;
      tv.fog.alpha = Math.max(0, (1 - uk) * 0.88);
      tv.lock.alpha = Math.max(0, 1 - uk * 1.4);
      tv.root.visible = this.layoutEditMode || (1 - uk) > 0.02;
      tv.root.eventMode = tv.root.visible ? 'static' : 'none';
    });

    this.drawEditorHighlight();

    // Đàn rồng đi lại trên 2 bãi cỏ nối qua cầu đá, né 7 công trình & tách khoảng cách
    const envTint = this.genesisK > 0.35
      ? lerpColor(0xffffff, 0xd8e4ff, this.genesisK)
      : this.nightK > 0.25
        ? lerpColor(0xffffff, 0xb8c8ee, this.nightK)
        : this.stormK > 0.25
          ? lerpColor(0xffffff, 0xcad4e0, this.stormK)
          : 0xffffff;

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
    if (!this.layoutEditMode) return;

    // Hiện mờ toàn bộ 7 hitbox + 2 đảo phụ + vùng đi lại khi bật Dev Layout Editor (L) để căn chỉnh chính xác từng pixel
    g.poly(WALKABLE_POLY.flat()).stroke({ width: 2, color: 0x4ade80, alpha: 0.55 });
    for (const [id, e] of Object.entries(this.layoutMap)) {
      const isSel = id === this.selectedLayoutId;
      const r = typeof e.nr === 'number' ? e.nr * MAP_W * e.scale : 70 * e.scale;
      g.circle(e.x, e.y, r).stroke({ width: isSel ? 3 : 1.5, color: isSel ? 0xffe48a : 0x7dd3fc, alpha: isSel ? 0.98 : 0.55 });
      g.circle(e.x, e.y, isSel ? 7 : 4).fill({ color: isSel ? 0xffd24a : 0x7dd3fc, alpha: 0.9 });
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
        if (A.held || B.held || Math.hypot(A.x - B.x, (A.y - B.y) * 1.5) > 220) continue;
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
