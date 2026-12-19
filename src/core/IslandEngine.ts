// Động cơ 3 Đảo PNG Siêu Nét + 4 Custom GLSL Shaders Cục Bộ & Khí Quyển 3 Tầng (PixiJS v8 — 60 FPS):
// - WindFoliageFilter: gió thổi tán cây & chùm rễ rủ (khóa cứng 100% kiến trúc đá/công trình)
// - WaterCascadeFilter: suối chảy có hướng + caustics (mode 0) & thác đổ bọt trắng cel-shaded (mode 1) + sương & cầu vồng chân thác
// - PortalVortexFilter: vòng xoáy cực hút vào tâm bên trong vòm Cổng Thế Giới (tăng tốc khi hover)
// - FlameHeatFilter: ngọn lửa bập bùng & sóng nhiệt cho Hỏa Đỉnh, Đài Lai Tạo & 2 Lư Hương Thánh Điện
// - Hạt thiên nhiên giả 3D (flutter flip scale.x = cos), Tia nắng xiên God-Rays, Bóng mây bám mặt đảo (multiply), Biển mây 3 tầng Parallax
// - Công cụ Debug Mask phím M + Layout Editor phím L + 3-Island Focus Switcher (550ms easeInOutCubic).
import {
  Application, Circle, ColorMatrixFilter, Container, Graphics, MeshPlane, Rectangle, Sprite, Text, Texture,
} from 'pixi.js';
import {
  SPECIES, TIER_INFO, isSinh,
  type DragonInstance, type Element, type Tier,
} from '../data/dragons';
import type { TerritoryId } from '../data/progression';
import defaultLayoutRaw from '../config/islandLayout.json';
import { drawDragon, type DragonState } from '../renderer/dragonArt';
import { ENV_ASSETS, VFX_ASSETS, getCachedTexture, loadTextureSafe } from '../renderer/assetLoader';
import {
  FlameHeatFilter, PortalVortexFilter, WaterCascadeFilter, WindFoliageFilter,
  type WindZoneDef,
} from '../renderer/islandLiveShaders';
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

// Định nghĩa vùng mặt nạ gió tán cây & chùm rễ rủ cho 3 đảo (giữ cứng 100% kiến trúc đá)
const WIND_ZONES: Record<IslandId, WindZoneDef[]> = {
  main: [
    { cx: 0.19, cy: 0.515, rx: 0.085, ry: 0.085, anchor: 'canopy', amp: 1.25 },
    { cx: 0.27, cy: 0.36, rx: 0.065, ry: 0.065, anchor: 'canopy', amp: 0.9 },
    { cx: 0.74, cy: 0.39, rx: 0.065, ry: 0.065, anchor: 'canopy', amp: 0.95 },
    { cx: 0.76, cy: 0.55, rx: 0.065, ry: 0.065, anchor: 'canopy', amp: 1.0 },
    { cx: 0.34, cy: 0.80, rx: 0.085, ry: 0.095, anchor: 'roots', amp: 1.2 },
    { cx: 0.62, cy: 0.80, rx: 0.085, ry: 0.095, anchor: 'roots', amp: 1.2 },
  ],
  meadow: [
    { cx: 0.22, cy: 0.37, rx: 0.10, ry: 0.09, anchor: 'canopy', amp: 1.25 },
    { cx: 0.63, cy: 0.22, rx: 0.12, ry: 0.10, anchor: 'canopy', amp: 1.2 },
    { cx: 0.75, cy: 0.44, rx: 0.08, ry: 0.08, anchor: 'canopy', amp: 1.0 },
    { cx: 0.44, cy: 0.81, rx: 0.12, ry: 0.09, anchor: 'roots', amp: 1.2 },
  ],
  sanctuary: [
    { cx: 0.23, cy: 0.44, rx: 0.08, ry: 0.08, anchor: 'canopy', amp: 1.0 },
    { cx: 0.77, cy: 0.44, rx: 0.08, ry: 0.08, anchor: 'canopy', amp: 1.0 },
    { cx: 0.50, cy: 0.82, rx: 0.14, ry: 0.09, anchor: 'roots', amp: 1.15 },
  ],
};

// Polygon mặt nạ Suối & Thác (tọa độ chuẩn hóa 0..1 của từng đảo)
const STREAM_POLYS: Record<IslandId, [number, number][]> = {
  main: [
    [0.50, 0.34], [0.545, 0.37], [0.535, 0.46], [0.525, 0.56],
    [0.475, 0.57], [0.475, 0.45], [0.485, 0.37],
  ],
  meadow: [
    [0.47, 0.47], [0.57, 0.49], [0.58, 0.59], [0.48, 0.61], [0.45, 0.54],
  ],
  sanctuary: [
    [0.45, 0.58], [0.55, 0.58], [0.56, 0.67], [0.44, 0.67],
  ],
};

const WATERFALL_POLYS: Record<IslandId, [number, number][]> = {
  main: [
    [0.468, 0.58], [0.528, 0.58], [0.532, 0.85], [0.452, 0.85],
  ],
  meadow: [
    [0.455, 0.61], [0.515, 0.61], [0.515, 0.82], [0.445, 0.82],
  ],
  sanctuary: [
    [0.47, 0.66], [0.53, 0.66], [0.525, 0.81], [0.475, 0.81],
  ],
};

