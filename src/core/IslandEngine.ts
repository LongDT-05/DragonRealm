// Động cơ Đảo Mây 2.5D (PixiJS v8 — GDD v5.3 QA Polish):
// - Bố cục sạch đọc từ src/config/islandLayout.json + Dev Layout Editor (phím L) tự lưu localStorage & Copy JSON
// - Bóng tiếp xúc (Contact Shadow), 5 hệ Particle nguyên tố riêng từng Kỳ Quan, phản hồi bấm Juicy (180ms), bụi nắng & cánh hoa
// - Vùng đi lại lõi thảm cỏ trung tâm + né vật cản động + siết chặt panBounds.
import { Application, Container, Graphics, MeshPlane, Rectangle, Sprite, Text, type Texture } from 'pixi.js';
import {
  ELEMENT_INFO, SPECIES, TIER_INFO, isSinh,
  type DragonInstance, type Element, type Tier,
} from '../data/dragons';
import type { TerritoryId } from '../data/progression';
import defaultLayoutRaw from '../config/islandLayout.json';
import { drawDragon, type DragonState } from '../renderer/dragonArt';
import { ENV_ASSETS, getCachedTexture, loadTextureSafe } from '../renderer/assetLoader';
import { PortalVortexFilter, WaterFlowFilter } from '../renderer/envShaders';
import type { CosmicWeather, Weather } from '../store/gameStore';

export const LAYOUT_STORAGE_KEY = 'dragon_realm_island_layout_v1';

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

/** Lõi thảm cỏ xanh trung tâm (70% diện tích thoáng cho rồng, tuyệt đối không trèo lên Bệ Rồng / cầu đá / bậc thang) */
const WALKABLE_POLY: [number, number][] = [
  [-150, -86],
  [145, -86],
  [208, -14],
  [175, 68],
  [26, 82],
  [-138, 74],
  [-180, 12],
];

