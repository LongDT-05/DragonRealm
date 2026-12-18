// Động cơ Đảo Mây 2.5D (PixiJS v8 — GDD v5.3):
// sky_day -> parallax clouds -> island_base + 2 đảo mở rộng (Đảo Thánh Điện / Đảo Bốn Mùa) + cầu đá + sương khóa
// -> lớp nước động (water_stream, water_waterfall, water_splash + WaterFlowFilter)
// -> lớp Y-Sort (5 Kỳ Quan Nguyên Tố, Cổng Thế Giới + PortalVortexFilter, Đài Lai Tạo, cây/đèn đung đưa & đàn rồng).
import { Application, Container, Graphics, MeshPlane, Rectangle, Sprite, Text, type Texture } from 'pixi.js';
import {
  ELEMENT_INFO, SPECIES, TIER_INFO, isSinh,
  type DragonInstance, type Element, type Tier,
} from '../data/dragons';
import type { TerritoryId } from '../data/progression';
import { drawDragon, type DragonState } from '../renderer/dragonArt';
import { ENV_ASSETS, getCachedTexture, loadTextureSafe } from '../renderer/assetLoader';
import { PortalVortexFilter, WaterFlowFilter } from '../renderer/envShaders';
import type { CosmicWeather, Weather } from '../store/gameStore';

export interface IslandCallbacks {
  onPortal: () => void;
  onBreedingAltar: () => void;
  onTerritoryLock: (id: TerritoryId) => void;
  onEssence: (n: number) => void;
  onSelect: (uid: string | null) => void;
  onLinks: (links: LinkInfo[]) => void;
}
export interface LinkInfo { a: string; b: string; from: Element; to: Element }

const RX = 460;
const RY = 185;
const MIN_SEPARATION = 105;

const TIER_SCALE: Record<Tier, number> = {
  origin: 0.72,
  variant: 0.86,
  emperor: 1.0,
};

interface Zone { el: Element; name: string; x: number; y: number; r: number; color: number }
const ZONES: Zone[] = [
  { el: 'kim', name: 'Kỳ Quan Kim Khí', x: -165, y: -112, r: 95, color: 0xc9d3dd },
  { el: 'moc', name: 'Kỳ Quan Cổ Mộc', x: -215, y: 52, r: 95, color: 0x5fc25a },
  { el: 'thuy', name: 'Kỳ Quan Huyền Thủy', x: 135, y: -124, r: 90, color: 0x3fa7e8 },
  { el: 'hoa', name: 'Kỳ Quan Hỏa Diệm', x: 255, y: 34, r: 95, color: 0xf0642d },
  { el: 'tho', name: 'Kỳ Quan Hoàng Thổ', x: 228, y: -52, r: 95, color: 0xd7a53f },
];
const zoneOf = (el: Element) => ZONES.find((z) => z.el === el)!;

/** Vùng cỏ xanh trung tâm cho rồng đi lại (tránh Bệ Rồng trái, bậc thang phải & mép vách đá) */
const WALKABLE_POLY: [number, number][] = [
  [-160, -96],
  [160, -96],
  [230, -18],
  [190, 74],
  [25, 88],
  [-150, 80],
  [-192, 14],
];