const FLAME_ZONES: Record<IslandId, { nx: number; ny: number; w: number; h: number; inner: [number, number, number]; outer: [number, number, number]; label: string }[]> = {
  main: [
    { nx: 0.670, ny: 0.475, w: 54, h: 68, inner: [1.0, 0.96, 0.70], outer: [1.0, 0.42, 0.10], label: 'Lửa Hỏa Đỉnh' },
    { nx: 0.325, ny: 0.485, w: 62, h: 62, inner: [1.0, 0.96, 0.78], outer: [0.95, 0.72, 0.22], label: 'Lõi Đài Lai Tạo' },
  ],
  meadow: [],
  sanctuary: [
    { nx: 0.35, ny: 0.54, w: 46, h: 58, inner: [1.0, 0.94, 0.66], outer: [1.0, 0.52, 0.16], label: 'Lư Hương Trái' },
    { nx: 0.65, ny: 0.54, w: 46, h: 58, inner: [1.0, 0.94, 0.66], outer: [1.0, 0.52, 0.16], label: 'Lư Hương Phải' },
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
    out[k] = { ...v, x: Math.round(v.nx * ISLAND_W), y: Math.round(v.ny * ISLAND_H) };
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
          nx: ov.nx, ny: ov.ny,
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
    if (Math.random() < 0.55) return { x: rand(0.37, 0.465) * ISLAND_W, y: rand(0.45, 0.635) * ISLAND_H };
    return { x: rand(0.525, 0.61) * ISLAND_W, y: rand(0.39, 0.535) * ISLAND_H };
  }
  if (islandId === 'meadow') return { x: rand(0.32, 0.61) * ISLAND_W, y: rand(0.39, 0.65) * ISLAND_H };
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

/** Dải tia nắng xiên Volumetric God-Ray mềm (không viền cứng) */
function createGodRayTexture(w = 180, h = 520): Texture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  const gx = ctx.createLinearGradient(0, 0, w, 0);
  gx.addColorStop(0, 'rgba(255, 246, 205, 0)');
  gx.addColorStop(0.5, 'rgba(255, 246, 205, 1)');
  gx.addColorStop(1, 'rgba(255, 246, 205, 0)');
  ctx.fillStyle = gx;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-in';
  const gy = ctx.createLinearGradient(0, 0, 0, h);
  gy.addColorStop(0, 'rgba(255,255,255,0.95)');
  gy.addColorStop(0.65, 'rgba(255,255,255,0.35)');
  gy.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gy;
  ctx.fillRect(0, 0, w, h);
  return Texture.from(c);
}