const STATIC_OBSTACLES: { x: number; y: number; r: number }[] = [
  { x: 42, y: 46, r: 44 },    // cầu đá giữa suối
  { x: 315, y: -68, r: 72 },  // bậc thang vườn phải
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
  let bestX = 0, bestY = 0, bestD2 = Infinity;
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

function juicySpringScale(t: number): number {
  // 1.0 -> 1.08 -> 0.96 -> 1.0 trong 180ms (t từ 0 -> 1)
  if (t <= 0 || t >= 1) return 1;
  if (t < 0.38) return lerp(1.0, 1.08, t / 0.38);
  if (t < 0.72) return lerp(1.08, 0.96, (t - 0.38) / 0.34);
  return lerp(0.96, 1.0, (t - 0.72) / 0.28);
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
  emoteC = new Container();
  emoteBg = new Graphics();
  emoteTxt: Text;
  emoteT = 0;
  emoteMax = 2.2;
  nextEmote = rand(3.5, 9);
  hovered = false;
  hoverK = 0;
  essenceAcc = 0;
  ring = new Graphics();
  sparkG = new Graphics();
  sparkT = 0;
  bounceT = 0;
  x = 0; y = 0; z = 0;
  vx = 0; vy = 0;
  tx = 0; ty = 0;
  state: DragonState = 'idle';
  held = false;
  timer = rand(0.5, 3);
  facing = -1;
  tilt = 0;
  phase = rand(0, 10);
  t = rand(0, 100);
  pending: 'eat' | 'sleep' | null = null;
  flyStage: 'up' | 'cruise' | 'down' = 'up';
  sleepT = 0;
  linked = 0;
  speciesScale: number;

  constructor(public inst: DragonInstance) {
    const sp = SPECIES[inst.speciesId];
    this.speciesScale = TIER_SCALE[sp.tier];
    this.glow.blendMode = 'add';
    this.body.addChild(this.art, this.glow);
    this.zzz = new Text({
      text: 'z Z',
      style: { fontFamily: 'Baloo 2, Nunito, sans-serif', fontSize: 16, fontWeight: '800', fill: 0xffffff, stroke: { color: 0x3a5a8a, width: 4 } },
    });
    this.zzz.anchor.set(0.5);
    this.zzz.visible = false;

    // Tooltip cổ phong giấy da viền vàng (không hộp đen mờ)
    this.hoverTxt = new Text({
      text: '',
      style: { fontFamily: 'Baloo 2, Nunito, sans-serif', fontSize: 12, fontWeight: '800', fill: 0x3b2410 },
    });
    this.hoverTxt.anchor.set(0.5);
    this.hoverTag.addChild(this.hoverBg, this.hoverTxt);
    this.hoverTag.visible = false;
    this.hoverTag.eventMode = 'none';

    this.emoteTxt = new Text({
      text: '',
      style: { fontFamily: 'Baloo 2, Nunito, sans-serif', fontSize: 14, fontWeight: '800', fill: 0x4a2a14 },
    });
    this.emoteTxt.anchor.set(0.5);
    this.emoteC.addChild(this.emoteBg, this.emoteTxt);
    this.emoteC.visible = false;
    this.emoteC.eventMode = 'none';

    this.c.addChild(this.ring, this.shadow, this.body, this.sparkG, this.zzz, this.emoteC, this.hoverTag);
    this.c.eventMode = 'static';
    this.c.cursor = 'pointer';
    this.c.hitArea = new Rectangle(-36, -74, 76, 84);
    this.body.scale.set(this.speciesScale);
    const p = clampToWalkable(rand(-135, 135), rand(-55, 55));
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
      ['walk', 34], ['run', sunny ? 15 : 7], ['fly', storm ? 3 : sunny ? 16 : 9],
      ['eat', 10], ['sleep', night ? 32 : storm ? 16 : 8], ['idle', 14],
    ];
    let total = 0; for (const o of opts) total += o[1];
    let r = Math.random() * total;
    let choice = 'idle';
    for (const [k, w] of opts) { r -= w; if (r <= 0) { choice = k; break; } }
    const rx = rand(-145, 165), ry = rand(-68, 65);
    switch (choice) {
      case 'walk': this.go(rx, ry, 'walk'); break;
      case 'run': this.go(rx, ry, 'run'); break;
      case 'fly': this.go(rx, ry, 'fly'); break;
      case 'eat': this.go(rx * 0.7, ry * 0.7, 'walk', 'eat'); break;
      case 'sleep': this.go(rx * 0.75, ry * 0.75, 'walk', 'sleep'); break;
      default: this.state = 'idle'; this.timer = rand(1.5, 4);
    }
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
          const sp = (this.state === 'run' ? 104 : 38) * (0.8 + (this.sp.attack.speed / 60) * 0.25);
          this.phase += dt * (this.state === 'run' ? 14 : 8);
          if (this.moveToward(dt, sp)) this.arrive();
          break;
        }
        case 'fly': {
          if (this.flyStage === 'up') {
            zTarget = 72;
            if (this.z > 66) this.flyStage = 'cruise';
          } else if (this.flyStage === 'cruise') {
            zTarget = 72 + Math.sin(this.t * 2) * 6.5;
            if (this.moveToward(dt, 114)) this.flyStage = 'down';
          } else {
            zTarget = 0;
            if (this.z < 1.5) { this.state = 'idle'; this.timer = rand(1, 3); }
          }
          break;
        }
        case 'eat':
          this.timer -= dt;
          if (this.timer <= 0) { this.state = 'idle'; this.timer = rand(1, 3); }
          break;
        case 'sleep':
          this.sleepT += dt;
          this.timer -= dt;
          if (this.timer <= 0) { this.state = 'idle'; this.timer = rand(1, 3); this.sleepT = 0; }
          break;
      }
    }
    this.z = lerp(this.z, zTarget, 1 - Math.exp(-dt * (this.held ? 14 : 5)));
    if (this.z < 0.2 && zTarget === 0) this.z = 0;
  }

  arrive() {
    if (this.pending === 'eat') { this.state = 'eat'; this.timer = rand(4, 6.5); }
    else if (this.pending === 'sleep') { this.state = 'sleep'; this.timer = rand(12, 20); this.sleepT = 0; }
    else { this.state = 'idle'; this.timer = rand(1, 3.5); }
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
    const eating = vis === 'eat';
    const breath = Math.sin(t * (profile === 'biped' ? 2.9 : 2.2));
    const ampScale = Math.min(w, h) * 0.014;
    const wingFreq = profile === 'glide' ? (flying ? 6.4 : 2.1) : profile === 'biped' ? (flying ? 10.5 : 3.2) : (flying ? 8.2 : 1.9);
    const tailFreq = profile === 'biped' ? (moving ? 11.5 : 4.2) : profile === 'glide' ? (flying ? 4.4 : 2.4) : 2.5;

    for (let i = 0; i < data.length; i += 2) {
      const bx = base[i], by = base[i + 1];
      const u = bx / w, v = by / h;
      let dx = 0, dy = 0;

      const cx = u - 0.44, cy = v - 0.55;
      const chestMask = Math.max(0, 1 - (cx * cx * 5 + cy * cy * 5));
      dx += cx * breath * ampScale * 2.2 * chestMask;
      dy += cy * breath * ampScale * 2.6 * chestMask;

      if (profile === 'glide' && !sleeping) {
        dy += Math.sin(t * (flying ? 3.2 : 2.3) - u * 4.4) * (flying ? 2.1 : 1.15) * ampScale * (0.35 + 0.65 * Math.sin(u * Math.PI));
      }
      if (v < 0.58) {
        const wingMask = (0.58 - v) / 0.58;
        const flapAmp = profile === 'glide' ? (flying ? 4.0 : 1.05) : profile === 'quadruped' ? (flying ? 2.8 : vis === 'idle' ? 0.85 : 0.42) : (flying ? 3.1 : 0.55);
        dy += Math.sin(t * wingFreq - u * 3.0) * flapAmp * ampScale * wingMask;
      }
      if (u > 0.56) {
        const tailMask = (u - 0.56) / 0.44;
        const tailPhase = profile === 'biped' && moving ? this.phase * 1.15 : t * tailFreq;
        const tailAmp = profile === 'biped' ? (moving ? 3.4 : 1.8) : profile === 'glide' ? 2.5 : 1.4;
        dy += Math.sin(tailPhase - u * 5.2) * tailAmp * ampScale * tailMask * tailMask;
      }
      if (u < 0.36) {
        const headMask = (0.36 - u) / 0.36;
        if (eating) dy += (2.8 + Math.abs(Math.sin(t * 6)) * 2.2) * ampScale * headMask;
        else if (sleeping) dy += 2.6 * ampScale * headMask;
        else if (profile === 'quadruped' && moving) dy += Math.sin(this.phase) * 1.35 * ampScale * headMask;
        else dy += Math.sin(t * 2.2 + 0.8) * 0.9 * ampScale * headMask;
      }
      if (sleeping) dy += (1 - v) * 2.2 * ampScale;

      data[i] = bx + dx;
      data[i + 1] = by + dy;
    }
    posBuf.update();
  }

  triggerFeed() { this.state = 'eat'; this.timer = 4.2; this.sparkT = 1.4; }
  triggerBounce() { this.bounceT = 1.0; this.sparkT = 1.3; }

  render(dt: number, selected: boolean, envTint: number, isAstral: boolean) {
    this.syncSprite();
    const vis: DragonState = this.held ? 'fly' : this.state;
    const profile = this.gaitProfile;
    const stageMult = this.inst.stage === 'baby' ? 0.78 : 1;
    const sc = this.speciesScale * stageMult;
    const usingMesh = !!(this.mesh && this.mesh.visible);

    const targetTilt = vis === 'fly'
      ? clamp(this.vx / 260, -0.18, 0.18) + Math.sin(this.t * (profile === 'glide' ? 2.6 : 4.5)) * 0.035
      : vis === 'run' || vis === 'walk'
        ? profile === 'quadruped'
          ? clamp(this.vx / 520, -0.055, 0.055) + Math.sin(this.phase) * 0.015
          : profile === 'biped'
            ? clamp(this.vx / 310, -0.13, 0.13) + Math.sin(this.phase) * 0.042
            : clamp(this.vx / 360, -0.1, 0.1) + Math.sin(this.t * 2.4) * 0.028
        : 0;
    this.tilt = lerp(this.tilt, targetTilt, 0.14);

    let bounceY = 0;
    let bounceSquash = 0;
    if (this.bounceT > 0) {
      this.bounceT = Math.max(0, this.bounceT - 0.028);
      bounceY = Math.sin(this.bounceT * Math.PI) * 24;
      bounceSquash = this.bounceT < 0.25 ? Math.sin((this.bounceT / 0.25) * Math.PI) * 0.08 : 0;
    }

    if (usingMesh && this.mesh) {
      this.deformMesh(vis);
      this.glow.clear();
      const moving = vis === 'walk' || vis === 'run';
      let bob = 0;
      let gaitSquash = 0;
      if (profile === 'glide') {
        bob = vis === 'fly' ? Math.sin(this.t * 2.8) * 8.5 : moving ? 2.5 + Math.sin(this.t * 3.6) * 3.8 : Math.sin(this.t * 2.2) * 2.0;
      } else if (profile === 'biped' && moving) {
        const hop = Math.abs(Math.sin(this.phase));
        bob = hop * (vis === 'run' ? 11.5 : 6.8);
        gaitSquash = (0.45 - hop) * (vis === 'run' ? 0.14 : 0.08);
      } else if (moving) {
        bob = Math.abs(Math.sin(this.phase)) * (vis === 'run' ? 3.2 : 1.8);
      }
      const totalSquash = bounceSquash + gaitSquash;
      const baseH = this.inst.stage === 'baby' ? 96 : 150;
      const baseS = baseH / Math.max(1, this.meshH);
      this.mesh.scale.set(baseS * (1 + totalSquash), baseS * (1 - totalSquash));
      this.mesh.y = -bob + (vis === 'sleep' ? 6 : 0);
      this.mesh.tint = envTint;

      const elCol = ELEMENT_INFO[this.sp.elements[0]].color;
      const rimCol = isAstral ? lerpColor(elCol, 0xa89cff, 0.45) : elCol;
      const pulse = 0.65 + Math.sin(this.t * 2.2) * 0.2;
      this.glow.ellipse(0, -44, 48, 38).fill({ color: rimCol, alpha: (isAstral ? 0.12 : 0.05) * pulse });
      if (this.sp.aura) {
        this.glow.ellipse(0, -2, 44, 11).stroke({ width: 2, color: this.sp.aura, alpha: 0.45 * pulse });
      }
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

    // Bóng tiếp xúc mềm màu rêu đậm dưới chân rồng
    const height = clamp((this.z + bounceY) / 90, 0, 1);
    const breath = Math.sin(this.t * 2.2) * 0.03;
    const sleeping = this.state === 'sleep' && !this.held;
    const w = (sleeping ? 38 : 30) * sc * (1 - height * 0.45) * (1 + breath);
    this.shadow.clear();
    this.shadow.ellipse(0, 1, w * 1.15, w * 0.3).fill({ color: 0x1a301a, alpha: 0.16 * (1 - height * 0.6) });
    this.shadow.ellipse(0, 1, w * 0.8, w * 0.2).fill({ color: 0x142614, alpha: 0.28 * (1 - height * 0.7) });

    this.ring.clear();
    if (selected) {
      this.ring.ellipse(0, 2, 44 * sc, 14 * sc).stroke({ width: 3, color: 0xffd04a, alpha: 0.95 });
    }

    this.sparkG.clear();
    const elCol = ELEMENT_INFO[this.sp.elements[0]].color;
    if (this.bounceT > 0) {
      const rp = 1 - this.bounceT;
      this.sparkG.ellipse(0, 2, (20 + rp * 60) * sc, (7 + rp * 22) * sc)
        .stroke({ width: 3 * (1 - rp), color: elCol, alpha: 0.85 * (1 - rp) });
    }
    if (this.sparkT > 0) {
      this.sparkT = Math.max(0, this.sparkT - 0.018);
      const a = Math.min(1, this.sparkT);
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + this.t * 3.2;
        const r = 16 + (1.3 - this.sparkT) * 32;
        this.sparkG.circle(Math.cos(ang) * r, -30 + Math.sin(ang) * r * 0.55 - (1.3 - this.sparkT) * 22, 3 * a)
          .fill({ color: i % 2 ? 0xffffff : elCol, alpha: a });
      }
    }

    this.zzz.visible = sleeping;
    if (sleeping) {
      const k = (this.t * 0.6) % 1;
      this.zzz.position.set(24 * this.facing + Math.sin(this.t * 2) * 4, -46 - k * 26);
      this.zzz.alpha = 1 - k;
      this.zzz.scale.set(0.7 + k * 0.45);
    }

    const headY = -(this.z + bounceY) - (this.inst.stage === 'baby' ? 74 : 106) * sc;
    if (!sleeping && !this.held) {
      if (this.emoteT > 0) {
        this.emoteT = Math.max(0, this.emoteT - dt);
        const u = 1 - this.emoteT / this.emoteMax;
        const fade = Math.min(1, u / 0.18) * Math.min(1, (1 - u) / 0.28);
        this.emoteC.visible = fade > 0.02;
        this.emoteC.alpha = fade;
        this.emoteC.position.set(14 * this.facing, headY - 8 - u * 16);
      } else {
        this.emoteC.visible = false;
        this.nextEmote -= dt;
        if (this.nextEmote <= 0) {
          let sym = '';
          if (this.state === 'eat') { sym = this.sp.elements.includes('moc') ? '🌿' : '🍑'; this.nextEmote = rand(2.6, 4.2); }
          else if (this.linked > 0) { sym = Math.random() < 0.55 ? '💖' : '♪'; this.nextEmote = rand(4.5, 8.5); }
          else { this.nextEmote = rand(4.5, 8); }
          if (sym) {
            this.emoteTxt.text = sym;
            this.emoteBg.clear();
            this.emoteBg.roundRect(-14, -12, 28, 22, 10)
              .fill({ color: 0xfbf0d4, alpha: 0.96 })
              .stroke({ width: 1.8, color: 0xc89b44, alpha: 0.95 });
            this.emoteMax = 2.1;
            this.emoteT = this.emoteMax;
          }
        }
      }
    } else {
      this.emoteC.visible = false;
    }

    // Tooltip giấy da cổ phong viền vàng khi hover rồng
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

// ------------------------------------------------------------------ Layout Node & Interactive Building
interface EditableNode {
  id: string;
  target: Container;
  baseScale: number;
  flipX?: boolean;
  /** Juicy bounce timer 0..1 (180ms) */
  bounceT: number;
  hoverTip?: Container;
  hovered?: boolean;
}
interface ParallaxCloud { s: Sprite; speed: number; baseY: number; layer: number }
interface TerritoryVisual {
  id: TerritoryId;
  island: Container;
  bridge: Container;
  fog: Sprite;
  lock: Container;
  unlockK: number;
  burstG: Graphics;
  burstT: number;
}
interface StarBurst { x: number; y: number; vx: number; vy: number; r: number; col: number; age: number; max: number }
interface AtmoParticle { x: number; y: number; vx: number; vy: number; r: number; rot: number; kind: 'mote' | 'petal'; ph: number }

export class IslandEngine {
  private app!: Application;
  private host!: HTMLElement;
  private destroyed = false;
  private ready = false;

  private bgLayer = new Container();
  private skySprite: Sprite | null = null;
  private astralOverlay = new Graphics();
  private starfieldG = new Graphics();
  private twinkleStars: { x: number; y: number; r: number; ph: number; sp: number; col: number }[] = [];

  private cloudBack = new Container();
  private cloudFront = new Container();
  private clouds: ParallaxCloud[] = [];

  private world = new Container();
  private island = new Container();
  private subIslandsLayer = new Container();
  private mainIslandLayer = new Container();
  private waterLayer = new Container();
  private objects = new Container();
  private editorHighlightG = new Graphics();
  private zoneLabelLayer = new Container();

  private mainIslandSprite: Sprite | null = null;
  private waterFilter = new WaterFlowFilter();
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
  private lanternIds = ['prop_lantern_left', 'prop_lantern_right'];

  private waterfallMist: { x: number; y: number; vx: number; vy: number; r: number; age: number; max: number; isDrop: boolean }[] = [];
  private atmoParticles: AtmoParticle[] = [];
  private starBursts: StarBurst[] = [];
  private streamFxG = new Graphics();
  private wonderFxG = new Graphics();
  private atmoFxG = new Graphics();
  private linkG = new Graphics();
  private clickFxG = new Graphics();
  private rainG = new Graphics();
  private overlay = new Graphics();

  private actors = new Map<string, Actor>();
  private pendingDragons: DragonInstance[] = [];
  private waterSplashes: { x: number; y: number; age: number; max: number }[] = [];
  private floatingEssences: { c: Container; x: number; y: number; vx: number; vy: number; age: number; max: number }[] = [];
  private rain: { x: number; y: number; v: number }[] = [];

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
  private links: LinkInfo[] = [];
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

    this.starfieldG.blendMode = 'add';
    this.wonderFxG.blendMode = 'add';
    this.linkG.blendMode = 'add';
    this.objects.sortableChildren = true;
    this.subIslandsLayer.sortableChildren = true;

    this.island.addChild(
      this.subIslandsLayer,
      this.mainIslandLayer,
      this.waterLayer,
      this.streamFxG,
      this.objects,
      this.wonderFxG,
      this.linkG,
      this.clickFxG,
      this.atmoFxG,
      this.editorHighlightG,
      this.zoneLabelLayer,
    );
    this.world.addChild(this.island);
    app.stage.addChild(
      this.bgLayer,
      this.astralOverlay,
      this.starfieldG,
      this.cloudBack,
      this.world,
      this.cloudFront,
      this.rainG,
      this.overlay,
    );

    this.buildStarfield();
    this.initAtmoParticles();
    await this.loadAllAssets();

    app.canvas.addEventListener('wheel', this.onWheelBound, { passive: false });
    app.stage.on('pointermove', (e) => this.onMove(e.global.x, e.global.y));
    app.stage.on('pointerup', () => this.onUp());
    app.stage.on('pointerupoutside', () => this.onUp());
    app.stage.on('pointerdown', (e) => {
      if (e.target === app.stage) {
        if (this.layoutEditMode) {
          this.selectLayoutItem(null);
        }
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
    if (!id || !this.layoutMap[id]) {
      this.cb.onLayoutSelect?.(null);
      return;
    }
    this.cb.onLayoutSelect?.({ id, entry: { ...this.layoutMap[id] } });
  }

  private persistLayout() {
    try {
      localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(this.layoutMap));
    } catch { /* ignore */ }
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

  exportLayoutJson(): string {
    return JSON.stringify(this.layoutMap, null, 2);
  }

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
      let bestX = 0, bestY = 0;
      for (let tries = 0; tries < 16; tries++) {
        const cand = this.avoidObstacles(rand(-140, 155), rand(-62, 62));
        const tooClose = [...this.actors.values()].some((o) => Math.hypot(o.x - cand.x, o.y - cand.y) < 92);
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
      const wasUnlocked = this.unlockedState[id];
      const nowUnlocked = Boolean(unlocked[id]);
      this.unlockedState[id] = nowUnlocked;
      const tv = this.territories[id];
      if (tv && !wasUnlocked && nowUnlocked) tv.burstT = 1.0;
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
  zoomBy(delta: number) { this.followUid = null; this.userZoom = clamp(this.userZoom + delta, 0.56, 1.85); }
  resetCamera() { this.followUid = null; this.userZoom = 1; this.panX = 0; this.panY = 0; }

  // -------------------------------------------------------------- Asset Loading & Clean Layout
  private initAtmoParticles() {
    this.atmoParticles = Array.from({ length: 24 }, (_, i) => ({
      x: rand(-520, 520),
      y: rand(-260, 220),
      vx: i < 10 ? rand(14, 28) : rand(-8, 12),
      vy: i < 10 ? rand(8, 16) : rand(-14, -4),
      r: i < 10 ? rand(2.6, 4.2) : rand(1.6, 3.0),
      rot: rand(0, Math.PI * 2),
      kind: i < 10 ? 'petal' : 'mote',
      ph: rand(0, Math.PI * 2),
    }));
  }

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

  private spawnStarBurst(x: number, y: number, col = 0xffe680) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + rand(-0.25, 0.25);
      const spd = rand(36, 82);
      this.starBursts.push({
        x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 20,
        r: rand(2.2, 4.2), col: i % 2 === 0 ? 0xffffff : col, age: 0, max: rand(0.42, 0.68),
      });
    }
  }

  private registerEditable(
    id: string,
    target: Container,
    baseScale: number,
    opts?: { flipX?: boolean; onGameClick?: () => void; burstCol?: number; hoverTip?: Container },
  ) {
    const node: EditableNode = { id, target, baseScale, flipX: opts?.flipX, bounceT: 0, hoverTip: opts?.hoverTip, hovered: false };
    this.editableNodes.set(id, node);
    this.applyNodeLayout(id);

    target.eventMode = 'static';
    target.cursor = 'pointer';
    target.on('pointerover', () => {
      node.hovered = true;
      if (node.hoverTip) node.hoverTip.visible = true;
      if (!this.layoutEditMode) node.bounceT = 0.001; // trigger 180ms juicy bounce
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
        const parent = target.parent ?? this.island;
        const lp = parent.toLocal({ x: e.global.x, y: e.global.y });
        const cur = this.layoutMap[id];
        this.layoutDrag = { id, ox: cur.x - lp.x, oy: cur.y - lp.y };
        return;
      }
      e.stopPropagation();
      node.bounceT = 0.001;
      const cur = this.layoutMap[id];
      this.spawnStarBurst(cur.x, cur.y - 45, opts?.burstCol ?? 0xffe680);
      opts?.onGameClick?.();
    });
  }

  private async loadAllAssets() {
    const keys = Object.keys(ENV_ASSETS) as (keyof typeof ENV_ASSETS)[];
    const loaded = await Promise.all(keys.map((k) => loadTextureSafe(ENV_ASSETS[k])));
    if (this.destroyed) return;
    const tex = Object.fromEntries(keys.map((k, i) => [k, loaded[i]])) as Record<keyof typeof ENV_ASSETS, Texture | null>;

    // 1. Bầu trời ban ngày sạch watermark 1920x1080
    if (tex.skyDay) {
      this.skySprite = new Sprite(tex.skyDay);
      this.bgLayer.addChild(this.skySprite);
    }

    // 2. Mây trôi parallax
    const cloudSpecs = [
      { t: tex.cloudWide, layer: 0, yFrac: 0.15, w: 360, speed: 6, alpha: 0.72 },
      { t: tex.cloudFluffy, layer: 0, yFrac: 0.28, w: 260, speed: 10, alpha: 0.78 },
      { t: tex.cloudWide, layer: 0, yFrac: 0.66, w: 420, speed: 8, alpha: 0.65 },
      { t: tex.cloudFluffy, layer: 1, yFrac: 0.80, w: 340, speed: 15, alpha: 0.45 },
      { t: tex.cloudWide, layer: 1, yFrac: 0.89, w: 480, speed: 20, alpha: 0.34 },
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

    // 4. Hai Đảo Mở Rộng đối xứng + Cầu Đá Bay + Sương Khóa + Bia Phong Ấn
    this.buildTerritory('sanctuary', tex.islandSanctuary, tex.bridgeFloating, tex.fogLock, tex.lockMarker, false);
    this.buildTerritory('meadow', tex.islandMeadow, tex.bridgeFloating, tex.fogLock, tex.lockMarker, true);

    // 5. Lớp nước động (water_stream + water_waterfall gắn WaterFlowFilter + mist particles)
    if (tex.waterStream) {
      const c = new Container();
      const ws = new Sprite(tex.waterStream);
      ws.anchor.set(0.5, 0.5);
      ws.alpha = 0.94;
      ws.filters = [this.waterFilter];
      c.addChild(ws);
      this.waterLayer.addChild(c);
      this.registerEditable('water_stream', c, 162 / Math.max(1, tex.waterStream.width));
    }
    if (tex.waterWaterfall) {
      const c = new Container();
      const wf = new Sprite(tex.waterWaterfall);
      wf.anchor.set(0.5, 0.08);
      wf.alpha = 0.95;
      wf.filters = [this.waterFilter];
      c.addChild(wf);
      this.waterLayer.addChild(c);
      this.registerEditable('water_waterfall', c, 116 / Math.max(1, tex.waterWaterfall.width));
    }
    this.waterfallMist = Array.from({ length: 24 }, (_, i) => ({
      x: -26 + rand(-26, 26), y: 266 + rand(-8, 10),
      vx: rand(-26, 26), vy: rand(-24, -8),
      r: i % 3 === 0 ? rand(2.5, 4.2) : rand(10, 22),
      age: Math.random() * 1.6, max: rand(1.1, 1.9), isDrop: i % 3 === 0,
    }));

    // 6. Lớp Y-Sort: 5 Kỳ Quan (đủ cả Côn Luân Ngọc Đình) + Đài Lai Tạo + Cổng Thế Giới + Cây/Đá không trùng lặp
    const placeGrounded = (
      id: string,
      t: Texture | null,
      targetW: number,
      shadowRx: number,
      shadowRy: number,
      opts?: { onGameClick?: () => void; burstCol?: number },
    ) => {
      if (!t) return;
      const c = new Container();
      // Bóng tiếp xúc màu rêu đậm dính chặt xuống thảm cỏ
      const sh = new Graphics();
      sh.ellipse(0, 2, shadowRx, shadowRy).fill({ color: 0x1b331c, alpha: 0.34 });
      sh.ellipse(0, 2, shadowRx * 0.68, shadowRy * 0.65).fill({ color: 0x122413, alpha: 0.25 });
      const s = new Sprite(t);
      s.anchor.set(0.5, 0.88);
      const baseSc = targetW / Math.max(1, t.width);
      s.scale.set(baseSc);
      const tip = this.createAntiqueTooltip(this.layoutMap[id]?.label ?? id);
      tip.position.set(0, -s.height * 0.94);
      c.addChild(sh, s, tip);
      this.objects.addChild(c);
      this.registerEditable(id, c, 1, { ...opts, hoverTip: tip });
    };

    placeGrounded('wonder_metal', tex.wonderMetal, 114, 46, 16, { burstCol: 0xffe082 });
    placeGrounded('wonder_wood', tex.wonderWood, 122, 50, 17, { burstCol: 0xffa6d0 });
    placeGrounded('wonder_water', tex.wonderWater, 112, 46, 16, { burstCol: 0x70e5ff });
    placeGrounded('wonder_fire', tex.wonderFire, 118, 48, 17, { burstCol: 0xff7a2a });
    placeGrounded('wonder_earth', tex.wonderEarth, 118, 48, 17, { burstCol: 0xf0be54 });
    placeGrounded('breeding_altar', tex.breedingAltar, 148, 62, 22, { onGameClick: () => this.cb.onBreedingAltar(), burstCol: 0xffe48a });

    // Cổng Thế Giới che hoàn toàn tàn tích cổng đá giữa rìa trên + vòng xoáy PortalVortexFilter trong vòm rỗng
    if (tex.worldGate) {
      const gateC = new Container();
      const sh = new Graphics();
      sh.ellipse(0, 4, 78, 22).fill({ color: 0x1b331c, alpha: 0.34 });
      this.portalPlane.clear();
      this.portalPlane.ellipse(0, -76, 38, 54).fill({ color: 0xffffff, alpha: 1 });
      this.portalPlane.filters = [this.portalFilter];
      this.portalPlane.blendMode = 'add';
      this.portalPlane.alpha = 0.9;
      const gateSp = new Sprite(tex.worldGate);
      gateSp.anchor.set(0.5, 0.88);
      gateSp.scale.set(198 / Math.max(1, tex.worldGate.width));
      const tip = this.createAntiqueTooltip(this.layoutMap.world_gate.label);
      tip.position.set(0, -gateSp.height * 0.94);
      gateC.addChild(sh, this.portalPlane, gateSp, tip);
      this.objects.addChild(gateC);
      this.registerEditable('world_gate', gateC, 1, { onGameClick: () => this.cb.onPortal(), burstCol: 0x8be2ff, hoverTip: tip });
      gateC.on('pointerover', () => { this.portalHovered = true; });
      gateC.on('pointerout', () => { this.portalHovered = false; });
    }

    // Chỉ giữ các cụm cây/đá ở góc rìa trống (không đè wonder_wood và không đè wonder_fire)
    placeGrounded('prop_sakura_left', tex.propSakura, 128, 44, 15, { burstCol: 0xffb8d4 });
    placeGrounded('prop_tree_top', tex.propTreeGreen, 112, 38, 13, { burstCol: 0x8eff9c });
    placeGrounded('prop_rock_bottom', tex.propRockRune, 80, 34, 12, { burstCol: 0x9ef0ff });
    placeGrounded('prop_lantern_left', tex.propLantern, 44, 16, 6, { burstCol: 0xffe48a });
    placeGrounded('prop_lantern_right', tex.propLantern, 44, 16, 6, { burstCol: 0xffe48a });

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
    fog.scale.set(520 / Math.max(1, fogTex.width));

    const lockC = new Container();
    const lSp = new Sprite(lockTex);
    lSp.anchor.set(0.5, 0.85);
    const lockTip = this.createAntiqueTooltip(id === 'sanctuary' ? 'Mở Đảo Thánh Điện' : 'Mở Đảo Bốn Mùa');
    lockTip.position.set(0, -lSp.height * (88 / Math.max(1, lockTex.width)) - 10);
    lockC.addChild(lSp, lockTip);

    const burstG = new Graphics();
    burstG.blendMode = 'add';

    this.subIslandsLayer.addChild(bridgeC, islC, fog, lockC, burstG);

    this.registerEditable(`bridge_${id}`, bridgeC, 215 / Math.max(1, bridgeTex.width), { flipX: flipBridge });
    this.registerEditable(`territory_${id}`, islC, 410 / Math.max(1, islTex.width));
    this.registerEditable(`lock_${id}`, lockC, 88 / Math.max(1, lockTex.width), {
      onGameClick: () => this.cb.onTerritoryLock(id),
      burstCol: 0xffe48a,
      hoverTip: lockTip,
    });

    this.territories[id] = {
      id, island: islC, bridge: bridgeC, fog, lock: lockC,
      unlockK: this.unlockedState[id] ? 1 : 0, burstG, burstT: 0,
    };
  }

  private buildStarfield() {
    const w = this.app.screen.width || 1280, h = this.app.screen.height || 720;
    let seed = 19;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    this.twinkleStars = Array.from({ length: 150 }, () => ({
      x: rnd() * w, y: rnd() * h * 0.72,
      r: 0.7 + rnd() * 1.5, ph: rnd() * Math.PI * 2, sp: 1.5 + rnd() * 3.0,
      col: rnd() > 0.7 ? 0xffe6b0 : rnd() > 0.4 ? 0xbfe4ff : 0xffffff,
    }));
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
    this.buildStarfield();
    this.rain = Array.from({ length: 130 }, () => ({ x: Math.random() * w, y: Math.random() * h, v: rand(680, 960) }));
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

  // -------------------------------------------------------------- Input
  private onWheel(e: WheelEvent) {
    e.preventDefault();
    if (this.layoutEditMode && this.selectedLayoutId) {
      this.nudgeSelectedScale(e.deltaY > 0 ? -0.05 : 0.05);
      return;
    }
    this.userZoom = clamp(this.userZoom + (e.deltaY > 0 ? -0.1 : 0.1), 0.56, 1.85);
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
        const parent = node.target.parent ?? this.island;
        const lp = parent.toLocal({ x: gx, y: gy });
        entry.x = Math.round(lp.x + this.layoutDrag.ox);
        entry.y = Math.round(lp.y + this.layoutDrag.oy);
        entry.zIndex = entry.y;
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
        // Siết chặt panBounds để đảo không bao giờ trôi tuột ra ngoài màn hình
        const maxPanX = 360 * Math.max(0.8, this.camZoom);
        const maxPanY = 210 * Math.max(0.8, this.camZoom);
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
    if (this.layoutDrag) {
      this.layoutDrag = null;
      return;
    }
    if (this.panning) {
      const { moved, sx, sy } = this.panning;
      this.panning = null;
      this.app.canvas.style.cursor = '';
      if (!moved && !this.layoutEditMode) {
        this.setSelected(null);
        this.cb.onSelect(null);
        const lp = this.objects.toLocal({ x: sx, y: sy });
        const ws = this.layoutMap.water_stream;
        if (Math.hypot((lp.x - ws.x) / 90, (lp.y - ws.y) / 85) <= 1) {
          this.waterSplashes.push({ x: lp.x, y: lp.y, age: 0, max: 1.1 });
        }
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
    if (gk > 0.01) this.astralOverlay.rect(0, 0, w, h).fill({ color: 0x0b0528, alpha: 0.78 * gk });
    this.starfieldG.clear();
    const starAlpha = Math.max(gk, this.nightK * 0.75);
    if (starAlpha > 0.02) {
      for (const s of this.twinkleStars) {
        const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.t * s.sp + s.ph));
        this.starfieldG.circle(s.x, s.y, s.r).fill({ color: s.col, alpha: tw * starAlpha * 0.9 });
      }
    }
    const ovA = Math.min(0.42, this.nightK * 0.32 + this.stormK * 0.25);
    this.overlay.clear();
    if (ovA > 0.01) this.overlay.rect(0, 0, w, h).fill({ color: this.stormK > 0.2 ? 0x1b2434 : 0x0d1542, alpha: ovA });

    // Parallax clouds
    this.par.x = lerp(this.par.x, this.par.tx, 1 - Math.exp(-dt * 3));
    this.par.y = lerp(this.par.y, this.par.ty, 1 - Math.exp(-dt * 3));
    this.cloudBack.x = -this.par.x * 22; this.cloudBack.y = -this.par.y * 9;
    this.cloudFront.x = -this.par.x * 58; this.cloudFront.y = -this.par.y * 22;
    const cloudTint = lerpColor(lerpColor(0xffffff, 0x99a8d8, this.nightK), 0x828c9c, this.stormK);
    for (const c of this.clouds) {
      c.s.x += c.speed * (1 + this.stormK * 0.7) * dt;
      c.s.tint = gk > 0.3 ? lerpColor(cloudTint, 0x5c4a8a, gk) : cloudTint;
      if (c.s.x > w + 280) c.s.x = -280;
    }

    // Camera & gentle ±2.5px island levitation (khóa chân đế công trình dính chặt vào đảo)
    const baseS = Math.min(w / 1320, h / 820);
    const followActor = this.followUid && !this.layoutEditMode ? this.actors.get(this.followUid) : null;
    this.camZoom = lerp(this.camZoom, followActor ? 1.36 : this.userZoom, 1 - Math.exp(-dt * 5));
    const s = baseS * this.camZoom;
    this.world.scale.set(s);
    const maxPanX = 360 * Math.max(0.8, this.camZoom);
    const maxPanY = 210 * Math.max(0.8, this.camZoom);
    this.panX = clamp(this.panX, -maxPanX, maxPanX);
    this.panY = clamp(this.panY, -maxPanY, maxPanY);
    const targetOffX = followActor ? -followActor.x * s : this.panX;
    const targetOffY = followActor ? -(followActor.y - followActor.z * 0.45) * s : this.panY;
    this.camOffX = lerp(this.camOffX, targetOffX, 1 - Math.exp(-dt * 5));
    this.camOffY = lerp(this.camOffY, targetOffY, 1 - Math.exp(-dt * 5));
    this.world.x = w / 2 + this.camOffX - this.par.x * 10;
    this.world.y = h * 0.54 + this.camOffY - this.par.y * 6;
    this.island.y = Math.sin(this.t * 0.85) * 2.5;

    // Juicy 180ms elastic bounce trên các công trình khi hover / click
    for (const node of this.editableNodes.values()) {
      if (node.bounceT > 0) {
        node.bounceT += dt / 0.18;
        const entry = this.layoutMap[node.id];
        if (entry) {
          const mul = node.bounceT >= 1 ? 1 : juicySpringScale(node.bounceT);
          const sc = node.baseScale * entry.scale * mul;
          node.target.scale.set(node.flipX ? -sc : sc, sc);
        }
        if (node.bounceT >= 1) node.bounceT = 0;
      }
    }

    // 2 Đảo phụ & hiệu ứng khóa/mở khóa
    (['sanctuary', 'meadow'] as TerritoryId[]).forEach((id) => {
      const tv = this.territories[id];
      if (!tv) return;
      const target = this.unlockedState[id] ? 1 : 0;
      tv.unlockK = lerp(tv.unlockK, target, 1 - Math.exp(-dt * 2.2));
      const uk = tv.unlockK;
      const islEntry = this.layoutMap[`territory_${id}`];
      const lockEntry = this.layoutMap[`lock_${id}`];
      tv.fog.position.set(islEntry.x, islEntry.y - 10);
      tv.fog.alpha = Math.max(0, (1 - uk) * 0.9);
      tv.fog.visible = tv.fog.alpha > 0.02;
      tv.lock.alpha = Math.max(0, 1 - uk * 1.4);
      tv.lock.visible = this.layoutEditMode || tv.lock.alpha > 0.02;
      tv.bridge.alpha = 0.45 + uk * 0.55;
      tv.burstG.position.set(lockEntry.x, lockEntry.y - 30);
      tv.burstG.clear();
      if (tv.burstT > 0) {
        tv.burstT = Math.max(0, tv.burstT - dt * 1.1);
        const p = 1 - tv.burstT;
        tv.burstG.circle(0, 0, 24 + p * 165).stroke({ width: 5 * tv.burstT, color: 0xffe48a, alpha: tv.burstT });
      }
    });

    // Nước chảy + Portal Vortex
    this.waterFilter.time = this.t;
    this.waterFilter.astral = gk;
    this.waterFilter.setReflectTintHex(gk > 0.3 ? 0x9e82ff : this.nightK > 0.4 ? 0x9cc8ff : 0xffe8a6);
    this.portalHoverK = lerp(this.portalHoverK, this.portalHovered ? 1 : 0, 1 - Math.exp(-dt * 9));
    this.portalFilter.time = this.t;
    this.portalFilter.swirl = lerp(3.8, 5.8, this.portalHoverK);
    this.portalFilter.intensity = (0.8 + gk * 0.28) * (1 + this.portalHoverK * 0.35);

    this.drawWaterfallMist(dt);
    this.drawWonderElementalParticles(dt);
    this.drawAtmosphere(dt);
    this.drawEditorHighlight();

    // Đàn rồng (khóa trong lõi thảm cỏ & né vật cản động)
    const envTint = gk > 0.35 ? lerpColor(0xffffff, 0xd8e4ff, gk) : this.nightK > 0.3 ? lerpColor(0xffffff, 0xbecbf0, this.nightK) : 0xffffff;
    if (this.mainIslandSprite) this.mainIslandSprite.tint = envTint;

    const actorList = [...this.actors.values()];
    for (const a of actorList) {
      a.update(dt, this.weather);
      if (!a.held) {
        const safe = this.avoidObstacles(a.x, a.y);
        a.x = lerp(a.x, safe.x, 1 - Math.exp(-dt * 10));
        a.y = lerp(a.y, safe.y, 1 - Math.exp(-dt * 10));
      }
    }
    for (let i = 0; i < actorList.length; i++) {
      for (let j = i + 1; j < actorList.length; j++) {
        const A = actorList[i], B = actorList[j];
        if (A.held || B.held) continue;
        const dx = A.x - B.x, dy = A.y - B.y, d = Math.hypot(dx, dy);
        if (d < 92) {
          const nx = d > 0.01 ? dx / d : Math.cos(i * 1.7 + j);
          const ny = d > 0.01 ? dy / d : Math.sin(i * 1.7 + j);
          const push = (92 - d) * 2.2 * dt;
          const pA = this.avoidObstacles(A.x + nx * push * 0.5, A.y + ny * push * 0.5);
          const pB = this.avoidObstacles(B.x - nx * push * 0.5, B.y - ny * push * 0.5);
          A.x = pA.x; A.y = pA.y; B.x = pB.x; B.y = pB.y;
        }
      }
    }
    for (const a of actorList) a.render(dt, a.inst.uid === this.selected, envTint, gk > 0.35);

    this.updateRain(dt, w, h);
    this.updateClickRipples(dt);
    this.updateLinks();
    this.updateProduction(dt);
    this.updateFloatingEssences(dt);
  }

  private drawWaterfallMist(dt: number) {
    const g = this.streamFxG;
    g.clear();
    const wf = this.layoutMap.water_waterfall;
    const wx = wf?.x ?? -28, wy = wf?.y ?? 122;
    for (let i = 0; i < 8; i++) {
      const ph = (this.t * 0.9 + i / 8) % 1;
      const x = wx - 18 + (i % 4) * 12 + Math.sin(this.t * 2.4 + i) * 3;
      const y = wy + 12 + ph * 130;
      g.moveTo(x, y).lineTo(x + 2, y + 14).stroke({ width: 2.2, color: 0xf4fcff, alpha: Math.sin(ph * Math.PI) * 0.45, cap: 'round' });
    }
    for (const m of this.waterfallMist) {
      m.age += dt;
      if (m.age >= m.max) {
        m.age = 0;
        m.x = wx + rand(-26, 26);
        m.y = wy + 142 + rand(-8, 10);
        m.vx = rand(-28, 28);
        m.vy = m.isDrop ? rand(-34, -14) : rand(-22, -6);
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.isDrop) m.vy += 28 * dt;
      const u = m.age / m.max;
      const fade = Math.sin(Math.min(1, u / 0.22) * Math.PI * 0.5) * (1 - u);
      if (m.isDrop) {
        g.circle(m.x, m.y, m.r * (1 - u * 0.35)).fill({ color: 0xffffff, alpha: fade * 0.65 });
      } else {
        const rad = m.r * (0.75 + u * 0.95);
        g.ellipse(m.x, m.y, rad * 1.35, rad * 0.78).fill({ color: 0xf2fbff, alpha: fade * 0.25 });
      }
    }
  }

  /** 5 hệ Particle nguyên tố đặc trưng quanh từng Kỳ Quan + ánh lồng đèn + tia sao bung khi click */
  private drawWonderElementalParticles(dt: number) {
    const g = this.wonderFxG;
    g.clear();
    const t = this.t;
    const boost = 1 + this.nightK * 0.7 + this.genesisK * 0.5;

    // 1. Hỏa Đỉnh: tàn lửa đỏ cam bay lên
    const wf = this.layoutMap.wonder_fire;
    for (let i = 0; i < 6; i++) {
      const ph = (t * 0.48 + i / 6) % 1;
      const px = wf.x + Math.sin(t * 2.6 + i * 2.1) * 24;
      const py = wf.y - 26 - ph * 78;
      g.circle(px, py, 2.6 * (1 - ph * 0.5)).fill({ color: i % 2 ? 0xff7a22 : 0xffd24a, alpha: Math.sin(ph * Math.PI) * 0.85 * boost });
    }
    // 2. Tiên Đào: cánh hoa anh đào rơi nhẹ
    const ww = this.layoutMap.wonder_wood;
    for (let i = 0; i < 6; i++) {
      const ph = (t * 0.28 + i / 6) % 1;
      const px = ww.x - 22 + ph * 48 + Math.sin(t * 1.8 + i) * 14;
      const py = ww.y - 88 + ph * 82;
      g.ellipse(px, py, 3.6, 2.0).fill({ color: 0xffb8d8, alpha: Math.sin(ph * Math.PI) * 0.8 });
    }
    // 3. Nguyệt Châu: giọt sáng lam lơ lửng
    const wa = this.layoutMap.wonder_water;
    for (let i = 0; i < 6; i++) {
      const ang = t * 1.2 + (i / 6) * Math.PI * 2;
      const px = wa.x + Math.cos(ang) * 32;
      const py = wa.y - 54 + Math.sin(ang) * 16 + Math.sin(t * 2 + i) * 6;
      g.circle(px, py, 2.4).fill({ color: 0x70e5ff, alpha: 0.7 * boost });
    }
    // 4. Hỗn Thiên Nghi: tia sáng vàng xoay quanh quả cầu
    const wm = this.layoutMap.wonder_metal;
    for (let i = 0; i < 5; i++) {
      const ph = (t * 0.55 + i / 5) % 1;
      const px = wm.x + Math.cos(t * 1.6 + i * 1.4) * 28;
      const py = wm.y - 34 - ph * 64;
      g.moveTo(px - 4, py).lineTo(px + 4, py).moveTo(px, py - 4).lineTo(px, py + 4)
        .stroke({ width: 1.4, color: 0xffe48a, alpha: Math.sin(ph * Math.PI) * 0.85 * boost });
    }
    // 5. Côn Luân Ngọc Đình: bụi hổ phách ấm áp
    const we = this.layoutMap.wonder_earth;
    for (let i = 0; i < 6; i++) {
      const ph = (t * 0.32 + i / 6) % 1;
      const px = we.x + Math.sin(t * 1.3 + i * 2.4) * 32;
      const py = we.y - 18 - ph * 68;
      g.circle(px, py, 2.8 * (1 - ph * 0.3)).fill({ color: 0xf5c452, alpha: Math.sin(ph * Math.PI) * 0.78 * boost });
    }

    // Ánh sáng ấm của lồng đèn
    for (const lid of this.lanternIds) {
      const le = this.layoutMap[lid];
      if (!le) continue;
      const p = 0.8 + Math.sin(t * 3.1 + le.x) * 0.2;
      g.circle(le.x, le.y - 42, 24 * p).fill({ color: 0xffd26a, alpha: 0.16 * boost * p });
      g.circle(le.x, le.y - 42, 9 * p).fill({ color: 0xfff6c8, alpha: 0.32 * boost * p });
    }

    // Tia sao bung khi bấm vào công trình (Juicy click)
    for (let i = this.starBursts.length - 1; i >= 0; i--) {
      const b = this.starBursts[i];
      b.age += dt;
      if (b.age >= b.max) { this.starBursts.splice(i, 1); continue; }
      b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 90 * dt;
      const a = 1 - b.age / b.max;
      g.circle(b.x, b.y, b.r * a).fill({ color: b.col, alpha: a });
    }
  }

  /** Bụi nắng & cánh hoa anh đào bay chéo chậm khắp không gian đảo */
  private drawAtmosphere(dt: number) {
    const g = this.atmoFxG;
    g.clear();
    const sunnyK = Math.max(0.25, 1 - this.stormK * 0.75);
    for (const p of this.atmoParticles) {
      p.x += (p.vx + Math.sin(this.t * 1.1 + p.ph) * 6) * dt;
      p.y += p.vy * dt;
      if (p.x > 540 || p.y > 240 || p.y < -280) {
        p.x = p.kind === 'petal' ? rand(-540, 220) : rand(-480, 480);
        p.y = p.kind === 'petal' ? rand(-260, -80) : rand(-180, 180);
      }
      const blink = 0.45 + 0.55 * Math.sin(this.t * 2.2 + p.ph);
      if (p.kind === 'petal') {
        g.ellipse(p.x, p.y, p.r, p.r * 0.52).fill({ color: 0xffc0da, alpha: 0.65 * sunnyK });
      } else {
        g.circle(p.x, p.y, p.r).fill({ color: 0xfff5c0, alpha: 0.42 * blink * sunnyK });
      }
    }
  }

  private drawEditorHighlight() {
    const g = this.editorHighlightG;
    g.clear();
    if (!this.layoutEditMode || !this.selectedLayoutId) return;
    const e = this.layoutMap[this.selectedLayoutId];
    if (!e) return;
    g.circle(e.x, e.y, 10).fill({ color: 0xffd24a, alpha: 0.9 });
    g.circle(e.x, e.y, 46 * e.scale).stroke({ width: 2.5, color: 0xffe48a, alpha: 0.95 });
    g.moveTo(e.x - 16, e.y).lineTo(e.x + 16, e.y).moveTo(e.x, e.y - 16).lineTo(e.x, e.y + 16)
      .stroke({ width: 2, color: 0xffffff, alpha: 0.95 });
  }

  private updateRain(dt: number, w: number, h: number) {
    const g = this.rainG;
    g.clear();
    if (this.stormK < 0.03 || this.genesisK > 0.4) return;
    const k = this.stormK * (1 - this.genesisK);
    for (const d of this.rain) {
      d.y += d.v * dt; d.x -= 140 * dt;
      if (d.y > h) { d.y = -20; d.x = Math.random() * (w + 180); }
      g.moveTo(d.x, d.y).lineTo(d.x + 5, d.y + 18).stroke({ width: 1.3, color: 0xcfe3ff, alpha: 0.42 * k });
    }
  }

  private updateClickRipples(dt: number) {
    const g = this.clickFxG;
    g.clear();
    for (let i = this.waterSplashes.length - 1; i >= 0; i--) {
      const sp = this.waterSplashes[i];
      sp.age += dt;
      if (sp.age >= sp.max) { this.waterSplashes.splice(i, 1); continue; }
      for (let ring = 0; ring < 3; ring++) {
        const u = (sp.age - ring * 0.14) / (sp.max - ring * 0.14);
        if (u <= 0 || u >= 1) continue;
        g.ellipse(sp.x, sp.y, 8 + u * 42, 3.5 + u * 18).stroke({ width: 2 * (1 - u), color: 0xffffff, alpha: (1 - u) * 0.78 });
      }
    }
  }

  private updateLinks() {
    const g = this.linkG;
    g.clear();
    const list = [...this.actors.values()];
    const links: LinkInfo[] = [];
    for (const a of list) a.linked = 0;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const A = list[i], B = list[j];
        if (A.held || B.held) continue;
        if (Math.hypot(A.x - B.x, (A.y - B.y) * 1.55) > 165) continue;
        let found: { from: Element; to: Element } | null = null;
        for (const x of A.sp.elements) for (const y of B.sp.elements) {
          if (isSinh(x, y)) found = { from: x, to: y };
          else if (isSinh(y, x)) found = { from: y, to: x };
          if (found) break;
        }
        if (!found) continue;
        A.linked++; B.linked++;
        links.push({ a: A.inst.uid, b: B.inst.uid, from: found.from, to: found.to });
        const x1 = A.x, y1 = A.y - A.z - 28 * A.speciesScale;
        const x2 = B.x, y2 = B.y - B.z - 28 * B.speciesScale;
        const mx = (x1 + x2) / 2, my = Math.min(y1, y2) - 24;
        const c1 = ELEMENT_INFO[found.from].color, c2 = ELEMENT_INFO[found.to].color;
        g.moveTo(x1, y1).quadraticCurveTo(mx, my, x2, y2).stroke({ width: 7, color: c1, alpha: 0.14 });
        g.moveTo(x1, y1).quadraticCurveTo(mx, my, x2, y2).stroke({ width: 2.5, color: c2, alpha: 0.55 });
      }
    }
    const key = links.map((l) => l.a + l.b + l.from + l.to).join('|');
    if (key !== this.linkKey) { this.linkKey = key; this.links = links; this.cb.onLinks(links); }
  }

  private spawnFloatingEssence(a: Actor, el: Element) {
    if (this.floatingEssences.length >= 14) return;
    const col = ELEMENT_INFO[el].color;
    const c = new Container();
    const orb = new Graphics();
    orb.blendMode = 'add';
    orb.circle(-10, 0, 7.5).fill({ color: col, alpha: 0.36 });
    orb.circle(-10, 0, 3.8).fill({ color: col, alpha: 0.95 });
    const txt = new Text({
      text: '+1',
      style: { fontFamily: 'Baloo 2, Nunito, sans-serif', fontSize: 13, fontWeight: '800', fill: col, stroke: { color: 0x24160b, width: 3.5 } },
    });
    txt.anchor.set(0, 0.5);
    txt.position.set(-2, 0);
    c.addChild(orb, txt);
    const sx = a.x + rand(-12, 12);
    const sy = a.y - a.z - 48 * a.speciesScale;
    c.position.set(sx, sy);
    c.eventMode = 'none';
    this.zoneLabelLayer.addChild(c);
    this.floatingEssences.push({ c, x: sx, y: sy, vx: rand(-20, -6), vy: rand(-54, -40), age: 0, max: 1.3 });
  }

  private updateFloatingEssences(dt: number) {
    for (let i = this.floatingEssences.length - 1; i >= 0; i--) {
      const f = this.floatingEssences[i];
      f.age += dt;
      if (f.age >= f.max) { f.c.destroy({ children: true }); this.floatingEssences.splice(i, 1); continue; }
      const u = f.age / f.max;
      f.x += f.vx * dt; f.y += f.vy * dt;
      f.c.position.set(f.x, f.y);
      f.c.alpha = clamp(u / 0.14, 0, 1) * clamp((1 - u) / 0.38, 0, 1);
    }
  }

  private updateProduction(dt: number) {
    for (const a of this.actors.values()) {
      if (a.inst.stage === 'baby') continue;
      let rate = 0.22 * (1 + (a.inst.level - 1) * 0.05) * TIER_INFO[a.sp.tier].essenceMult * (this.genesis ? 1.5 : 1);
      if (a.linked > 0) rate *= 1 + 0.5 * Math.min(2, a.linked);
      const gained = rate * dt;
      a.essenceAcc += gained;
      if (a.essenceAcc >= 1) {
        a.essenceAcc -= Math.floor(a.essenceAcc);
        this.spawnFloatingEssence(a, a.sp.elements[0]);
      }
      this.prodAcc += gained;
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