/** Vật cản quanh chân 5 Kỳ Quan, Đài Lai Tạo, Cổng Thế Giới & gốc cây để rồng né mượt */
const OBSTACLES: { x: number; y: number; r: number }[] = [
  { x: -172, y: -112, r: 54 }, // wonder_metal
  { x: -242, y: 54, r: 58 },   // wonder_wood
  { x: 135, y: -124, r: 52 },  // wonder_water
  { x: 262, y: 34, r: 56 },    // wonder_fire
  { x: 228, y: -52, r: 54 },   // wonder_earth
  { x: -322, y: -62, r: 105 }, // breeding_altar + Bệ Rồng trái
  { x: 16, y: -150, r: 72 },   // world_gate chính giữa rìa trên
  { x: -85, y: -158, r: 38 },  // prop_tree_green
  { x: 185, y: 122, r: 42 },   // prop_tree_green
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

function avoidObstacles(x: number, y: number): { x: number; y: number } {
  let rx = x, ry = y;
  for (const o of OBSTACLES) {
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

function clampIsland(x: number, y: number, _k = 0.88) {
  return avoidObstacles(x, y);
}
function randomIn(z: Zone) {
  const a = rand(0, Math.PI * 2), r = Math.sqrt(Math.random()) * z.r * 0.65;
  return clampIsland(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r * 0.58);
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
    const p = clampIsland(rand(-220, 220), rand(-70, 75));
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
    const p = clampIsland(x, y, 0.86);
    this.tx = p.x; this.ty = p.y;
    this.state = state;
    this.pending = pending;
    this.flyStage = 'up';
  }

  pickNext(weather: Weather) {
    const night = weather === 'moon', storm = weather === 'storm', sunny = weather === 'sunny';
    const opts: [string, number][] = [
      ['walk', 32], ['run', sunny ? 16 : 7], ['fly', storm ? 3 : sunny ? 16 : 9],
      ['eat', 12], ['sleep', night ? 34 : storm ? 16 : 8], ['idle', 12],
    ];
    let total = 0; for (const o of opts) total += o[1];
    let r = Math.random() * total;
    let choice = 'idle';
    for (const [k, w] of opts) { r -= w; if (r <= 0) { choice = k; break; } }
    const own = zoneOf(this.sp.elements[0]);
    switch (choice) {
      case 'walk': this.go(rand(-RX * 0.82, RX * 0.82), rand(-RY * 0.72, RY * 0.72), 'walk'); break;
      case 'run': this.go(rand(-RX * 0.82, RX * 0.82), rand(-RY * 0.72, RY * 0.72), 'run'); break;
      case 'fly': this.go(rand(-RX * 0.85, RX * 0.85), rand(-RY * 0.75, RY * 0.75), 'fly'); break;
      case 'eat': this.go(own.x + rand(-28, 28), own.y + rand(-12, 22), 'walk', 'eat'); break;
      case 'sleep': { const p = randomIn(own); this.go(p.x, p.y, 'walk', 'sleep'); break; }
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
          const sp = (this.state === 'run' ? 106 : 38) * (0.8 + (this.sp.attack.speed / 60) * 0.25);
          this.phase += dt * (this.state === 'run' ? 14 : 8);
          if (this.moveToward(dt, sp)) this.arrive();
          break;
        }
        case 'fly': {
          if (this.flyStage === 'up') {
            zTarget = 74;
            if (this.z > 68) this.flyStage = 'cruise';
          } else if (this.flyStage === 'cruise') {
            zTarget = 74 + Math.sin(this.t * 2) * 7;
            if (this.moveToward(dt, 118)) this.flyStage = 'down';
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

  triggerFeed() {
    this.state = 'eat';
    this.timer = 4.2;
    this.sparkT = 1.4;
  }

  triggerBounce() {
    this.bounceT = 1.0;
    this.sparkT = 1.3;
  }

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
      const baseH = this.inst.stage === 'baby' ? 98 : 152;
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

    const height = clamp((this.z + bounceY) / 90, 0, 1);
    const breath = Math.sin(this.t * 2.2) * 0.03;
    const sleeping = this.state === 'sleep' && !this.held;
    const w = (sleeping ? 38 : 30) * sc * (1 - height * 0.45) * (1 + breath);
    this.shadow.clear();
    this.shadow.ellipse(0, 1, w * 1.15, w * 0.3).fill({ color: 0x000000, alpha: 0.13 * (1 - height * 0.6) });
    this.shadow.ellipse(0, 1, w * 0.8, w * 0.2).fill({ color: 0x000000, alpha: 0.24 * (1 - height * 0.7) });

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
              .fill({ color: 0xfff8e6, alpha: 0.94 })
              .stroke({ width: 1.6, color: 0x8a5a2e, alpha: 0.85 });
            this.emoteMax = 2.1;
            this.emoteT = this.emoteMax;
          }
        }
      }
    } else {
      this.emoteC.visible = false;
    }

    this.hoverK = lerp(this.hoverK, this.hovered && !this.held ? 1 : 0, 1 - Math.exp(-dt * 12));
    this.hoverTag.visible = this.hoverK > 0.02;
    if (this.hoverTag.visible) {
      const tierInfo = TIER_INFO[this.sp.tier];
      const tagStr = `${this.inst.name} · Lv.${this.inst.level} · ${tierInfo.name}`;
      if (tagStr !== this.hoverKey) {
        this.hoverKey = tagStr;
        this.hoverTxt.text = tagStr;
        const padW = Math.max(92, this.hoverTxt.width + 18);
        this.hoverBg.clear();
        this.hoverBg.roundRect(-padW / 2, -12, padW, 24, 9)
          .fill({ color: 0xfbf0d4, alpha: 0.95 })
          .stroke({ width: 2, color: tierInfo.color, alpha: 0.95 });
      }
      this.hoverTag.alpha = this.hoverK;
      this.hoverTag.position.set(0, headY - 14 - (1 - this.hoverK) * 6);
    }
  }
}