/** Dải cầu vồng sương mềm ở chân thác island_main */
function createSoftRainbowTexture(w = 190, h = 90): Texture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  const cx = w * 0.5, cy = h * 0.95;
  const grad = ctx.createRadialGradient(cx, cy, h * 0.25, cx, cy, h * 0.92);
  grad.addColorStop(0.0, 'rgba(130, 210, 255, 0)');
  grad.addColorStop(0.28, 'rgba(130, 200, 255, 0.55)');
  grad.addColorStop(0.45, 'rgba(125, 245, 195, 0.55)');
  grad.addColorStop(0.62, 'rgba(255, 238, 130, 0.55)');
  grad.addColorStop(0.78, 'rgba(255, 165, 135, 0.45)');
  grad.addColorStop(1.0, 'rgba(255, 140, 140, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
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
        this.tx = dest.x; this.ty = dest.y; this.finalTarget = null;
      }
    } else {
      this.tx = dest.x; this.ty = dest.y; this.finalTarget = null;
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

// ------------------------------------------------------------------ VFX Particles (Sprite vẽ tay giả 3D)
interface SpriteParticle {
  s: Sprite;
  kind: 'petal' | 'leaf' | 'wisp' | 'sparkle';
  box: { x0: number; x1: number; y0: number; y1: number };
  age: number;
  max: number;
  vx: number;
  vy: number;
  spin: number;
  flutterSpeed: number;
  baseScale: number;
  phase: number;
}

interface HitboxNode {
  id: string;
  target: Container;
  hovered: boolean;
  hoverK: number;
  hoverGlow: Sprite;
  hoverTip: Container;
}

interface CloudStrip { s: Sprite; speed: number; baseYFrac: number; tier: 'far' | 'mid' | 'fore' }
interface GodRay { s: Sprite; baseXFrac: number; phase: number; minA: number; maxA: number }

type SlotPos = 'center' | 'left' | 'right';

interface IslandNode {
  id: IslandId;
  root: Container;
  artWrap: Container;
  baseSprite: Sprite;
  windFilter: WindFoliageFilter;
  streamSprite: Sprite;
  streamMask: Graphics;
  streamFilter: WaterCascadeFilter;
  waterfallSprite: Sprite;
  waterfallMask: Graphics;
  waterfallFilter: WaterCascadeFilter;
  waterfallMist: Sprite[];
  rainbowSprite: Sprite | null;
  portalFilter: PortalVortexFilter | null;
  flameFilters: FlameHeatFilter[];
  cloudShadowLayer: Container;
  cloudShadows: Sprite[];
  vfxLayer: Container;
  hitboxLayer: Container;
  dragonLayer: Container;
  editorG: Graphics;
  maskDebugG: Graphics;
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
  particles: SpriteParticle[];
  slot: SlotPos;
  curX: number; curY: number; curScale: number;
  fromX: number; fromY: number; fromScale: number;
  toX: number; toY: number; toScale: number;
  swapT: number;
  contentAlpha: number;
}

export class IslandEngine {
  private app!: Application;
  private host!: HTMLElement;
  private destroyed = false;
  private ready = false;

  // Biển mây 3 tầng Parallax + Bầu trời + Tia nắng God-Rays
  private skyLayer = new Container();
  private skySprite: Sprite | null = null;
  private skyWeatherFilter = new ColorMatrixFilter();
  private cloudFarLayer = new Container();
  private cloudMidLayer = new Container();
  private islandsStage = new Container();
  private cloudForeLayer = new Container();
  private godRayLayer = new Container();
  private clouds: CloudStrip[] = [];
  private godRays: GodRay[] = [];

  private islands: Record<IslandId, IslandNode | null> = { main: null, meadow: null, sanctuary: null };

  private rainG = new Graphics();
  private rain: { x: number; y: number; v: number }[] = [];

  private layoutMap: IslandLayoutMap = loadSavedLayout();
  private hitboxNodes = new Map<string, HitboxNode>();
  private layoutEditMode = false;
  private maskDebugMode = false;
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
    this.godRayLayer.eventMode = 'none';
    this.cloudForeLayer.eventMode = 'none';

    app.stage.addChild(
      this.skyLayer,
      this.cloudFarLayer,
      this.cloudMidLayer,
      this.islandsStage,
      this.cloudForeLayer,
      this.godRayLayer,
      this.rainG,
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

  // -------------------------------------------------------------- 3-Island Focus Switcher & Debug API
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
      nextNode.contentAlpha = 0;
      this.startFocusSwapTween();
    }
    this.syncDragons(this.pendingDragons);
  }

  setDragonIslandMap(map: Record<string, IslandId>) {
    this.dragonIslandMap = map;
    if (this.ready) this.syncDragons(this.pendingDragons);
  }

  setMaskDebugMode(on: boolean) {
    this.maskDebugMode = on;
    (['main', 'meadow', 'sanctuary'] as IslandId[]).forEach((id) => {
      const n = this.islands[id];
      if (n) n.maskDebugG.visible = on && n.slot === 'center';
    });
  }

  private getSlotTransform(slot: SlotPos): { x: number; y: number; scale: number } {
    const w = this.app.screen.width || 1280;
    const h = this.app.screen.height || 720;
    const centerScale = Math.min((h * 0.82) / ISLAND_H, (w * 0.88) / ISLAND_W);
    if (slot === 'center') return { x: w * 0.5, y: h * 0.48, scale: centerScale };
    return { x: slot === 'left' ? w * 0.15 : w * 0.85, y: h * 0.26, scale: centerScale * 0.30 };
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

    if (addedAny) this.relaxDragonPositions(24);
  }

  private pickSpreadSpawn(islandId: IslandId): { x: number; y: number } {
    let best = randomWalkablePoint(islandId);
    let bestMinD = -1;
    for (let tries = 0; tries < 24; tries++) {
      const cand = this.avoidObstacles(islandId, randomWalkablePoint(islandId).x, randomWalkablePoint(islandId).y);
      let minD = Infinity;
      for (const o of this.actors.values()) minD = Math.min(minD, Math.hypot(o.x - cand.x, o.y - cand.y));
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

  // -------------------------------------------------------------- Asset Loading & Scene Assembly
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

    // 1. Nền trời chung sky_cel_day.png
    if (skyTex) {
      this.skySprite = new Sprite(skyTex);
      this.skyLayer.addChild(this.skySprite);
    }

    // 2. Biển mây 3 tầng Parallax (Xa 8px/s · Trung 16px/s · Sương tiền cảnh đáy vách đá alpha 0.22)
    const sw = this.app.screen.width || 1280, sh = this.app.screen.height || 720;
    const cloudSpecs: { t: Texture | null; tier: 'far' | 'mid' | 'fore'; yFrac: number; w: number; speed: number; alpha: number }[] = [
      { t: cloudWide, tier: 'far', yFrac: 0.16, w: 420, speed: 8, alpha: 0.36 },
      { t: cloudFluffy, tier: 'far', yFrac: 0.34, w: 300, speed: 8, alpha: 0.32 },
      { t: cloudWide, tier: 'mid', yFrac: 0.68, w: 460, speed: 16, alpha: 0.40 },
      { t: cloudFluffy, tier: 'mid', yFrac: 0.78, w: 360, speed: 16, alpha: 0.36 },
      { t: fogTex, tier: 'fore', yFrac: 0.87, w: 520, speed: 22, alpha: 0.22 },
      { t: cloudWide, tier: 'fore', yFrac: 0.93, w: 480, speed: 24, alpha: 0.20 },
    ];
    cloudSpecs.forEach((spec, idx) => {
      if (!spec.t) return;
      const s = new Sprite(spec.t);
      s.anchor.set(0.5);
      s.scale.set(spec.w / Math.max(1, spec.t.width));
      s.alpha = spec.alpha;
      s.x = ((idx + 0.2) / cloudSpecs.length) * (sw + 360) - 180;
      s.y = sh * spec.yFrac;
      const parent = spec.tier === 'far' ? this.cloudFarLayer : spec.tier === 'mid' ? this.cloudMidLayer : this.cloudForeLayer;
      parent.addChild(s);
      this.clouds.push({ s, speed: spec.speed, baseYFrac: spec.yFrac, tier: spec.tier });
    });

    // 3. Tia nắng xiên (Volumetric God-Rays, blendMode 'add', alpha thở êm 0.06 -> 0.13)
    const rayTex = createGodRayTexture(180, 560);
    const rayDefs = [
      { xFrac: 0.16, scaleX: 1.15, rot: -0.34, phase: 0.0 },
      { xFrac: 0.30, scaleX: 0.85, rot: -0.31, phase: 1.7 },
      { xFrac: 0.45, scaleX: 1.05, rot: -0.28, phase: 3.1 },
      { xFrac: 0.60, scaleX: 0.75, rot: -0.26, phase: 4.5 },
    ];
    for (const rd of rayDefs) {
      const sp = new Sprite(rayTex);
      sp.anchor.set(0.5, 0);
      sp.blendMode = 'add';
      sp.rotation = rd.rot;
      sp.scale.set(rd.scaleX, 1.35);
      sp.position.set(sw * rd.xFrac, -40);
      sp.alpha = 0.08;
      this.godRayLayer.addChild(sp);
      this.godRays.push({ s: sp, baseXFrac: rd.xFrac, phase: rd.phase, minA: 0.06, maxA: 0.13 });
    }

    // 4. Dựng 3 Đảo PNG sắc nét gắn đủ 4 Custom GLSL Shaders & Hạt 3D Flutter
    const vfxTex = { petal: petalTex, leaf: leafTex, wisp: wispTex, sparkle: sparkleTex };
    if (mainTex) this.islands.main = this.buildIslandNode('main', mainTex, 'center', sealTex, fogTex, vfxTex, 0);
    if (meadowTex) this.islands.meadow = this.buildIslandNode('meadow', meadowTex, 'left', sealTex, fogTex, vfxTex, 2.1);
    if (sancTex) this.islands.sanctuary = this.buildIslandNode('sanctuary', sancTex, 'right', sealTex, fogTex, vfxTex, 4.2);
  }

  private drawPolyMask(poly: [number, number][], g: Graphics) {
    g.clear();
    const flat: number[] = [];
    for (const [nx, ny] of poly) flat.push(nx * ISLAND_W, ny * ISLAND_H);
    g.poly(flat).fill(0xffffff);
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

    // 1. Sprite đảo gốc + WindFoliageFilter (gió thổi tán cây & rễ, giữ cứng kiến trúc đá)
    const baseSprite = new Sprite(tex);
    baseSprite.width = ISLAND_W;
    baseSprite.height = ISLAND_H;
    const windFilter = new WindFoliageFilter(WIND_ZONES[id]);
    baseSprite.filters = [windFilter];

    // 2. WaterCascadeFilter — Suối & Ao (mode 0) + Thác Đổ Bọt Trắng (mode 1)
    const streamSprite = new Sprite(tex);
    streamSprite.width = ISLAND_W;
    streamSprite.height = ISLAND_H;
    const streamMask = new Graphics();
    this.drawPolyMask(STREAM_POLYS[id], streamMask);
    streamSprite.mask = streamMask;
    const streamFilter = new WaterCascadeFilter('stream', [0.05, 1.0]);
    streamSprite.filters = [streamFilter];

    const waterfallSprite = new Sprite(tex);
    waterfallSprite.width = ISLAND_W;
    waterfallSprite.height = ISLAND_H;
    const waterfallMask = new Graphics();
    this.drawPolyMask(WATERFALL_POLYS[id], waterfallMask);
    waterfallSprite.mask = waterfallMask;
    const waterfallFilter = new WaterCascadeFilter('waterfall', [0.0, 1.0]);
    waterfallSprite.filters = [waterfallFilter];

    // Sương mù cuộn mềm + cầu vồng thở dịu ở chân thác island_main
    const waterfallMist: Sprite[] = [];
    let rainbowSprite: Sprite | null = null;
    const mistLayer = new Container();
    if (fogTex) {
      const mistPos = id === 'main' ? { x: 0.49, y: 0.83 } : id === 'meadow' ? { x: 0.48, y: 0.80 } : { x: 0.50, y: 0.79 };
      for (let m = 0; m < 2; m++) {
        const ms = new Sprite(fogTex);
        ms.anchor.set(0.5);
        ms.scale.set((m === 0 ? 220 : 170) / Math.max(1, fogTex.width));
        ms.position.set(ISLAND_W * (mistPos.x + (m === 0 ? -0.012 : 0.014)), ISLAND_H * mistPos.y);
        ms.alpha = 0.28;
        mistLayer.addChild(ms);
        waterfallMist.push(ms);
      }
    }
    if (id === 'main') {
      rainbowSprite = new Sprite(createSoftRainbowTexture(210, 96));
      rainbowSprite.anchor.set(0.5);
      rainbowSprite.blendMode = 'add';
      rainbowSprite.position.set(ISLAND_W * 0.492, ISLAND_H * 0.805);
      rainbowSprite.alpha = 0.22;
      mistLayer.addChild(rainbowSprite);
    }

    // 3. Bóng mây trôi trên mặt cỏ (Island-Masked Cloud Shadows, multiply, alpha 0.08 — không tràn ra trời!)
    const cloudShadowLayer = new Container();
    const shadowMaskSprite = new Sprite(tex);
    shadowMaskSprite.width = ISLAND_W;
    shadowMaskSprite.height = ISLAND_H;
    cloudShadowLayer.mask = shadowMaskSprite;
    const shadowTex = createSoftRadialTexture('rgba(28, 48, 72, 1)', 256);
    const cloudShadows: Sprite[] = [];
    for (let i = 0; i < 2; i++) {
      const sh = new Sprite(shadowTex);
      sh.anchor.set(0.5);
      sh.blendMode = 'multiply';
      sh.scale.set(2.8, 1.35);
      sh.alpha = 0.08;
      sh.position.set(i * 680 + 200, ISLAND_H * (0.42 + i * 0.14));
      cloudShadowLayer.addChild(sh);
      cloudShadows.push(sh);
    }

    // 4. Lớp VFX cục bộ (PortalVortexFilter + FlameHeatFilter + Hạt vẽ tay 3D Flutter)
    const vfxLayer = new Container();
    let portalFilter: PortalVortexFilter | null = null;
    if (id === 'main') {
      portalFilter = new PortalVortexFilter();
      const portalPlane = new Graphics();
      portalPlane.ellipse(0, 0, 32, 44).fill(0xffffff);
      portalPlane.position.set(ISLAND_W * 0.575, ISLAND_H * 0.235);
      portalPlane.blendMode = 'add';
      portalPlane.filters = [portalFilter];
      vfxLayer.addChild(portalPlane);
    }

    const flameFilters: FlameHeatFilter[] = [];
    for (const fz of FLAME_ZONES[id]) {
      const ff = new FlameHeatFilter(fz.inner, fz.outer);
      const fp = new Graphics();
      fp.rect(-fz.w / 2, -fz.h / 2, fz.w, fz.h).fill(0xffffff);
      fp.position.set(ISLAND_W * fz.nx, ISLAND_H * fz.ny);
      fp.blendMode = 'add';
      fp.filters = [ff];
      vfxLayer.addChild(fp);
      flameFilters.push(ff);
    }

    const particles: SpriteParticle[] = [];
    this.populateIslandParticles(id, vfxLayer, particles, vfxTex);

    const hitboxLayer = new Container();
    const dragonLayer = new Container();
    dragonLayer.sortableChildren = true;
    const editorG = new Graphics();
    editorG.visible = false;
    const maskDebugG = new Graphics();
    maskDebugG.visible = false;
    this.drawMaskDebugOverlay(id, maskDebugG);
    const labelLayer = new Container();

    artWrap.addChild(
      baseSprite,
      streamSprite, streamMask,
      waterfallSprite, waterfallMask,
      mistLayer,
      cloudShadowLayer, shadowMaskSprite,
      vfxLayer,
    );

    // Ấn khóa cổ ngữ hòa nhập cho đảo chưa mở khóa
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
    sealTip.scale.set(2.4);

    sealWrap.addChild(sealCloudA, sealCloudB, sealSprite, sealTip);
    sealWrap.visible = id !== 'main' && !this.unlockedState[id];

    root.addChild(artWrap, hitboxLayer, dragonLayer, editorG, maskDebugG, labelLayer, sealWrap);
    this.islandsStage.addChild(root);

    if (id === 'main') this.populateMainHitboxes(hitboxLayer);

    const tf = this.getSlotTransform(initialSlot);
    const node: IslandNode = {
      id, root, artWrap, baseSprite, windFilter,
      streamSprite, streamMask, streamFilter,
      waterfallSprite, waterfallMask, waterfallFilter,
      waterfallMist, rainbowSprite, portalFilter, flameFilters,
      cloudShadowLayer, cloudShadows,
      vfxLayer, hitboxLayer, dragonLayer, editorG, maskDebugG, labelLayer,
      sealWrap, sealCloudA, sealCloudB, sealSprite, sealTip, sealFilter,
      sealHovered: false, sealHoverK: 0,
      unlockK: id === 'main' || this.unlockedState[id] ? 1 : 0,
      bobPhase, particles,
      slot: initialSlot,
      curX: tf.x, curY: tf.y, curScale: tf.scale,
      fromX: tf.x, fromY: tf.y, fromScale: tf.scale,
      toX: tf.x, toY: tf.y, toScale: tf.scale,
      swapT: 1,
      contentAlpha: initialSlot === 'center' ? 1 : 0,
    };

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
      if (id !== 'main' && !this.unlockedState[id]) this.cb.onTerritoryLock(id);
      else this.cb.onFocusIsland(id);
    });

    return node;
  }

  /** Vẽ lớp phủ kiểm tra vùng mặt nạ Shader (Phím M — Debug Mask Overlay) */
  private drawMaskDebugOverlay(id: IslandId, g: Graphics) {
    g.clear();
    // 1. Vùng Suối (Cyan)
    const sFlat = STREAM_POLYS[id].flatMap(([nx, ny]) => [nx * ISLAND_W, ny * ISLAND_H]);
    g.poly(sFlat).fill({ color: 0x06b6d4, alpha: 0.28 }).stroke({ width: 2, color: 0x22d3ee, alpha: 0.9 });
    // 2. Vùng Thác Đổ (Blue)
    const wFlat = WATERFALL_POLYS[id].flatMap(([nx, ny]) => [nx * ISLAND_W, ny * ISLAND_H]);
    g.poly(wFlat).fill({ color: 0x2563eb, alpha: 0.30 }).stroke({ width: 2, color: 0x60a5fa, alpha: 0.95 });
    // 3. Vùng Gió Tán Cây & Rễ (Emerald / Lime)
    for (const wz of WIND_ZONES[id]) {
      const col = wz.anchor === 'roots' ? 0x84cc16 : 0x10b981;
      g.ellipse(wz.cx * ISLAND_W, wz.cy * ISLAND_H, wz.rx * ISLAND_W, wz.ry * ISLAND_H)
        .fill({ color: col, alpha: 0.22 })
        .stroke({ width: 2, color: col, alpha: 0.9 });
    }
    // 4. Vùng Cổng Xoáy (Purple)
    if (id === 'main') {
      g.ellipse(ISLAND_W * 0.575, ISLAND_H * 0.235, 34, 46)
        .fill({ color: 0xa855f7, alpha: 0.35 })
        .stroke({ width: 2.5, color: 0xe879f9, alpha: 0.98 });
    }
    // 5. Vùng Lửa & Sóng Nhiệt (Orange)
    for (const fz of FLAME_ZONES[id]) {
      g.ellipse(ISLAND_W * fz.nx, ISLAND_H * fz.ny, fz.w * 0.55, fz.h * 0.55)
        .fill({ color: 0xf97316, alpha: 0.34 })
        .stroke({ width: 2.2, color: 0xfdba74, alpha: 0.98 });
    }
  }

  private populateIslandParticles(
    id: IslandId,
    layer: Container,
    particles: SpriteParticle[],
    tex: { petal: Texture | null; leaf: Texture | null; wisp: Texture | null; sparkle: Texture | null },
  ) {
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
          age: rand(0, 4.0), max: kind === 'wisp' ? rand(1.6, 2.5) : rand(3.2, 5.0),
          vx: rand(vxRange[0], vxRange[1]),
          vy: rand(vyRange[0], vyRange[1]),
          spin: rand(-1.8, 1.8),
          flutterSpeed: rand(2.4, 4.6),
          baseScale,
          phase: rand(0, Math.PI * 2),
        };
        sp.position.set(rand(box.x0, box.x1) * ISLAND_W, rand(box.y0, box.y1) * ISLAND_H);
        layer.addChild(sp);
        particles.push(p);
      }
    };

    if (id === 'main') {
      // 16 cánh hoa anh đào lật 3D rơi từ đúng tán đào (x: 0.14–0.24, y: 0.47–0.56)
      addParticles(tex.petal, 'petal', 16, { x0: 0.14, x1: 0.24, y0: 0.47, y1: 0.56 }, [10, 16], [14, 28], [16, 28]);
      // 6 tàn lửa bay uốn lượn lên từ Hỏa Đỉnh
      addParticles(tex.wisp, 'wisp', 6, { x0: 0.658, x1: 0.682, y0: 0.465, y1: 0.49 }, [11, 18], [-6, 6], [-32, -18]);
      // Tia sao lóe nhẹ quanh Cổng Thế Giới
      addParticles(tex.sparkle, 'sparkle', 6, { x0: 0.54, x1: 0.61, y0: 0.19, y1: 0.28 }, [9, 15], [-4, 4], [-10, 4]);
    } else if (id === 'meadow') {
      addParticles(tex.petal, 'petal', 16, { x0: 0.15, x1: 0.28, y0: 0.31, y1: 0.44 }, [10, 16], [12, 24], [14, 26]);
      addParticles(tex.leaf, 'leaf', 14, { x0: 0.53, x1: 0.73, y0: 0.14, y1: 0.31 }, [12, 19], [-20, -8], [16, 28]);
      addParticles(tex.sparkle, 'sparkle', 7, { x0: 0.71, x1: 0.81, y0: 0.38, y1: 0.52 }, [10, 16], [-5, 5], [-12, -4]);
    } else {
      const pillars = [
        { x0: 0.28, x1: 0.34, y0: 0.28, y1: 0.42 },
        { x0: 0.40, x1: 0.46, y0: 0.20, y1: 0.34 },
        { x0: 0.54, x1: 0.60, y0: 0.20, y1: 0.34 },
        { x0: 0.66, x1: 0.72, y0: 0.28, y1: 0.42 },
        { x0: 0.47, x1: 0.53, y0: 0.16, y1: 0.28 },
      ];
      pillars.forEach((b) => addParticles(tex.sparkle, 'sparkle', 2, b, [10, 16], [-4, 4], [-14, -6]));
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
    for (const c of this.clouds) c.s.y = h * c.baseYFrac;
    for (const gr of this.godRays) gr.s.x = w * gr.baseXFrac;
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

  // -------------------------------------------------------------- ColorMatrixFilter Thời tiết & Ấn Khóa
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

    // Parallax bầu trời & biển mây 3 tầng
    this.par.x = lerp(this.par.x, this.par.tx, 1 - Math.exp(-dt * 3));
    this.par.y = lerp(this.par.y, this.par.ty, 1 - Math.exp(-dt * 3));
    if (this.skySprite) {
      const sc = this.skySprite.scale.x;
      this.skySprite.position.set(
        (w - this.skySprite.texture.width * sc) / 2 - this.par.x * 14 - this.camOffX * 0.05,
        (h - this.skySprite.texture.height * sc) / 2 - this.par.y * 8 - this.camOffY * 0.05,
      );
    }
    this.cloudFarLayer.x = -this.par.x * 12;
    this.cloudMidLayer.x = -this.par.x * 24;
    this.cloudForeLayer.x = -this.par.x * 42;
    const cloudTint = lerpColor(lerpColor(0xffffff, 0x99a8d8, this.nightK), 0x828c9c, this.stormK);
    for (const c of this.clouds) {
      c.s.x += c.speed * (1 + this.stormK * 0.55) * dt;
      c.s.tint = this.genesisK > 0.3 ? lerpColor(cloudTint, 0x6b569c, this.genesisK) : cloudTint;
      if (c.s.x > w + 320) c.s.x = -320;
    }

    // Tia nắng xiên Volumetric God-Rays (tự tắt mượt khi chuyển sang Đêm Trăng / Mưa Bão / Ngân Hà)
    const sunnyFactor = clamp(1 - this.nightK - this.stormK - this.genesisK, 0, 1);
    this.godRayLayer.visible = sunnyFactor > 0.02;
    if (this.godRayLayer.visible) {
      for (const gr of this.godRays) {
        const breath = gr.minA + (0.5 + 0.5 * Math.sin(this.t * 0.75 + gr.phase)) * (gr.maxA - gr.minA);
        gr.s.alpha = breath * sunnyFactor;
      }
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

    // Màu phản chiếu mặt nước đồng bộ theo thời tiết
    const waterR = lerp(lerp(1.0, 0.74, this.nightK), 0.78, this.stormK);
    const waterG = lerp(lerp(0.97, 0.86, this.nightK), 0.88, this.stormK);
    const waterB = lerp(lerp(0.90, 1.0, this.nightK), 0.96, this.stormK);
    const windStr = 0.0032 * (1 + this.stormK * 0.75);

    const gateHoverK = this.hitboxNodes.get('world_gate')?.hoverK ?? 0;

    // Cập nhật 3 Đảo (Focus Swap, bồng bềnh đa tần số + nghiêng vi mô, 4 Custom GLSL Shaders, bóng mây, hạt 3D flutter)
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
      if (isCenter) {
        const bobY = Math.sin(this.t * 0.8) * 4.5 + Math.sin(this.t * 1.5) * 1.2;
        n.root.position.set(n.curX + this.camOffX, n.curY + this.camOffY + bobY);
        n.root.rotation = Math.sin(this.t * 0.55) * 0.0035;
        n.root.scale.set(n.curScale * this.camZoom);
        n.contentAlpha = Math.min(1, n.contentAlpha + dt / 0.25);
      } else {
        const bobY = Math.sin(this.t * 0.9 + n.bobPhase) * 6.0;
        n.root.position.set(n.curX - this.par.x * 8, n.curY + bobY - this.par.y * 5);
        n.root.rotation = Math.sin(this.t * 0.5 + n.bobPhase) * 0.0025;
        n.root.scale.set(n.curScale);
        n.contentAlpha = Math.max(0, n.contentAlpha - dt / 0.2);
      }

      n.dragonLayer.visible = isCenter && n.contentAlpha > 0.01;
      n.dragonLayer.alpha = n.contentAlpha;
      n.hitboxLayer.visible = isCenter && id === 'main';
      n.hitboxLayer.alpha = n.contentAlpha;
      n.maskDebugG.visible = this.maskDebugMode && isCenter;

      // 4 Custom GLSL Shaders update
      n.windFilter.time = this.t;
      n.windFilter.strength = windStr;
      n.streamFilter.time = this.t;
      n.streamFilter.setReflectTint(waterR, waterG, waterB);
      n.waterfallFilter.time = this.t;
      n.waterfallFilter.setReflectTint(waterR, waterG, waterB);

      if (n.portalFilter) {
        n.portalFilter.time = this.t;
        n.portalFilter.hover = gateHoverK;
        n.portalFilter.intensity = 0.88 + this.genesisK * 0.14 + gateHoverK * 0.15;
      }
      for (const ff of n.flameFilters) ff.time = this.t;

      // Sương cuộn & cầu vồng chân thác
      n.waterfallMist.forEach((ms, i) => {
        ms.alpha = 0.20 + 0.10 * Math.sin(this.t * 1.4 + i * 2.2);
        ms.y = ISLAND_H * (id === 'main' ? 0.83 : id === 'meadow' ? 0.80 : 0.79) + Math.sin(this.t * 1.1 + i) * 4;
      });
      if (n.rainbowSprite) {
        n.rainbowSprite.alpha = (0.16 + 0.10 * (0.5 + 0.5 * Math.sin(this.t * 1.2))) * sunnyFactor;
      }

      // Bóng mây trôi chéo chậm trên mặt cỏ (alpha 0.08, bám đúng alpha đảo)
      n.cloudShadowLayer.visible = isCenter && sunnyFactor > 0.05;
      if (n.cloudShadowLayer.visible) {
        for (const sh of n.cloudShadows) {
          sh.x += 22 * dt;
          sh.y += 4 * dt;
          sh.alpha = 0.08 * sunnyFactor;
          if (sh.x > ISLAND_W + 320) { sh.x = -320; sh.y = ISLAND_H * rand(0.36, 0.56); }
        }
      }

      // Ấn khóa cổ ngữ trên đảo chưa mở khóa
      const isLocked = id !== 'main' && !this.unlockedState[id];
      n.unlockK = lerp(n.unlockK, isLocked ? 0 : 1, 1 - Math.exp(-dt * 2.5));
      const lockedK = 1 - n.unlockK;
      if (lockedK > 0.01) {
        this.applySealedFilter(n.sealFilter, lockedK);
        n.baseSprite.filters = [n.windFilter, n.sealFilter];
        n.sealWrap.visible = true;
        n.sealWrap.alpha = lockedK;
        n.sealHoverK = lerp(n.sealHoverK, n.sealHovered ? 1 : 0, 1 - Math.exp(-dt * 10));
        const breath = 1 + Math.sin(this.t * 2.2) * 0.025 + n.sealHoverK * 0.06;
        const baseSealS = 310 / Math.max(1, n.sealSprite.texture.width);
        n.sealSprite.scale.set(baseSealS * breath);
        n.sealSprite.rotation = Math.sin(this.t * 0.7) * 0.06;
        n.sealSprite.tint = lerpColor(0xe6f2ff, 0xfff3b8, n.sealHoverK);
        n.sealCloudA.x = ISLAND_W * 0.48 + Math.sin(this.t * 0.45) * 42;
        n.sealCloudB.x = ISLAND_W * 0.52 - Math.sin(this.t * 0.38) * 46;
      } else {
        if (!n.baseSprite.filters || n.baseSprite.filters.length !== 1) n.baseSprite.filters = [n.windFilter];
        n.sealWrap.visible = false;
      }

      n.baseSprite.tint = envTint;
      n.streamSprite.tint = envTint;
      n.waterfallSprite.tint = envTint;

      // Hạt thiên nhiên vẽ tay với vật lý lật mặt giả 3D (scale.x = baseScale * cos)
      for (const p of n.particles) {
        p.age += dt;
        if (p.age >= p.max || p.s.y > ISLAND_H * 0.88 || p.s.x < ISLAND_W * 0.05 || p.s.x > ISLAND_W * 0.95) {
          p.age = 0;
          p.s.position.set(rand(p.box.x0, p.box.x1) * ISLAND_W, rand(p.box.y0, p.box.y1) * ISLAND_H);
        }
        const u = p.age / p.max;
        if (p.kind === 'petal' || p.kind === 'leaf') {
          p.s.x += (p.vx * (1 + this.stormK * 0.6) + Math.sin(this.t * 2.2 + p.phase) * 14) * dt;
          p.s.y += p.vy * dt;
          p.s.rotation += p.spin * dt;
          // Lật mặt giả 3D mượt
          const flip = Math.cos(this.t * p.flutterSpeed + p.phase);
          p.s.scale.set(p.baseScale * (Math.abs(flip) < 0.14 ? 0.14 * Math.sign(flip || 1) : flip), p.baseScale);
          p.s.alpha = clamp(u / 0.12, 0, 1) * clamp((1 - u) / 0.25, 0, 1) * 0.90;
        } else if (p.kind === 'wisp') {
          p.s.x += Math.sin(this.t * 3.4 + p.phase) * 10 * dt;
          p.s.y += p.vy * dt;
          p.s.scale.set(p.baseScale * (1 - u * 0.55));
          p.s.alpha = Math.sin(u * Math.PI) * 0.88;
        } else {
          p.s.x += p.vx * dt;
          p.s.y += p.vy * dt;
          const twinkle = 0.55 + 0.45 * Math.sin(this.t * 4.8 + p.phase);
          p.s.scale.set(p.baseScale * twinkle);
          p.s.alpha = Math.sin(u * Math.PI) * 0.85 * twinkle;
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