// ------------------------------------------------------------------ Engine Đảo Mây 2.5D Mới
interface ParallaxCloud { s: Sprite; speed: number; baseY: number; layer: number }
interface SwayProp { s: Sprite; baseRot: number; phase: number; amp: number }
interface TerritoryVisual {
  id: TerritoryId;
  island: Sprite;
  bridge: Sprite;
  fog: Sprite;
  lock: Sprite;
  unlockK: number; // 0 = locked, 1 = unlocked
  burstG: Graphics;
  burstT: number;
}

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
  private objects = new Container(); // Y-sorted buildings, props, dragons
  private fxLayer = new Container();
  private zoneLabelLayer = new Container();

  private mainIslandSprite: Sprite | null = null;
  private waterStreamSprite: Sprite | null = null;
  private waterFallSprite: Sprite | null = null;
  private waterfallMist: { x: number; y: number; vx: number; vy: number; r: number; age: number; max: number; isDrop: boolean }[] = [];
  private waterFilter = new WaterFlowFilter();
  private portalFilter = new PortalVortexFilter();
  private portalPlane = new Graphics();
  private portalGlowG = new Graphics();
  private portalHovered = false;
  private portalHoverK = 0;

  private territories: Record<TerritoryId, TerritoryVisual | null> = { sanctuary: null, meadow: null };
  private unlockedState: Record<TerritoryId, boolean> = { sanctuary: false, meadow: false };
  private swayProps: SwayProp[] = [];
  private lanternGlows: { x: number; y: number; ph: number }[] = [];

  private streamFxG = new Graphics();
  private ambientGlowG = new Graphics();
  private linkG = new Graphics();
  private clickFxG = new Graphics();
  private rainG = new Graphics();
  private overlay = new Graphics();

  private actors = new Map<string, Actor>();
  private pendingDragons: DragonInstance[] = [];
  private waterSplashes: { x: number; y: number; age: number; max: number }[] = [];
  private floatingEssences: { c: Container; x: number; y: number; vx: number; vy: number; age: number; max: number }[] = [];
  private floatingLabels: { text: Text; startY: number; age: number; max: number }[] = [];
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
    this.ambientGlowG.blendMode = 'add';
    this.portalGlowG.blendMode = 'add';
    this.linkG.blendMode = 'add';
    this.objects.sortableChildren = true;

    this.island.addChild(
      this.subIslandsLayer,
      this.mainIslandLayer,
      this.waterLayer,
      this.streamFxG,
      this.ambientGlowG,
      this.objects,
      this.linkG,
      this.clickFxG,
      this.fxLayer,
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
    await this.loadAllAssets();

    app.canvas.addEventListener('wheel', this.onWheelBound, { passive: false });
    app.stage.on('pointermove', (e) => this.onMove(e.global.x, e.global.y));
    app.stage.on('pointerup', () => this.onUp());
    app.stage.on('pointerupoutside', () => this.onUp());
    app.stage.on('pointerdown', (e) => {
      if (e.target === app.stage) {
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

  // -------------------------------------------------------------- Public API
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
      const z = zoneOf(a.sp.elements[0]);
      let bestX = z.x, bestY = z.y;
      for (let tries = 0; tries < 14; tries++) {
        const cand = tries < 6
          ? clampIsland(z.x + rand(-110, 110), z.y + rand(-50, 50), 0.85)
          : clampIsland(rand(-RX * 0.78, RX * 0.78), rand(-RY * 0.65, RY * 0.65), 0.85);
        const tooClose = [...this.actors.values()].some((o) => Math.hypot(o.x - cand.x, o.y - cand.y) < MIN_SEPARATION);
        bestX = cand.x; bestY = cand.y;
        if (!tooClose) break;
      }
      a.x = bestX; a.y = bestY;
      a.c.on('pointerdown', (e) => this.onDown(a, e.global.x, e.global.y));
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
      if (tv && !wasUnlocked && nowUnlocked) {
        tv.burstT = 1.0; // hiệu ứng vỡ khóa & mây tan mượt mà
      }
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
  zoomBy(delta: number) { this.followUid = null; this.userZoom = clamp(this.userZoom + delta, 0.48, 1.9); }
  resetCamera() { this.followUid = null; this.userZoom = 1; this.panX = 0; this.panY = 0; }

  // -------------------------------------------------------------- Asset Loading & 2.5D Layering
  private async loadAllAssets() {
    const keys = Object.keys(ENV_ASSETS) as (keyof typeof ENV_ASSETS)[];
    const loaded = await Promise.all(keys.map((k) => loadTextureSafe(ENV_ASSETS[k])));
    if (this.destroyed) return;
    const tex = Object.fromEntries(keys.map((k, i) => [k, loaded[i]])) as Record<keyof typeof ENV_ASSETS, Texture | null>;

    // 1. Bầu trời ban ngày (sky_day.png)
    if (tex.skyDay) {
      this.skySprite = new Sprite(tex.skyDay);
      this.bgLayer.addChild(this.skySprite);
    }

    // 2. Mây trôi parallax (cloud_wide & cloud_fluffy) — 5 cụm ở nhiều tầng & tốc độ
    const cloudSpecs = [
      { t: tex.cloudWide, layer: 0, yFrac: 0.16, w: 360, speed: 7, alpha: 0.72 },
      { t: tex.cloudFluffy, layer: 0, yFrac: 0.30, w: 260, speed: 11, alpha: 0.78 },
      { t: tex.cloudWide, layer: 0, yFrac: 0.66, w: 420, speed: 9, alpha: 0.65 },
      { t: tex.cloudFluffy, layer: 1, yFrac: 0.80, w: 340, speed: 17, alpha: 0.48 },
      { t: tex.cloudWide, layer: 1, yFrac: 0.88, w: 480, speed: 22, alpha: 0.36 },
    ];
    const sw = this.app.screen.width || 1280;
    const sh = this.app.screen.height || 720;
    cloudSpecs.forEach((spec, idx) => {
      if (!spec.t) return;
      const s = new Sprite(spec.t);
      s.anchor.set(0.5);
      const sc = spec.w / Math.max(1, spec.t.width);
      s.scale.set(sc);
      s.alpha = spec.alpha;
      s.x = ((idx + 0.3) / cloudSpecs.length) * (sw + 320) - 160;
      s.y = sh * spec.yFrac;
      (spec.layer === 0 ? this.cloudBack : this.cloudFront).addChild(s);
      this.clouds.push({ s, speed: spec.speed, baseY: spec.yFrac, layer: spec.layer });
    });

    // 3. Đế Đảo Mây chính (island_base.png)
    if (tex.islandBase) {
      const sp = new Sprite(tex.islandBase);
      sp.anchor.set(0.5, 0.48);
      const sc = 1080 / Math.max(1, tex.islandBase.width);
      sp.scale.set(sc);
      this.mainIslandSprite = sp;
      this.mainIslandLayer.addChild(sp);
    }

    // 4. Hai Đảo Mở Rộng + Cầu Đá Bay + Sương Mù Khóa + Bia Phong Ấn (hiện rõ một phần hai bên Đảo Chính)
    this.buildTerritoryVisual('sanctuary', tex.islandSanctuary, tex.bridgeFloating, tex.fogLock, tex.lockMarker, {
      islandX: 525, islandY: -205, islandW: 405,
      bridgeX: 335, bridgeY: -125, bridgeW: 215, flipBridge: false,
      lockX: 400, lockY: -165,
    });
    this.buildTerritoryVisual('meadow', tex.islandMeadow, tex.bridgeFloating, tex.fogLock, tex.lockMarker, {
      islandX: -525, islandY: -200, islandW: 415,
      bridgeX: -335, bridgeY: -120, bridgeW: 215, flipBridge: true,
      lockX: -400, lockY: -162,
    });

    // 5. Lớp nước động (water_stream khớp lòng suối khô trên cầu -> chảy qua gầm cầu -> water_waterfall; gỡ water_splash tĩnh)
    if (tex.waterStream) {
      const ws = new Sprite(tex.waterStream);
      ws.anchor.set(0.5, 0.5);
      ws.scale.set(162 / Math.max(1, tex.waterStream.width));
      ws.position.set(96, -8);
      ws.rotation = 0.42;
      ws.alpha = 0.92;
      ws.filters = [this.waterFilter];
      this.waterStreamSprite = ws;
      this.waterLayer.addChild(ws);
    }
    if (tex.waterWaterfall) {
      const wf = new Sprite(tex.waterWaterfall);
      wf.anchor.set(0.5, 0.08);
      wf.scale.set(116 / Math.max(1, tex.waterWaterfall.width));
      wf.position.set(-28, 122);
      wf.alpha = 0.94;
      wf.filters = [this.waterFilter];
      this.waterFallSprite = wf;
      this.waterLayer.addChild(wf);
    }
    // Khởi tạo hệ thống Particle sương/bọt trắng mờ ở chân thác (thay thế water_splash tĩnh)
    this.waterfallMist = Array.from({ length: 24 }, (_, i) => ({
      x: -24 + rand(-28, 28),
      y: 268 + rand(-10, 12),
      vx: rand(-26, 26),
      vy: rand(-24, -8),
      r: i % 3 === 0 ? rand(2.5, 4.5) : rand(10, 22),
      age: Math.random() * 1.6,
      max: rand(1.1, 1.9),
      isDrop: i % 3 === 0,
    }));

    // 6. Lớp Y-Sort: 5 Kỳ Quan Nguyên Tố + Cổng Thế Giới + Đài Lai Tạo + Cây & Tiểu Cảnh
    const placeBuilding = (t: Texture | null, x: number, y: number, targetW: number, onTap?: () => void, label?: string) => {
      if (!t) return null;
      const c = new Container();
      const s = new Sprite(t);
      s.anchor.set(0.5, 0.88);
      s.scale.set(targetW / Math.max(1, t.width));
      c.addChild(s);
      c.position.set(x, y);
      c.zIndex = y;
      if (onTap) {
        c.eventMode = 'static';
        c.cursor = 'pointer';
        c.on('pointertap', onTap);
      }
      if (label) {
        const lbl = new Text({
          text: label,
          style: { fontFamily: 'Baloo 2, Nunito, sans-serif', fontSize: 11, fontWeight: '800', fill: 0xfff6d6, stroke: { color: 0x2d1b0c, width: 3 } },
        });
        lbl.anchor.set(0.5);
        lbl.position.set(0, -s.height * 0.92);
        lbl.alpha = 0.92;
        c.addChild(lbl);
      }
      this.objects.addChild(c);
      return c;
    };

    // 5 Kỳ Quan Nguyên Tố (cân đối: dời Thổ khỏi cầu đá sang bãi cỏ trên-phải, lùi Thủy lên sát rìa cỏ trên)
    placeBuilding(tex.wonderMetal, -172, -112, 114);
    placeBuilding(tex.wonderWood, -242, 54, 122);
    placeBuilding(tex.wonderWater, 135, -124, 112);
    placeBuilding(tex.wonderFire, 262, 34, 118);
    placeBuilding(tex.wonderEarth, 228, -52, 116);

    // Đài Lai Tạo: thu nhỏ ~15% (148px) ngồi gọn trong lòng Bệ Rồng trái, không che 4 tượng rồng vàng
    placeBuilding(tex.breedingAltar, -322, -62, 148, () => this.cb.onBreedingAltar(), 'Đài Lai Tạo');

    // Cổng Thế Giới Rồng: dời ra chính giữa rìa trên của đảo (khu tàn tích cổng đá cũ) tạo bố cục đối xứng
    if (tex.worldGate) {
      const gateC = new Container();
      gateC.position.set(16, -150);
      gateC.zIndex = -150;

      this.portalPlane.clear();
      this.portalPlane.ellipse(0, -64, 32, 46).fill({ color: 0xffffff, alpha: 1 });
      this.portalPlane.filters = [this.portalFilter];
      this.portalPlane.blendMode = 'add';
      this.portalPlane.alpha = 0.88;

      const gateSp = new Sprite(tex.worldGate);
      gateSp.anchor.set(0.5, 0.88);
      gateSp.scale.set(168 / Math.max(1, tex.worldGate.width));

      gateC.addChild(this.portalPlane, gateSp, this.portalGlowG);
      gateC.eventMode = 'static';
      gateC.cursor = 'pointer';
      gateC.on('pointerover', () => { this.portalHovered = true; });
      gateC.on('pointerout', () => { this.portalHovered = false; });
      gateC.on('pointertap', () => this.cb.onPortal());
      this.objects.addChild(gateC);
    }

    // Cây & tiểu cảnh đung đưa nhẹ theo gió (Y-sorted)
    const props: { t: Texture | null; x: number; y: number; w: number; sway: number; lantern?: boolean }[] = [
      { t: tex.propSakura, x: -385, y: 12, w: 132, sway: 0.028 },
      { t: tex.propSakura, x: 370, y: -22, w: 118, sway: 0.025 },
      { t: tex.propTreeGreen, x: -85, y: -158, w: 112, sway: 0.022 },
      { t: tex.propTreeGreen, x: 185, y: 122, w: 122, sway: 0.024 },
      { t: tex.propRockRune, x: -135, y: 128, w: 84, sway: 0 },
      { t: tex.propRockRune, x: 182, y: -132, w: 78, sway: 0 },
      { t: tex.propLantern, x: -200, y: -16, w: 46, sway: 0.015, lantern: true },
      { t: tex.propLantern, x: 196, y: -44, w: 46, sway: 0.015, lantern: true },
    ];
    for (const p of props) {
      if (!p.t) continue;
      const s = new Sprite(p.t);
      s.anchor.set(0.5, 0.9);
      s.scale.set(p.w / Math.max(1, p.t.width));
      s.position.set(p.x, p.y);
      s.zIndex = p.y;
      this.objects.addChild(s);
      if (p.sway > 0) this.swayProps.push({ s, baseRot: 0, phase: rand(0, Math.PI * 2), amp: p.sway });
      if (p.lantern) this.lanternGlows.push({ x: p.x, y: p.y - 44, ph: rand(0, Math.PI * 2) });
    }

    this.layout();
  }

  private buildTerritoryVisual(
    id: TerritoryId,
    islTex: Texture | null,
    bridgeTex: Texture | null,
    fogTex: Texture | null,
    lockTex: Texture | null,
    cfg: { islandX: number; islandY: number; islandW: number; bridgeX: number; bridgeY: number; bridgeW: number; flipBridge: boolean; lockX: number; lockY: number },
  ) {
    if (!islTex || !bridgeTex || !fogTex || !lockTex) return;
    const bridge = new Sprite(bridgeTex);
    bridge.anchor.set(0.5, 0.5);
    const bsc = cfg.bridgeW / Math.max(1, bridgeTex.width);
    bridge.scale.set(cfg.flipBridge ? -bsc : bsc, bsc);
    bridge.position.set(cfg.bridgeX, cfg.bridgeY);

    const island = new Sprite(islTex);
    island.anchor.set(0.5, 0.5);
    island.scale.set(cfg.islandW / Math.max(1, islTex.width));
    island.position.set(cfg.islandX, cfg.islandY);

    const fog = new Sprite(fogTex);
    fog.anchor.set(0.5, 0.5);
    fog.scale.set((cfg.islandW * 1.28) / Math.max(1, fogTex.width));
    fog.position.set(cfg.islandX, cfg.islandY - 10);

    const lock = new Sprite(lockTex);
    lock.anchor.set(0.5, 0.85);
    lock.scale.set(84 / Math.max(1, lockTex.width));
    lock.position.set(cfg.lockX, cfg.lockY);
    lock.eventMode = 'static';
    lock.cursor = 'pointer';
    lock.on('pointertap', () => this.cb.onTerritoryLock(id));

    const burstG = new Graphics();
    burstG.blendMode = 'add';
    burstG.position.set(cfg.lockX, cfg.lockY - 30);

    this.subIslandsLayer.addChild(bridge, island, fog, lock, burstG);
    const unlocked = this.unlockedState[id];
    this.territories[id] = { id, island, bridge, fog, lock, unlockK: unlocked ? 1 : 0, burstG, burstT: 0 };
  }

  private buildStarfield() {
    const w = this.app.screen.width || 1280, h = this.app.screen.height || 720;
    let seed = 19;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    this.twinkleStars = Array.from({ length: 160 }, () => ({
      x: rnd() * w, y: rnd() * h * 0.72,
      r: 0.7 + rnd() * 1.6, ph: rnd() * Math.PI * 2, sp: 1.5 + rnd() * 3.0,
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

  // -------------------------------------------------------------- Input (Drag dragon / Pan / Zoom / Water Click)
  private onWheel(e: WheelEvent) {
    e.preventDefault();
    this.userZoom = clamp(this.userZoom + (e.deltaY > 0 ? -0.1 : 0.1), 0.48, 1.9);
    if (this.followUid) this.followUid = null;
  }

  private onDown(a: Actor, gx: number, gy: number) {
    this.panning = null;
    const p = this.objects.toLocal({ x: gx, y: gy });
    this.drag = { a, ox: a.x - p.x, oy: a.y - p.y, sx: gx, sy: gy, moved: false };
  }

  private onMove(gx: number, gy: number) {
    const w = this.app.screen.width, h = this.app.screen.height;
    this.par.tx = gx / Math.max(1, w) - 0.5;
    this.par.ty = gy / Math.max(1, h) - 0.5;

    if (this.panning) {
      const dx = gx - this.panning.sx, dy = gy - this.panning.sy;
      if (!this.panning.moved && Math.hypot(dx, dy) > 5) {
        this.panning.moved = true;
        this.followUid = null;
        this.app.canvas.style.cursor = 'grabbing';
      }
      if (this.panning.moved) {
        this.panX = clamp(this.panning.ox + dx, -660, 660);
        this.panY = clamp(this.panning.oy + dy, -380, 380);
      }
      return;
    }
    const d = this.drag;
    if (!d) return;
    if (!d.moved && Math.hypot(gx - d.sx, gy - d.sy) < 6) return;
    if (!d.moved) { d.moved = true; d.a.held = true; d.a.pending = null; this.app.canvas.style.cursor = 'grabbing'; }
    const p = this.objects.toLocal({ x: gx, y: gy });
    const c = clampIsland(p.x + d.ox, p.y + d.oy, 0.9);
    d.a.x = c.x; d.a.y = c.y;
  }

  private onUp() {
    if (this.panning) {
      const { moved, sx, sy } = this.panning;
      this.panning = null;
      this.app.canvas.style.cursor = '';
      if (!moved) {
        this.setSelected(null);
        this.cb.onSelect(null);
        const lp = this.objects.toLocal({ x: sx, y: sy });
        if (Math.hypot((lp.x - 65) / 110, (lp.y - 48) / 95) <= 1 || Math.hypot((lp.x + 25) / 70, (lp.y - 190) / 110) <= 1) {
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

  // -------------------------------------------------------------- Main 60 FPS Loop
  private update(dt: number) {
    this.t += dt;
    const w = this.app.screen.width, h = this.app.screen.height;

    const nt = !this.genesis && this.weather === 'moon' ? 1 : 0;
    const st = !this.genesis && this.weather === 'storm' ? 1 : 0;
    this.nightK = lerp(this.nightK, nt, 1 - Math.exp(-dt * 1.6));
    this.stormK = lerp(this.stormK, st, 1 - Math.exp(-dt * 1.6));
    this.genesisK = lerp(this.genesisK, this.genesis ? 1 : 0, 1 - Math.exp(-dt * 1.1));
    const gk = this.genesisK;

    // 1. Nền bầu trời ban ngày mặc định; chuyển Ngân Hà khi hội đủ 5 Long Đế
    this.astralOverlay.clear();
    if (gk > 0.01) {
      this.astralOverlay.rect(0, 0, w, h).fill({ color: 0x0b0528, alpha: 0.78 * gk });
    }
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

    // 2. Parallax clouds
    this.par.x = lerp(this.par.x, this.par.tx, 1 - Math.exp(-dt * 3));
    this.par.y = lerp(this.par.y, this.par.ty, 1 - Math.exp(-dt * 3));
    this.cloudBack.x = -this.par.x * 24; this.cloudBack.y = -this.par.y * 10;
    this.cloudFront.x = -this.par.x * 65; this.cloudFront.y = -this.par.y * 24;
    const cloudTint = lerpColor(lerpColor(0xffffff, 0x99a8d8, this.nightK), 0x828c9c, this.stormK);
    for (const c of this.clouds) {
      c.s.x += c.speed * (1 + this.stormK * 0.7) * dt;
      c.s.tint = gk > 0.3 ? lerpColor(cloudTint, 0x5c4a8a, gk) : cloudTint;
      if (c.s.x > w + 280) c.s.x = -280;
    }

    // 3. Camera Pan / Zoom / Follow & Nhịp bồng bềnh ±3px của Đảo Mây (thấy rõ mây mù & Bia Phong Ấn 2 bên)
    const baseS = Math.min(w / 1320, h / 820);
    const followActor = this.followUid ? this.actors.get(this.followUid) : null;
    this.camZoom = lerp(this.camZoom, followActor ? 1.38 : this.userZoom, 1 - Math.exp(-dt * 5));
    const s = baseS * this.camZoom;
    this.world.scale.set(s);
    const targetOffX = followActor ? -followActor.x * s : this.panX;
    const targetOffY = followActor ? -(followActor.y - followActor.z * 0.45) * s : this.panY;
    this.camOffX = lerp(this.camOffX, targetOffX, 1 - Math.exp(-dt * 5));
    this.camOffY = lerp(this.camOffY, targetOffY, 1 - Math.exp(-dt * 5));
    this.world.x = w / 2 + this.camOffX - this.par.x * 12;
    this.world.y = h * 0.54 + this.camOffY - this.par.y * 7;
    this.island.y = Math.sin(this.t * 0.9) * 3; // bồng bềnh ±3px

    // 4. Cập nhật 2 Đảo Mở Rộng & hiệu ứng vỡ khóa / tan mây
    (['sanctuary', 'meadow'] as TerritoryId[]).forEach((id, idx) => {
      const tv = this.territories[id];
      if (!tv) return;
      const target = this.unlockedState[id] ? 1 : 0;
      tv.unlockK = lerp(tv.unlockK, target, 1 - Math.exp(-dt * 2.2));
      const uk = tv.unlockK;
      const bob = Math.sin(this.t * 0.85 + idx * 1.9) * 3.5;
      tv.island.y = (id === 'sanctuary' ? -205 : -200) + bob;
      tv.fog.y = tv.island.y - 10;
      tv.fog.alpha = Math.max(0, (1 - uk) * 0.92);
      tv.fog.visible = tv.fog.alpha > 0.02;
      tv.lock.alpha = Math.max(0, 1 - uk * 1.4);
      tv.lock.visible = tv.lock.alpha > 0.02;
      tv.lock.scale.set((84 / Math.max(1, tv.lock.texture.width)) * (1 + Math.sin(this.t * 2.5 + idx) * 0.035));
      tv.bridge.alpha = 0.42 + uk * 0.58;
      tv.island.tint = lerpColor(0x98a4b8, 0xffffff, uk);
      tv.burstG.clear();
      if (tv.burstT > 0) {
        tv.burstT = Math.max(0, tv.burstT - dt * 1.1);
        const p = 1 - tv.burstT;
        tv.burstG.circle(0, 0, 24 + p * 165).stroke({ width: 5 * tv.burstT, color: 0xffe48a, alpha: tv.burstT });
        tv.burstG.circle(0, 0, 16 + p * 110).fill({ color: 0x9ef0ff, alpha: tv.burstT * 0.3 });
      }
    });

    // 5. Lớp nước động & Particle sương/bọt trắng mờ ở chân thác + Portal Vortex
    this.waterFilter.time = this.t;
    this.waterFilter.astral = gk;
    this.waterFilter.setReflectTintHex(gk > 0.3 ? 0x9e82ff : this.nightK > 0.4 ? 0x9cc8ff : 0xffe8a6);
    this.drawWaterFoamAndLanterns(dt);

    this.portalHoverK = lerp(this.portalHoverK, this.portalHovered ? 1 : 0, 1 - Math.exp(-dt * 9));
    this.portalFilter.time = this.t;
    this.portalFilter.swirl = lerp(3.8, 5.8, this.portalHoverK);
    this.portalFilter.intensity = (0.75 + gk * 0.3) * (1 + this.portalHoverK * 0.35);

    // 6. Cây đung đưa theo gió
    const windMul = 1 + this.stormK * 1.4;
    for (const p of this.swayProps) {
      p.s.rotation = p.baseRot + Math.sin(this.t * 1.5 * windMul + p.phase) * p.amp * windMul;
    }

    // 7. Đàn rồng (hành vi + tách khoảng cách không chồng nhau)
    const envTint = gk > 0.35 ? lerpColor(0xffffff, 0xd8e4ff, gk) : this.nightK > 0.3 ? lerpColor(0xffffff, 0xbecbf0, this.nightK) : 0xffffff;
    if (this.mainIslandSprite) this.mainIslandSprite.tint = envTint;

    const actorList = [...this.actors.values()];
    for (const a of actorList) {
      a.update(dt, this.weather);
      if (!a.held) {
        const safe = avoidObstacles(a.x, a.y);
        a.x = lerp(a.x, safe.x, 1 - Math.exp(-dt * 10));
        a.y = lerp(a.y, safe.y, 1 - Math.exp(-dt * 10));
      }
    }
    for (let i = 0; i < actorList.length; i++) {
      for (let j = i + 1; j < actorList.length; j++) {
        const A = actorList[i], B = actorList[j];
        if (A.held || B.held) continue;
        const dx = A.x - B.x, dy = A.y - B.y, d = Math.hypot(dx, dy);
        if (d < MIN_SEPARATION) {
          const nx = d > 0.01 ? dx / d : Math.cos(i * 1.7 + j);
          const ny = d > 0.01 ? dy / d : Math.sin(i * 1.7 + j);
          const push = (MIN_SEPARATION - d) * 2.2 * dt;
          const pA = clampIsland(A.x + nx * push * 0.5, A.y + ny * push * 0.5, 0.88);
          const pB = clampIsland(B.x - nx * push * 0.5, B.y - ny * push * 0.5, 0.88);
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
    this.updateFloatingLabels(dt);
  }

  private drawWaterFoamAndLanterns(dt: number) {
    const g = this.streamFxG;
    g.clear();
    const t = this.t;
    // Vệt bọt trắng mềm dọc thác đổ xuống vách đá
    for (let i = 0; i < 8; i++) {
      const ph = (t * 0.85 + i / 8) % 1;
      const x = -48 + (i % 4) * 14 + Math.sin(t * 2.2 + i) * 3;
      const y = 132 + ph * 135;
      g.moveTo(x, y).lineTo(x + 2, y + 14).stroke({ width: 2.2, color: 0xf4fcff, alpha: Math.sin(ph * Math.PI) * 0.45, cap: 'round' });
    }
    // Particle sương/bọt trắng mờ bay tản ra và tan dần (alpha -> 0) ở chân thác
    for (const m of this.waterfallMist) {
      m.age += dt;
      if (m.age >= m.max) {
        m.age = 0;
        m.x = -26 + rand(-26, 26);
        m.y = 266 + rand(-8, 10);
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
        g.ellipse(m.x, m.y, rad * 1.35, rad * 0.78).fill({ color: 0xf2fbff, alpha: fade * 0.26 });
      }
    }
    // Ánh sáng ấm từ lồng đèn & hào quang dịu 5 Kỳ Quan
    const ag = this.ambientGlowG;
    ag.clear();
    const glowBoost = 1 + this.nightK * 0.9 + this.genesisK * 0.6;
    for (const l of this.lanternGlows) {
      const p = 0.78 + Math.sin(t * 3.1 + l.ph) * 0.22;
      ag.circle(l.x, l.y, 26 * p).fill({ color: 0xffd26a, alpha: 0.16 * glowBoost * p });
      ag.circle(l.x, l.y, 10 * p).fill({ color: 0xfff6c8, alpha: 0.32 * glowBoost * p });
    }
    for (const z of ZONES) {
      const col = ELEMENT_INFO[z.el].color;
      for (let i = 0; i < 4; i++) {
        const ph = (t * 0.28 + i * 0.25 + z.x * 0.01) % 1;
        const px = z.x + Math.sin(t * 1.4 + i * 2.1) * 28;
        const py = z.y - ph * 58;
        ag.circle(px, py, 2.2).fill({ color: i % 2 ? 0xffffff : col, alpha: Math.sin(ph * Math.PI) * 0.55 * glowBoost });
      }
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

  private updateFloatingLabels(dt: number) {
    for (let i = this.floatingLabels.length - 1; i >= 0; i--) {
      const fl = this.floatingLabels[i];
      fl.age += dt;
      if (fl.age >= fl.max) { fl.text.destroy(); this.floatingLabels.splice(i, 1); continue; }
      const u = fl.age / fl.max;
      fl.text.alpha = clamp(u / 0.16, 0, 1) * clamp((1 - u) / 0.35, 0, 1);
      fl.text.y = fl.startY - u * 30;
    }
  }

  private updateProduction(dt: number) {
    for (const a of this.actors.values()) {
      if (a.inst.stage === 'baby') continue; // GDD v5.3 Mục 4.3: Baby không sản sinh Tinh Hoa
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
