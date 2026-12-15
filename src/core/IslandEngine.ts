// Động cơ Quần Đảo Trôi Nổi (PixiJS v8): đảo 2.5D, mây parallax, suối, 5 khu khí hậu,
// rồng tự do đi dạo / bay / ngủ, biến đổi địa hình khi nghỉ, hiệu ứng Tương Sinh.
import { Application, Container, Graphics, MeshPlane, Rectangle, Sprite, Text, type Texture } from 'pixi.js';
import {
  ELEMENT_INFO, LORD_IDS, SPECIES, TIER_INFO, isSinh,
  type DragonInstance, type Element, type Tier,
} from '../data/dragons';
import { drawDragon, type DragonState } from '../renderer/dragonArt';
import {
  ENV_ASSETS, getCachedTexture, loadIslandCutoutTexture, loadParallaxCloudTextures, loadTextureSafe,
} from '../renderer/assetLoader';
import { CosmicNebulaFilter, PortalVortexFilter, WaterFlowFilter } from '../renderer/envShaders';
import type { CosmicWeather, Weather } from '../store/gameStore';

export interface IslandCallbacks {
  onPortal: () => void;
  onEssence: (el: Element, n: number) => void;
  onSelect: (uid: string | null) => void;
  onLinks: (links: LinkInfo[]) => void;
}
export interface LinkInfo { a: string; b: string; from: Element; to: Element }

const RX = 485, RY = 200;
const MIN_SEPARATION = 110;
const streamX = (y: number) => Math.sin(y / 46) * 24;

/** Phân cấp kích thước rõ ràng: Rồng Bậc 1 (Basic) = 60% so với Ngũ Đại Long Thần (Bậc 6) */
const TIER_SCALE: Record<Tier, number> = {
  basic: 0.6,
  elite: 0.68,
  rare: 0.76,
  ancient: 0.85,
  epic: 0.92,
  legendary: 1.0,
};

interface Zone { el: Element; name: string; x: number; y: number; r: number; food: { x: number; y: number }; color: number }
/** 5 khu vực khớp bố cục thật của main_floating_island.png */
const ZONES: Zone[] = [
  { el: 'kim', name: 'Mỏ Kim Quặng', x: -210, y: -70, r: 120, food: { x: -195, y: -45 }, color: 0xc9d3dd },
  { el: 'moc', name: 'Rừng Thanh Mộc', x: -125, y: 75, r: 120, food: { x: -110, y: 90 }, color: 0x5fc25a },
  { el: 'thuy', name: 'Hồ Nguồn Thủy', x: -55, y: -72, r: 95, food: { x: -45, y: -35 }, color: 0x3fa7e8 },
  { el: 'hoa', name: 'Đồi Hỏa Diệm', x: 245, y: 20, r: 120, food: { x: 225, y: 40 }, color: 0xf0642d },
  { el: 'tho', name: 'Cao Nguyên Hoàng Thổ', x: 45, y: 92, r: 120, food: { x: 55, y: 100 }, color: 0xd7a53f },
];
const zoneOf = (el: Element) => ZONES.find((z) => z.el === el)!;

/** Tâm dòng suối uốn lượn từ Hồ Nguồn Thủy tới miệng thác lớn trên main_floating_island.png */
const STREAM_PTS: [number, number][] = [
  [-60, -82], [-18, -56], [-4, -30], [-28, 0], [16, 26], [96, 46], [162, 76], [218, 122],
];

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number) {
  const dx = x2 - x1, dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.0001) return Math.hypot(px - x1, py - y1);
  const u = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + u * dx), py - (y1 + u * dy));
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
function lerpColor(a: number, b: number, k: number) {
  const r = lerp((a >> 16) & 255, (b >> 16) & 255, k);
  const g = lerp((a >> 8) & 255, (b >> 8) & 255, k);
  const bl = lerp(a & 255, b & 255, k);
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
}
function clampIsland(x: number, y: number, k = 0.88) {
  const nx = x / (RX * k), ny = y / (RY * k);
  const d = Math.hypot(nx, ny);
  return d > 1 ? { x: x / d, y: y / d } : { x, y };
}
function randomIn(z: Zone) {
  const a = rand(0, Math.PI * 2), r = Math.sqrt(Math.random()) * z.r * 0.7;
  return clampIsland(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r * 0.6);
}

// ------------------------------------------------------------------ hiệu ứng địa hình
type FxKind = 'ice' | 'moss' | 'crystal' | 'ember' | 'bloom';
interface TerrainFx {
  x: number; y: number; kind: FxKind; owner: string; grow: number;
  seeds: { ox: number; oy: number; r: number }[];
  fromLink?: boolean;
}
const FX_OF_ELEMENT: Record<Element, FxKind> = { thuy: 'ice', moc: 'moss', kim: 'crystal', hoa: 'ember', tho: 'bloom' };

// ------------------------------------------------------------------ Actor rồng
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
  facing = -1; // -1 = trái (mặc định sprite 3/4 hướng trái), +1 = phải
  tilt = 0;
  phase = rand(0, 10);
  t = rand(0, 100);
  pending: 'eat' | 'sleep' | null = null;
  flyStage: 'up' | 'cruise' | 'down' = 'up';
  sleepT = 0;
  fxMade = false;
  linked = 0;
  speciesScale: number;

  constructor(public inst: DragonInstance) {
    const sp = SPECIES[inst.speciesId];
    this.speciesScale = TIER_SCALE[sp.tier];
    this.glow.blendMode = 'add';
    this.body.addChild(this.art, this.glow);
    this.zzz = new Text({ text: 'z Z', style: { fontFamily: 'Baloo 2, Nunito, sans-serif', fontSize: 16, fontWeight: '800', fill: 0xffffff, stroke: { color: 0x3a5a8a, width: 4 } } });
    this.zzz.anchor.set(0.5);
    this.zzz.visible = false;

    // Bảng tên + Cấp độ + Bậc hiếm khi rê chuột vào rồng
    this.hoverTxt = new Text({
      text: '',
      style: { fontFamily: 'Baloo 2, Nunito, sans-serif', fontSize: 12, fontWeight: '800', fill: 0x3b2410 },
    });
    this.hoverTxt.anchor.set(0.5);
    this.hoverTag.addChild(this.hoverBg, this.hoverTxt);
    this.hoverTag.visible = false;
    this.hoverTag.eventMode = 'none';

    // Bong bóng cảm xúc (trái tim / nốt nhạc khi Tương Sinh, đùi gà / lá cây khi ăn)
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
    this.c.hitArea = new Rectangle(-34, -72, 74, 82);
    this.body.scale.set(this.speciesScale);
    this.x = rand(-200, 200);
    this.y = rand(-80, 80);
    const p = clampIsland(this.x, this.y);
    this.x = p.x; this.y = p.y;
  }

  get sp() { return SPECIES[this.inst.speciesId]; }

  /** Phân hóa 3 hồ sơ chuyển động theo hình thái sinh vật: Bay/Bơi ('glide'), 2 chân nhanh nhẹn ('biped'), 4 chân đầm chắc ('quadruped') */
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
    const p = clampIsland(x, y, 0.92);
    this.tx = p.x; this.ty = p.y;
    this.state = state;
    this.pending = pending;
    this.flyStage = 'up';
  }

  pickNext(weather: Weather) {
    const night = weather === 'moon', storm = weather === 'storm', sunny = weather === 'sunny';
    const opts: [string, number][] = [
      ['walk', 30], ['run', sunny ? 18 : 7], ['fly', storm ? 2 : sunny ? 16 : 9],
      ['eat', 14], ['sleep', night ? 38 : storm ? 18 : 8], ['idle', 10],
    ];
    let total = 0; for (const o of opts) total += o[1];
    let r = Math.random() * total;
    let choice = 'idle';
    for (const [k, w] of opts) { r -= w; if (r <= 0) { choice = k; break; } }
    const els = this.sp.elements;
    const own = zoneOf(els[Math.floor(Math.random() * els.length)]);
    switch (choice) {
      case 'walk': this.go(rand(-RX * 0.88, RX * 0.88), rand(-RY * 0.78, RY * 0.78), 'walk'); break;
      case 'run': this.go(rand(-RX * 0.88, RX * 0.88), rand(-RY * 0.78, RY * 0.78), 'run'); break;
      case 'fly': this.go(rand(-RX * 0.9, RX * 0.9), rand(-RY * 0.8, RY * 0.8), 'fly'); break;
      case 'eat': this.go(own.food.x + rand(-24, 24), own.food.y + rand(8, 24), 'walk', 'eat'); break;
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
          const sp = (this.state === 'run' ? 112 : 40) * (0.8 + (this.sp.attack.speed / 60) * 0.3);
          this.phase += dt * (this.state === 'run' ? 14 : 8);
          if (this.moveToward(dt, sp)) this.arrive();
          break;
        }
        case 'fly': {
          if (this.flyStage === 'up') {
            zTarget = 76;
            if (this.z > 70) this.flyStage = 'cruise';
          } else if (this.flyStage === 'cruise') {
            zTarget = 76 + Math.sin(this.t * 2) * 7;
            if (this.moveToward(dt, 125)) this.flyStage = 'down';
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
          if (this.timer <= 0) { this.state = 'idle'; this.timer = rand(1, 3); this.sleepT = 0; this.fxMade = false; }
          break;
      }
    }
    this.z = lerp(this.z, zTarget, 1 - Math.exp(-dt * (this.held ? 14 : 5)));
    if (this.z < 0.2 && zTarget === 0) this.z = 0;
  }

  arrive() {
    if (this.pending === 'eat') { this.state = 'eat'; this.timer = rand(4, 6.5); }
    else if (this.pending === 'sleep') { this.state = 'sleep'; this.timer = rand(14, 22); this.sleepT = 0; this.fxMade = false; }
    else { this.state = 'idle'; this.timer = rand(1, 3.5); }
    this.pending = null;
  }

  syncSprite() {
    const sp = this.sp;
    const url = sp.sprites ? (this.inst.stage === 'baby' ? sp.sprites.baby : sp.sprites.adult) : '';
    if (!url) {
      if (this.mesh) { this.mesh.visible = false; }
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
    const mesh = new MeshPlane({ texture: tex, verticesX: 12, verticesY: 12 });
    mesh.pivot.set(tex.width * 0.5, tex.height * 0.88);
    const posBuf = mesh.geometry.getBuffer('aPosition');
    this.meshBase = new Float32Array(posBuf.data as Float32Array);
    this.meshW = Math.max(1, tex.width);
    this.meshH = Math.max(1, tex.height);
    this.mesh = mesh;
    this.body.addChild(mesh);
    this.art.visible = false;
  }

  /** Biến dạng lưới mềm 12×12 (PIXI.MeshPlane) phân hóa rõ theo 3 hình thái sinh vật: Bay/Bơi, 2 Chân, 4 Chân */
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

    const wingFreq = profile === 'glide'
      ? (flying ? 6.4 : 2.1)
      : profile === 'biped'
        ? (flying ? 10.5 : 3.2)
        : (flying ? 8.2 : 1.9);
    const tailFreq = profile === 'biped'
      ? (moving ? 11.5 : flying ? 8.2 : 4.2)
      : profile === 'glide'
        ? (flying ? 4.4 : moving ? 5.2 : 2.4)
        : (flying ? 5.6 : moving ? 5.8 : 2.2);

    for (let i = 0; i < data.length; i += 2) {
      const bx = base[i];
      const by = base[i + 1];
      const u = bx / w; // 0 = đầu (hướng trái), 1 = đuôi (phải)
      const v = by / h; // 0 = đỉnh cánh/lưng, 1 = chân

      let dx = 0;
      let dy = 0;

      // 1. Nhịp thở phồng ngực mềm quanh tâm thân (u≈0.44, v≈0.55)
      const cx = u - 0.44, cy = v - 0.55;
      const chestMask = Math.max(0, 1 - (cx * cx * 5 + cy * cy * 5));
      dx += cx * breath * ampScale * 2.2 * chestMask;
      dy += cy * breath * ampScale * 2.6 * chestMask;

      // 1b. Hệ Bay/Bơi: uốn lượn toàn thân theo sóng sin mượt mà
      if (profile === 'glide' && !sleeping) {
        const bodyWave = Math.sin(t * (flying ? 3.2 : 2.3) - u * 4.4) * (flying ? 2.1 : 1.15);
        dy += bodyWave * ampScale * (0.35 + 0.65 * Math.sin(u * Math.PI));
      }

      // 2. Sóng vỗ cánh ở vùng lưng/cánh trên (v < 0.58)
      if (v < 0.58) {
        const wingMask = (0.58 - v) / 0.58;
        const flapAmp = profile === 'glide'
          ? (flying ? 4.0 : 1.05)
          : profile === 'quadruped'
            ? (flying ? 2.8 : vis === 'idle' ? 0.85 : 0.42)
            : (flying ? 3.1 : 0.55);
        const flap = Math.sin(t * wingFreq - u * 3.0) * flapAmp;
        dy += flap * ampScale * wingMask;
        dx += Math.cos(t * wingFreq - u * 2.4) * (flapAmp * 0.34) * ampScale * wingMask;
      }

      // 3. Uốn lượn đuôi sóng sin ở nửa phải (u > 0.56)
      if (u > 0.56) {
        const tailMask = (u - 0.56) / 0.44;
        const tailAmp = profile === 'biped'
          ? (moving ? 3.4 : flying ? 2.6 : 1.8)
          : profile === 'glide'
            ? (flying ? 2.9 : moving ? 2.8 : 1.8)
            : (flying ? 2.1 : moving ? 1.7 : 1.05);
        const tailPhase = profile === 'biped' && moving ? this.phase * 1.15 : t * tailFreq;
        const sway = Math.sin(tailPhase - u * 5.2) * tailAmp;
        dy += sway * ampScale * tailMask * tailMask;
        dx += Math.cos(tailPhase - u * 4.0) * 0.6 * ampScale * tailMask;
      }

      // 4. Đầu/cổ gật theo hồ sơ loài hoặc cúi ăn/ngủ
      if (u < 0.36) {
        const headMask = (0.36 - u) / 0.36;
        if (eating) {
          dy += (2.8 + Math.abs(Math.sin(t * 6)) * 2.2) * ampScale * headMask;
        } else if (sleeping) {
          dy += 2.6 * ampScale * headMask;
        } else if (profile === 'quadruped' && moving) {
          dy += Math.sin(this.phase) * 1.35 * ampScale * headMask;
        } else if (profile === 'biped' && moving) {
          dy += Math.sin(this.phase * 2) * 1.1 * ampScale * headMask;
          dx -= 0.7 * ampScale * headMask;
        } else {
          dy += Math.sin(t * 2.2 + 0.8) * 0.9 * ampScale * headMask;
        }
      }

      // 5. Trạng thái ngủ hơi xẹp nhẹ xuống mặt cỏ
      if (sleeping) {
        dy += (1 - v) * 2.2 * ampScale;
      }

      data[i] = bx + dx;
      data[i + 1] = by + dy;
    }
    posBuf.update();
  }

  triggerFeed() {
    this.state = 'eat';
    this.timer = 4.5;
    this.sparkT = 1.4;
  }

  /** Hoạt ảnh phản hồi khi người chơi click vào rồng: nhảy nảy người + sóng nguyên tố + hạt tinh hoa */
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

    // Nghiêng người mượt theo vận tốc ngang vx & hồ sơ sinh vật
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

    // Nhảy nảy đàn hồi khi click
    let bounceY = 0;
    let bounceSquash = 0;
    if (this.bounceT > 0) {
      this.bounceT = Math.max(0, this.bounceT - 0.028);
      bounceY = Math.sin(this.bounceT * Math.PI) * 26;
      bounceSquash = this.bounceT < 0.25 ? Math.sin((this.bounceT / 0.25) * Math.PI) * 0.08 : 0;
    }

    if (usingMesh && this.mesh) {
      this.deformMesh(vis);
      this.glow.clear();
      const moving = vis === 'walk' || vis === 'run';
      let bob = 0;
      let gaitSquash = 0;
      if (profile === 'glide') {
        bob = vis === 'fly'
          ? Math.sin(this.t * 2.8) * 8.5
          : moving
            ? 2.5 + Math.sin(this.t * 3.6) * 3.8
            : vis === 'idle'
              ? Math.sin(this.t * 2.2) * 2.2
              : 0;
      } else if (profile === 'biped') {
        if (moving) {
          const hop = Math.abs(Math.sin(this.phase));
          bob = hop * (vis === 'run' ? 11.5 : 6.8);
          // Squash khi chạm đất (hop≈0), stretch khi bật lên (hop≈1)
          gaitSquash = (0.45 - hop) * (vis === 'run' ? 0.14 : 0.08);
        } else if (vis === 'fly') {
          bob = Math.sin(this.t * 5.2) * 5.5;
        }
      } else {
        // Hệ 4 chân đầm chắc: bước đi thấp, chắc chắn
        bob = moving
          ? Math.abs(Math.sin(this.phase)) * (vis === 'run' ? 3.2 : 1.8)
          : vis === 'fly'
            ? Math.sin(this.t * 4.4) * 5.0
            : 0;
      }
      const totalSquash = bounceSquash + gaitSquash;
      const baseH = this.inst.stage === 'baby' ? 105 : 165;
      const baseS = baseH / Math.max(1, this.meshH);
      this.mesh.scale.set(baseS * (1 + totalSquash), baseS * (1 - totalSquash));
      this.mesh.y = -bob + (vis === 'sleep' ? 6 : 0);
      this.mesh.tint = envTint;

      // Ánh sáng viền (Rim Glow) hòa nhập với vùng nguyên tố & không gian Ngân Hà
      const elCol = ELEMENT_INFO[this.sp.elements[0]].color;
      const rimCol = isAstral ? lerpColor(elCol, 0xa89cff, 0.45) : elCol;
      const pulse = 0.65 + Math.sin(this.t * 2.2) * 0.2;
      this.glow.ellipse(0, -48, 52, 42).fill({ color: rimCol, alpha: (isAstral ? 0.12 : 0.06) * pulse });
      if (this.sp.aura) {
        this.glow.circle(0, -44, 62).fill({ color: this.sp.aura, alpha: 0.1 * pulse });
        this.glow.ellipse(0, -2, 48, 12).stroke({ width: 2, color: this.sp.aura, alpha: 0.45 * pulse });
      }
    } else {
      drawDragon(this.art, this.glow, this.sp, { t: this.t, state: vis, walkPhase: this.phase });
      this.art.tint = envTint;
    }
    this.c.x = this.x; this.c.y = this.y;
    this.c.zIndex = this.y;
    // Sprite gốc hướng TRÁI (3/4 left-facing): đi phải (facing > 0) -> lật gương (-sc); đi trái (facing < 0) -> giữ (+sc).
    const flipX = usingMesh ? (this.facing > 0 ? -1 : 1) : (this.facing > 0 ? 1 : -1);
    this.body.scale.x = flipX * Math.abs(sc);
    this.body.scale.y = Math.abs(sc);
    this.body.y = -(this.z + bounceY);
    this.body.rotation = this.tilt;
    // bóng tiếp xúc co giãn theo độ cao bay + độ nảy
    const height = clamp((this.z + bounceY) / 90, 0, 1);
    const breath = Math.sin(this.t * 2.2) * 0.03;
    const sleeping = this.state === 'sleep' && !this.held;
    const w = (sleeping ? 40 : 31) * sc * (1 - height * 0.45) * (1 + breath);
    this.shadow.clear();
    this.shadow.ellipse(0, 1, w * 1.15, w * 0.3).fill({ color: 0x000000, alpha: 0.12 * (1 - height * 0.6) });
    this.shadow.ellipse(0, 1, w * 0.8, w * 0.2).fill({ color: 0x000000, alpha: 0.22 * (1 - height * 0.7) });
    this.ring.clear();
    if (selected) {
      this.ring.ellipse(0, 2, 46 * sc, 15 * sc).stroke({ width: 3, color: 0xffd04a, alpha: 0.9 });
    }
    // Vòng sóng nguyên tố lan tỏa dưới chân + bắn hạt tinh hoa nhỏ khi click/cho ăn
    this.sparkG.clear();
    const elCol = ELEMENT_INFO[this.sp.elements[0]].color;
    if (this.bounceT > 0) {
      const rp = 1 - this.bounceT;
      this.sparkG.ellipse(0, 2, (22 + rp * 64) * sc, (8 + rp * 24) * sc)
        .stroke({ width: 3 * (1 - rp), color: elCol, alpha: 0.85 * (1 - rp) });
    }
    if (this.sparkT > 0) {
      this.sparkT = Math.max(0, this.sparkT - 0.018);
      const a = Math.min(1, this.sparkT);
      for (let i = 0; i < 9; i++) {
        const ang = (i / 9) * Math.PI * 2 + this.t * 3.2;
        const r = 18 + (1.3 - this.sparkT) * 34;
        this.sparkG.circle(Math.cos(ang) * r, -32 + Math.sin(ang) * r * 0.55 - (1.3 - this.sparkT) * 24, 3.2 * a)
          .fill({ color: i % 2 ? 0xffffff : elCol, alpha: a });
      }
    }
    this.zzz.visible = sleeping;
    if (sleeping) {
      const k = (this.t * 0.6) % 1;
      this.zzz.position.set(26 * this.facing + Math.sin(this.t * 2) * 4, -48 - k * 28);
      this.zzz.alpha = 1 - k;
      this.zzz.scale.set(0.7 + k * 0.5);
    }

    // Bong bóng cảm xúc (Emote Bubble) theo trạng thái: ăn -> đùi gà/lá cây, Tương Sinh -> trái tim/nốt nhạc
    const headY = -(this.z + bounceY) - (this.inst.stage === 'baby' ? 78 : 112) * sc;
    if (!sleeping && !this.held) {
      if (this.emoteT > 0) {
        this.emoteT = Math.max(0, this.emoteT - dt);
        const u = 1 - this.emoteT / this.emoteMax;
        const fade = Math.min(1, u / 0.18) * Math.min(1, (1 - u) / 0.28);
        this.emoteC.visible = fade > 0.02;
        this.emoteC.alpha = fade;
        this.emoteC.position.set(16 * this.facing, headY - 8 - u * 16);
        this.emoteC.scale.set(0.85 + Math.sin(Math.min(1, u * 3) * Math.PI * 0.5) * 0.18);
      } else {
        this.emoteC.visible = false;
        this.nextEmote -= dt;
        if (this.nextEmote <= 0) {
          let sym = '';
          if (this.state === 'eat') {
            sym = this.sp.elements.includes('moc') ? '🌿' : '🍗';
            this.nextEmote = rand(2.6, 4.2);
          } else if (this.linked > 0) {
            sym = Math.random() < 0.55 ? '💖' : '♪';
            this.nextEmote = rand(4.5, 8.5);
          } else {
            this.nextEmote = rand(4.0, 7.5);
          }
          if (sym) {
            this.emoteTxt.text = sym;
            this.emoteBg.clear();
            this.emoteBg.roundRect(-14, -12, 28, 22, 10)
              .fill({ color: 0xfff8e6, alpha: 0.92 })
              .stroke({ width: 1.6, color: 0x8a5a2e, alpha: 0.85 });
            this.emoteBg.poly([-4, 10, 0, 15, 4, 10]).fill({ color: 0xfff8e6, alpha: 0.92 });
            this.emoteMax = 2.1;
            this.emoteT = this.emoteMax;
          }
        }
      }
    } else {
      this.emoteC.visible = false;
    }

    // Bảng tên nhỏ + Cấp độ + Bậc hiếm khi hover chuột lên rồng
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
          .fill({ color: 0xfbf0d4, alpha: 0.95 })
          .stroke({ width: 2, color: tierInfo.color, alpha: 0.95 });
      }
      this.hoverTag.alpha = this.hoverK;
      this.hoverTag.position.set(0, headY - 14 - (1 - this.hoverK) * 6);
      this.hoverTag.scale.set(0.92 + this.hoverK * 0.08);
    }
  }
}

// ------------------------------------------------------------------ Engine
interface Cloud { s: Sprite; speed: number; layer: number }

export class IslandEngine {
  private app!: Application;
  private host!: HTMLElement;
  private destroyed = false;
  private ready = false;
  private world = new Container();
  private island = new Container();
  private procIslandBase = new Container();
  private objects = new Container();
  private streamG = new Graphics();
  private fxG = new Graphics();
  private fxGlow = new Graphics();
  private linkG = new Graphics();
  private fallG = new Graphics();
  private skySprite: Sprite | null = null;
  private astralSprite: Sprite | null = null;
  private islandSprite: Sprite | null = null;
  private waterLayer = new Container();
  private waterSprite: Sprite | null = null;
  private waterMask = new Graphics();
  private waterFilter = new WaterFlowFilter();
  private nebulaFilter = new CosmicNebulaFilter();
  private portalFilter = new PortalVortexFilter();
  private portalPlane = new Graphics();
  private portalLabel: Text | null = null;
  private portalLabelGlow = new Graphics();
  private portalHovered = false;
  private portalHoverK = 0;
  private portalDust: { angle: number; dist: number; maxDist: number; speed: number; size: number; col: number }[] = [];
  private rimGlowG = new Graphics();
  private islandLightG = new Graphics();
  private zoneHoverG = new Graphics();
  private hoveredZone: Element | null = null;
  private zoneHoverK: Record<Element, number> = { kim: 0, moc: 0, thuy: 0, hoa: 0, tho: 0 };
  private zoneEssencePhase: Record<Element, number> = { kim: 0, moc: 0, thuy: 0, hoa: 0, tho: 0 };
  private cloudShadowLayer = new Container();
  private cloudShadowMask = new Graphics();
  private cloudShadowMaskSprite: Sprite | null = null;
  private cloudShadows: { g: Graphics; x: number; y: number; speed: number; rx: number; ry: number }[] = [];
  private clickFxG = new Graphics();
  private clickFxGlow = new Graphics();
  private zoneLabelLayer = new Container();
  private waterSplashes: {
    x: number; y: number; age: number; max: number;
    drops: { x: number; y: number; vx: number; vy: number; r: number; col: number }[];
  }[] = [];
  private zoneBursts: {
    x: number; y: number; col: number; age: number; max: number;
    particles: { x: number; y: number; vx: number; vy: number; r: number; col: number }[];
  }[] = [];
  private floatingLabels: { text: Text; startY: number; age: number; max: number }[] = [];
  private floatingEssences: {
    c: Container; x: number; y: number; vx: number; vy: number; age: number; max: number;
  }[] = [];
  private curRimColor = 0xffdf8a;
  private curIslandTint = 0xfffaf0;
  private curWaterReflect = 0xffe8a6;
  private bgLayer = new Container();
  private skyG = new Graphics();
  private sunRaysG = new Graphics();
  private envFxG = new Graphics();
  private envFxGlow = new Graphics();
  private shrineGlowG = new Graphics();
  private trailG = new Graphics();
  private trail: { x: number; y: number; vx: number; vy: number; life: number; max: number; col: number; size: number }[] = [];
  private lastTrailPos = { x: -999, y: -999 };
  private twinkleStars: { x: number; y: number; r: number; ph: number; sp: number; col: number }[] = [];
  private meteors: { x: number; y: number; vx: number; vy: number; life: number; max: number; len: number }[] = [];
  private nextMeteor = 1.6;
  private cosmicLightning = 0;
  private nextCosmicBolt = 3.5;
  private cosmicBoltPts: [number, number][] = [];
  private fireflies: { x: number; y: number; ph: number; speed: number; r: number }[] = [];
  private petals: { x: number; y: number; vx: number; vy: number; rot: number; col: number }[] = [];
  private rainRipples: { x: number; y: number; t: number }[] = [];
  private followUid: string | null = null;
  private camZoom = 1;
  private userZoom = 1;
  private panX = 0;
  private panY = 0;
  private panning: { sx: number; sy: number; ox: number; oy: number; moved: boolean } | null = null;
  private camOffX = 0;
  private camOffY = 0;
  private onWheelBound = (e: WheelEvent) => this.onWheel(e);
  private galaxyLayer = new Container();
  private galaxyStatic = new Graphics();
  private galaxyDyn = new Graphics();
  private ritualG = new Graphics();
  private pillarG = new Graphics();
  private portalC = new Container();
  private portalG = new Graphics();
  private genesis = false;
  private genesisK = 0;
  private shoot = { t: 99, x: 0, y: 0 };
  private cloudBack = new Container();
  private cloudFront = new Container();
  private rainG = new Graphics();
  private overlay = new Graphics();
  private clouds: Cloud[] = [];
  private actors = new Map<string, Actor>();
  private effects: TerrainFx[] = [];
  private weather: Weather = 'sunny';
  private cosmicWeather: CosmicWeather = 'nebula';
  private t = 0;
  private selected: string | null = null;
  private drag: { a: Actor; ox: number; oy: number; sx: number; sy: number; moved: boolean } | null = null;
  private par = { x: 0, y: 0, tx: 0, ty: 0 };
  private nightK = 0; private stormK = 0;
  private flash = 0; private nextFlash = 5;
  private rain: { x: number; y: number; v: number }[] = [];
  private prodAcc: Record<Element, number> = { kim: 0, moc: 0, thuy: 0, hoa: 0, tho: 0 };
  private prodTimer = 0;
  private links: LinkInfo[] = [];
  private linkKey = '';
  private pendingDragons: DragonInstance[] = [];

  constructor(private cb: IslandCallbacks) {}

  async init(host: HTMLElement) {
    this.host = host;
    const app = new Application();
    await app.init({
      resizeTo: host, backgroundAlpha: 0, antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2), autoDensity: true, powerPreference: 'high-performance',
    });
    if (this.destroyed) { app.destroy(true); return; }
    this.app = app;
    host.appendChild(app.canvas);
    app.stage.eventMode = 'static';
    app.stage.hitArea = app.screen;

    this.buildSky();
    this.buildIsland();
    this.setupGenesis();
    this.initAmbientParticles();
    this.sunRaysG.blendMode = 'add';
    this.envFxGlow.blendMode = 'add';
    this.shrineGlowG.blendMode = 'add';
    this.trailG.blendMode = 'add';
    app.stage.addChild(this.bgLayer, this.skyG, this.galaxyLayer, this.cloudBack, this.sunRaysG, this.world, this.cloudFront, this.rainG, this.overlay, this.trailG);
    this.world.addChild(this.island);
    this.loadEnvSprites();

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
    this.setWeather(this.weather, true);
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

  // -------------------------------------------------------------- API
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
      // Tản vị trí xuất hiện ban đầu quanh vùng nguyên tố của rồng, tránh đứng chồng nhau ở giữa hồ
      const z = zoneOf(a.sp.elements[0]);
      let bestX = z.x, bestY = z.y;
      for (let tries = 0; tries < 14; tries++) {
        const cand = tries < 6
          ? clampIsland(z.x + rand(-130, 130), z.y + rand(-60, 60), 0.9)
          : clampIsland(rand(-RX * 0.85, RX * 0.85), rand(-RY * 0.72, RY * 0.72), 0.9);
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

  setWeather(w: Weather, instant = false) {
    this.weather = w;
    const bg = {
      sunny: 'linear-gradient(180deg,#7ccaf5 0%,#bfe6f7 45%,#ffe6b3 80%,#ffd0a0 100%)',
      moon: 'linear-gradient(180deg,#0b1440 0%,#25306f 50%,#5a4d8c 90%,#8a6a9a 100%)',
      storm: 'linear-gradient(180deg,#252c38 0%,#465162 50%,#6a7584 100%)',
    }[w];
    if (this.host) {
      this.host.style.background = this.genesis
        ? 'radial-gradient(ellipse at 50% 28%,#3b1b7d 0%,#190c47 42%,#060220 100%)'
        : bg;
    }
    if (instant) { this.nightK = w === 'moon' ? 1 : 0; this.stormK = w === 'storm' ? 1 : 0; }
  }

  setSelected(uid: string | null) { this.selected = uid; if (!uid) this.followUid = null; }
  setFollow(uid: string | null) { this.followUid = uid; }
  setCosmicWeather(cw: CosmicWeather) { this.cosmicWeather = cw; }
  triggerFeed(uid: string) { this.actors.get(uid)?.triggerFeed(); }
  zoomBy(delta: number) {
    this.followUid = null;
    this.userZoom = clamp(this.userZoom + delta, 0.72, 2.1);
  }
  resetCamera() {
    this.followUid = null;
    this.userZoom = 1;
    this.panX = 0;
    this.panY = 0;
  }

  private onWheel(e: WheelEvent) {
    e.preventDefault();
    const factor = e.deltaY > 0 ? -0.12 : 0.12;
    this.userZoom = clamp(this.userZoom + factor, 0.72, 2.1);
    if (this.followUid) this.followUid = null;
  }

  private initAmbientParticles() {
    this.fireflies = Array.from({ length: 28 }, () => ({
      x: rand(-RX * 0.85, RX * 0.85),
      y: rand(-RY * 0.75, RY * 0.75),
      ph: rand(0, Math.PI * 2),
      speed: rand(0.6, 1.5),
      r: rand(1.6, 3.2),
    }));
    this.petals = Array.from({ length: 18 }, () => ({
      x: rand(-RX, RX),
      y: rand(-RY - 60, RY),
      vx: rand(14, 30),
      vy: rand(6, 16),
      rot: rand(0, Math.PI * 2),
      col: Math.random() < 0.5 ? 0xffb8d4 : 0xfff0b8,
    }));
    this.rainRipples = Array.from({ length: 14 }, () => ({
      x: rand(-RX * 0.8, RX * 0.8),
      y: rand(-RY * 0.7, RY * 0.7),
      t: Math.random(),
    }));
  }

  private async loadEnvSprites() {
    const [skyTex, astralTex, islTex, cloudTexs] = await Promise.all([
      loadTextureSafe(ENV_ASSETS.sky),
      loadTextureSafe(ENV_ASSETS.astralSky),
      loadIslandCutoutTexture(ENV_ASSETS.island),
      loadParallaxCloudTextures(),
    ]);
    if (this.destroyed || !this.ready) return;
    if (skyTex) {
      this.skySprite = new Sprite(skyTex);
      this.bgLayer.addChild(this.skySprite);
    }
    if (astralTex) {
      this.astralSprite = new Sprite(astralTex);
      this.astralSprite.anchor.set(0.5);
      this.astralSprite.alpha = this.genesisK;
      this.astralSprite.visible = this.genesisK > 0.01;
      this.astralSprite.filters = [this.nebulaFilter];
      this.bgLayer.addChild(this.astralSprite);
    }
    if (islTex) {
      this.islandSprite = new Sprite(islTex);
      this.islandSprite.anchor.set(0.5, 0.44);
      const scale = (RX * 2.24) / Math.max(1, islTex.width);
      this.islandSprite.scale.set(scale);
      this.procIslandBase.visible = false;
      const baseIdx = Math.max(1, this.island.getChildIndex(this.procIslandBase));
      this.island.addChildAt(this.islandSprite, baseIdx);

      // Tạo lớp mặt nạ vùng nước (Hồ Nguồn Thủy, dòng suối giữa đảo & 2 thác nước) gắn WaterFlowFilter chạy trên GPU
      this.waterLayer.removeChildren();
      this.waterSprite = new Sprite(islTex);
      this.waterSprite.anchor.set(0.5, 0.44);
      this.waterSprite.scale.set(scale);
      this.waterSprite.filters = [this.waterFilter];
      this.buildWaterMask();
      this.waterLayer.addChild(this.waterSprite);
      this.waterLayer.mask = this.waterMask;
      this.waterLayer.visible = true;

      // Dùng chính Sprite cutout của islTex làm mặt nạ cho bóng mây để bóng bám khít hình dáng thật của Đảo Mây
      if (this.cloudShadowMaskSprite) {
        this.island.removeChild(this.cloudShadowMaskSprite);
        this.cloudShadowMaskSprite.destroy();
      }
      this.cloudShadowMaskSprite = new Sprite(islTex);
      this.cloudShadowMaskSprite.anchor.set(0.5, 0.44);
      this.cloudShadowMaskSprite.scale.set(scale);
      const csIdx = this.island.getChildIndex(this.cloudShadowLayer);
      this.island.addChildAt(this.cloudShadowMaskSprite, csIdx + 1);
      this.cloudShadowLayer.mask = this.cloudShadowMaskSprite;
      this.cloudShadowMask.visible = false;
    }
    // Áp dụng texture mây từ parallax_clouds.png cho cả 3 tầng mây parallax
    if (cloudTexs.length > 0) {
      this.clouds.forEach((c, i) => {
        const tex = cloudTexs[i % cloudTexs.length];
        c.s.texture = tex;
        const targetW = c.layer === 0 ? 220 : c.layer === 1 ? 300 : 420;
        const sc = targetW / Math.max(1, tex.width);
        c.s.scale.set(sc * rand(0.85, 1.15));
      });
    }
    this.layoutEnvSprites();
  }

  private layoutEnvSprites() {
    const w = this.app.screen.width, h = this.app.screen.height;
    if (this.skySprite) {
      const sp = this.skySprite;
      const sc = Math.max(w / Math.max(1, sp.texture.width), h / Math.max(1, sp.texture.height));
      sp.scale.set(sc);
      sp.position.set((w - sp.texture.width * sc) / 2, (h - sp.texture.height * sc) / 2);
    }
    if (this.astralSprite) {
      const sp = this.astralSprite;
      // Dùng CosmicNebulaFilter domain warping thay cho xoay cứng; chỉ phủ dư 4% để tránh hở biên khi warp
      const sc = Math.max(w / Math.max(1, sp.texture.width), h / Math.max(1, sp.texture.height)) * 1.04;
      sp.scale.set(sc);
      sp.position.set(w / 2, h / 2);
      sp.rotation = 0;
    }
  }

  /** Nghi Thức Sáng Thế: sở hữu đủ 5 Chúa Tể trên đảo */
  setGenesis(on: boolean) {
    if (this.genesis === on) return;
    this.genesis = on;
    this.portalC.visible = on || this.genesisK > 0.02;
    this.setWeather(this.weather);
  }

  private setupGenesis() {
    this.galaxyLayer.addChild(this.galaxyStatic, this.galaxyDyn);
    this.galaxyDyn.blendMode = 'add';
    this.galaxyLayer.alpha = 0;
    this.island.addChildAt(this.ritualG, 2);
    this.pillarG.blendMode = 'add';
    this.island.addChild(this.pillarG);
    // Cổng Thế Giới Rồng: mặt phẳng oval bán trong suốt gắn PortalVortexFilter lồng bên trong khung Cổng Đá Khắc Rồng
    this.portalPlane.clear();
    this.portalPlane.ellipse(0, 0, 36, 48).fill({ color: 0xffffff, alpha: 1 });
    this.portalPlane.filters = [this.portalFilter];
    this.portalPlane.blendMode = 'add';
    this.portalPlane.alpha = 0.9;
    this.portalG.blendMode = 'add';
    this.portalDust = Array.from({ length: 26 }, (_, i) => ({
      angle: (i / 26) * Math.PI * 2 + rand(-0.2, 0.2),
      dist: rand(18, 96),
      maxDist: rand(68, 102),
      speed: rand(26, 48),
      size: rand(1.4, 3.0),
      col: i % 3 === 0 ? 0x8be2ff : i % 3 === 1 ? 0xd9b8ff : 0xffe699,
    }));
    this.portalC.addChild(this.portalPlane, this.portalG);
    this.portalC.position.set(204, -134);
    this.portalC.zIndex = -120;
    this.portalC.eventMode = 'static';
    this.portalC.cursor = 'pointer';
    this.portalC.hitArea = new Rectangle(-56, -88, 112, 150);
    this.portalC.on('pointerover', () => { this.portalHovered = true; });
    this.portalC.on('pointerout', () => { this.portalHovered = false; });
    this.portalC.on('pointertap', () => { if (this.genesis) this.cb.onPortal(); });
    this.portalC.visible = false;
    this.objects.addChild(this.portalC);

    // Tách nhãn "Cổng Thế Giới Rồng" lên zoneLabelLayer (lớp trên cùng, nằm trên cả rồng) tại đỉnh cổng (204, -212)
    this.portalLabelGlow.blendMode = 'add';
    this.portalLabelGlow.position.set(204, -212);
    this.portalLabelGlow.visible = false;
    const label = new Text({
      text: 'Cổng Thế Giới Rồng',
      style: { fontFamily: 'Baloo 2, Nunito, sans-serif', fontSize: 13, fontWeight: '800', fill: 0xfff4c8, stroke: { color: 0x26124d, width: 3.5 } },
    });
    label.anchor.set(0.5);
    label.position.set(204, -212);
    label.eventMode = 'none';
    label.visible = false;
    this.portalLabel = label;
    this.zoneLabelLayer.addChild(this.portalLabelGlow, label);
    this.buildGalaxy();
  }

  private buildGalaxy() {
    const w = this.app.screen.width, h = this.app.screen.height;
    const g = this.galaxyStatic;
    g.clear();
    let seed = 11;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 7; i++) {
      const u = (i + 0.5) / 7;
      g.ellipse(w * u, h * (0.7 - 0.55 * u), w * 0.22, h * 0.1).fill({ color: i % 2 ? 0xa8b8ff : 0xe6c8ff, alpha: 0.045 });
    }
    this.twinkleStars = [];
    for (let i = 0; i < 240; i++) {
      const band = i < 130;
      const u = rnd();
      const x = band ? w * u : rnd() * w;
      const y = band ? h * (0.72 - 0.56 * u) + (rnd() + rnd() - 1) * h * 0.14 : rnd() * h;
      const col = rnd() > 0.78 ? 0xffe6b0 : rnd() > 0.5 ? 0xbfe4ff : 0xffffff;
      this.twinkleStars.push({ x, y, r: 0.7 + rnd() * 1.5, ph: rnd() * Math.PI * 2, sp: 1.5 + rnd() * 3.0, col });
    }
  }

  private drawGenesis(dt: number) {
    const target = this.genesis ? 1 : 0;
    this.genesisK = lerp(this.genesisK, target, 1 - Math.exp(-dt * 0.9));
    if (Math.abs(this.genesisK - target) < 0.004) this.genesisK = target;
    const k = this.genesisK;
    this.galaxyLayer.alpha = k;
    this.portalC.visible = k > 0.02;
    if (this.portalLabel) this.portalLabel.visible = k > 0.02;
    this.portalLabelGlow.visible = k > 0.02;
    if (this.astralSprite) this.astralSprite.visible = k > 0.01;
    this.ritualG.clear(); this.pillarG.clear(); this.galaxyDyn.clear();
    if (k <= 0.01) {
      this.portalHoverK = 0;
      this.portalLabelGlow.clear();
      return;
    }
    const w = this.app.screen.width, h = this.app.screen.height, t = this.t;

    // Cập nhật CosmicNebulaFilter chạy trực tiếp trên GPU (không xoay cứng astralSprite)
    if (this.astralSprite) {
      this.astralSprite.rotation = 0;
      this.nebulaFilter.time = t;
      this.nebulaFilter.intensity = k;
      this.nebulaFilter.mood = this.cosmicWeather === 'solar_storm' ? 2 : this.cosmicWeather === 'meteor' ? 1 : 0;
    }

    // Hàng trăm hạt sao nhấp nháy (twinkling starfield)
    for (const s of this.twinkleStars) {
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph));
      this.galaxyDyn.circle(s.x, s.y, s.r * (0.8 + 0.35 * tw)).fill({ color: s.col, alpha: tw * 0.9 * k });
    }

    // Dải tinh vân trôi đa lớp (tinh tế hơn ở chế độ Tinh Vân Tĩnh Lặng)
    const neb = [0x6a2cff, 0x2cc8ff, 0xff4ab8, 0x8a5aff, 0x2affc0, 0xffa64a];
    const nebSpeed = this.cosmicWeather === 'nebula' ? 0.14 : 0.22;
    neb.forEach((c, i) => {
      const x = w * (0.12 + i * 0.16) + Math.sin(t * nebSpeed + i) * 55;
      const y = h * (0.24 + (i % 3) * 0.2) + Math.cos(t * nebSpeed * 0.8 + i * 2) * 35;
      this.galaxyDyn.circle(x, y, 180 + (i % 2) * 65).fill({ color: c, alpha: 0.045 * k });
      this.galaxyDyn.circle(x, y, 95).fill({ color: c, alpha: 0.045 * k });
    });

    // Chế độ Mưa Sao Băng: vệt sao băng có đuôi sáng bay chéo mỗi 2–3 giây
    if (this.cosmicWeather === 'meteor') {
      this.nextMeteor -= dt;
      if (this.nextMeteor <= 0) {
        this.nextMeteor = rand(1.9, 2.9);
        this.meteors.push({
          x: rand(w * 0.22, w * 1.05),
          y: rand(-20, h * 0.35),
          vx: -rand(480, 680),
          vy: rand(210, 320),
          life: 0,
          max: rand(0.75, 1.15),
          len: rand(90, 150),
        });
      }
    }
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.life += dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.life >= m.max) { this.meteors.splice(i, 1); continue; }
      const u = m.life / m.max;
      const a = Math.sin(u * Math.PI) * k;
      const L = Math.hypot(m.vx, m.vy) || 1;
      const tx = m.x - (m.vx / L) * m.len;
      const ty = m.y - (m.vy / L) * m.len;
      this.galaxyDyn.moveTo(m.x, m.y).lineTo(tx, ty).stroke({ width: 5, color: 0x70d8ff, alpha: 0.32 * a, cap: 'round' });
      this.galaxyDyn.moveTo(m.x, m.y).lineTo(tx, ty).stroke({ width: 2.2, color: 0xffffff, alpha: 0.95 * a, cap: 'round' });
      this.galaxyDyn.circle(m.x, m.y, 4.5).fill({ color: 0xfff6d0, alpha: a });
    }

    // Chế độ Bão Từ Vũ Trụ: cực quang uốn lượn + tia sét năng lượng tím
    if (this.cosmicWeather === 'solar_storm') {
      const aurCols = [0x3ef0c8, 0x9b5cff, 0xf25cff];
      for (let b = 0; b < 3; b++) {
        const yBase = h * (0.14 + b * 0.08);
        let px = 0, py = yBase;
        for (let step = 0; step <= 18; step++) {
          const x = (step / 18) * w;
          const y = yBase + Math.sin(t * 1.1 + step * 0.45 + b * 1.7) * 32 + Math.cos(t * 0.7 + step * 0.25) * 14;
          if (step > 0) {
            this.galaxyDyn.moveTo(px, py).lineTo(x, y).stroke({ width: 26, color: aurCols[b], alpha: 0.09 * k, cap: 'round' });
            this.galaxyDyn.moveTo(px, py).lineTo(x, y).stroke({ width: 7, color: aurCols[b], alpha: 0.22 * k, cap: 'round' });
          }
          px = x; py = y;
        }
      }
      this.nextCosmicBolt -= dt;
      if (this.nextCosmicBolt <= 0) {
        this.nextCosmicBolt = rand(2.4, 4.8);
        this.cosmicLightning = 1;
        let bx = rand(w * 0.15, w * 0.85), by = rand(0, h * 0.12);
        this.cosmicBoltPts = [[bx, by]];
        for (let s = 0; s < 6; s++) {
          bx += rand(-48, 48); by += rand(32, 62);
          this.cosmicBoltPts.push([bx, by]);
        }
      }
      if (this.cosmicLightning > 0) {
        this.cosmicLightning = Math.max(0, this.cosmicLightning - dt * 2.8);
        const a = this.cosmicLightning * k;
        for (let s = 1; s < this.cosmicBoltPts.length; s++) {
          const [x1, y1] = this.cosmicBoltPts[s - 1], [x2, y2] = this.cosmicBoltPts[s];
          this.galaxyDyn.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: 8, color: 0xb05aff, alpha: 0.38 * a, cap: 'round' });
          this.galaxyDyn.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: 2.2, color: 0xf4dcff, alpha: 0.95 * a, cap: 'round' });
        }
      }
    }

    // Trận pháp Sáng Thế tinh tế trên sàn đảo + 5 cột sáng
    const pts = LORD_IDS.map((id, i) => {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5 + t * 0.05;
      return { x: Math.cos(a) * RX * 0.78, y: Math.sin(a) * RY * 0.78, el: SPECIES[id].elements[0] };
    });
    const R = this.ritualG;
    R.ellipse(0, 0, RX * 0.8, RY * 0.8).stroke({ width: 2.2, color: 0xffe9a0, alpha: 0.28 * k });
    for (let i = 0; i < 5; i++) {
      const A = pts[i], B = pts[(i + 1) % 5];
      R.moveTo(A.x, A.y).lineTo(B.x, B.y).stroke({ width: 2.6, color: ELEMENT_INFO[A.el].color, alpha: 0.45 * k });
    }
    const P = this.pillarG;
    pts.forEach((p, i) => {
      const col = ELEMENT_INFO[p.el].color;
      const pulse = 0.75 + Math.sin(t * 2 + i) * 0.25;
      P.ellipse(p.x, p.y, 26, 9).fill({ color: col, alpha: 0.28 * k });
      for (let L = 0; L < 2; L++) P.rect(p.x - 6 - L * 6, p.y - 240, 12 + L * 12, 240).fill({ color: col, alpha: (0.07 - L * 0.025) * k * pulse });
    });

    // Cổng Thế Giới Rồng: PortalVortexFilter GPU shader + hiệu ứng hover mượt + hạt bụi sao hút xoáy vào tâm cổng
    const hoverTarget = this.genesis && this.portalHovered ? 1 : 0;
    this.portalHoverK = lerp(this.portalHoverK, hoverTarget, 1 - Math.exp(-dt * 9));
    const hk = this.portalHoverK;

    this.portalFilter.time = t;
    this.portalFilter.swirl = lerp(3.9, 5.8, hk);
    this.portalFilter.intensity = k * (1 + hk * 0.36);
    this.portalFilter.setGlowColorHex(
      lerpColor(
        this.cosmicWeather === 'solar_storm' ? 0x52f2cc : this.cosmicWeather === 'meteor' ? 0x8be2ff : 0x70d8ff,
        0xffe48a,
        hk * 0.55,
      ),
    );

    // Đồng bộ nhãn "Cổng Thế Giới Rồng" trên zoneLabelLayer (luôn nổi trên rồng) + phóng nhẹ 1.08x phát sáng vàng kim khi hover
    if (this.portalLabel) {
      this.portalLabel.alpha = k;
      this.portalLabel.scale.set(1 + hk * 0.08);
      this.portalLabel.style.fill = lerpColor(0xfff4c8, 0xffdf5c, hk);
    }
    this.portalLabelGlow.clear();
    if (hk > 0.01) {
      const gp = 0.85 + Math.sin(t * 5.2) * 0.15;
      this.portalLabelGlow.ellipse(0, 0, 74, 15).fill({ color: 0xffd24a, alpha: 0.24 * hk * k * gp });
      this.portalLabelGlow.ellipse(0, 0, 48, 9).fill({ color: 0xfff5c0, alpha: 0.2 * hk * k * gp });
    }

    const G = this.portalG;
    G.clear();
    const pulse = (0.96 + Math.sin(t * 2.6) * 0.04) * (1 + hk * 0.06);
    this.portalPlane.scale.set(pulse);
    if (hk > 0.02) {
      G.ellipse(0, 0, 18 + hk * 8, 24 + hk * 10).fill({ color: 0xffe89e, alpha: 0.22 * hk * k });
    }
    for (const d of this.portalDust) {
      const pullBoost = (1 + (1 - d.dist / d.maxDist) * 1.9) * (1 + hk * 0.65);
      d.dist -= d.speed * pullBoost * dt;
      d.angle += (1.1 + (1 - d.dist / d.maxDist) * 2.4 + hk * 1.4) * dt;
      if (d.dist <= 4) {
        d.dist = d.maxDist;
        d.angle = rand(0, Math.PI * 2);
      }
      const norm = d.dist / d.maxDist;
      const sx = Math.cos(d.angle) * d.dist * 0.78;
      const sy = Math.sin(d.angle) * d.dist * 1.06;
      const tailAng = d.angle - 0.14;
      const tailDist = Math.min(d.maxDist, d.dist + 8 + (1 - norm) * 10);
      const tx = Math.cos(tailAng) * tailDist * 0.78;
      const ty = Math.sin(tailAng) * tailDist * 1.06;
      const a = Math.sin(norm * Math.PI) * (0.85 + hk * 0.15) * k;
      G.moveTo(tx, ty).lineTo(sx, sy).stroke({ width: d.size * 0.9, color: d.col, alpha: a * 0.55, cap: 'round' });
      G.circle(sx, sy, d.size * (0.65 + (1 - norm) * 0.45)).fill({ color: 0xffffff, alpha: a });
    }
    this.portalC.alpha = k;
  }

  // -------------------------------------------------------------- dựng cảnh
  private layout() {
    const w = this.app.screen.width, h = this.app.screen.height;
    const s = Math.min(w / 980, h / 800);
    this.world.scale.set(s);
    this.world.position.set(w / 2, h * 0.42 + 24 * s);
    this.buildSky();
    if (this.galaxyStatic) this.buildGalaxy();
    this.layoutEnvSprites();
    this.overlay.clear();
    for (const c of this.clouds) { c.s.y = this.cloudY(c.layer); }
    // đặt lại mưa
    this.rain = Array.from({ length: 160 }, () => ({ x: Math.random() * w, y: Math.random() * h, v: rand(700, 1000) }));
  }

  private cloudY(layer: number) {
    const h = this.app.screen.height;
    return layer === 0 ? rand(0.04, 0.5) * h : layer === 1 ? rand(0.1, 0.75) * h : rand(0.62, 1.0) * h;
  }

  private buildSky() {
    const w = this.app.screen.width, h = this.app.screen.height;
    this.skyG.clear();
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 90; i++) {
      this.skyG.circle(rnd() * w, rnd() * h * 0.6, 0.6 + rnd() * 1.6).fill({ color: 0xffffff, alpha: 0.5 + rnd() * 0.5 });
    }
    this.skyG.circle(w * 0.82, h * 0.16, 70).fill({ color: 0xfff6d0, alpha: 0.12 });
    this.skyG.circle(w * 0.82, h * 0.16, 44).fill({ color: 0xfff6d0, alpha: 0.2 });
    this.skyG.circle(w * 0.82, h * 0.16, 30).fill(0xfff8e0);
    this.skyG.circle(w * 0.82 + 10, h * 0.16 - 5, 26).fill({ color: 0xe6dcb8, alpha: 0.0 });
    this.skyG.alpha = this.nightK;
  }

  private cloudTextures(): Texture[] {
    const tex: Texture[] = [];
    const shapes = [
      [[0, 0, 46], [50, -12, 56], [108, 0, 44], [30, 14, 40], [78, 14, 42]],
      [[0, 0, 36], [38, -18, 48], [88, -6, 40], [125, 6, 30], [60, 12, 40]],
      [[0, 0, 52], [64, -8, 44], [110, 4, 36], [40, 18, 40]],
    ];
    for (const sh of shapes) {
      const g = new Graphics();
      for (const [x, y, r] of sh) g.circle(x, y, r).fill(0xffffff);
      g.roundRect(-30, 6, 190, 36, 18).fill(0xffffff);
      tex.push(this.app.renderer.generateTexture({ target: g, resolution: 1 }));
      g.destroy();
    }
    return tex;
  }

  private buildClouds() {
    const tex = this.cloudTextures();
    const w = this.app.screen.width;
    const make = (layer: number, n: number, container: Container, alpha: number, scaleR: [number, number], speedR: [number, number]) => {
      for (let i = 0; i < n; i++) {
        const s = new Sprite(tex[i % tex.length]);
        s.anchor.set(0.5);
        s.scale.set(rand(...scaleR));
        s.alpha = alpha * rand(0.75, 1);
        s.x = rand(-200, w + 200);
        s.y = this.cloudY(layer);
        container.addChild(s);
        this.clouds.push({ s, speed: rand(...speedR), layer });
      }
    };
    make(0, 7, this.cloudBack, 0.55, [0.5, 0.8], [4, 8]);
    make(1, 6, this.cloudBack, 0.8, [0.9, 1.3], [10, 16]);
    make(2, 4, this.cloudFront, 0.32, [1.8, 2.6], [26, 36]);
  }

  private buildIsland() {
    this.buildClouds();
    const isl = this.island;

    // ---- phần dưới (đá lơ lửng + vách)
    const under = new Graphics();
    // bóng đổ xuống mây
    under.ellipse(0, RY + 330, 300, 40).fill({ color: 0x000000, alpha: 0.08 });
    // chóp đá phía dưới
    const rock: number[] = [-RX + 6, 8];
    const n = 14;
    for (let i = 1; i < n; i++) {
      const u = i / n;
      const x = lerp(-RX + 6, RX - 6, u);
      const taper = Math.pow(Math.abs(u - 0.5) * 2, 1.4);
      const depth = 60 + (1 - taper) * 270 + (i % 2 === 0 ? 24 : -14) + Math.sin(i * 2.3) * 18;
      rock.push(x, 40 + depth * 0.9 * (1 - taper * 0.55) + (i % 2) * 10);
    }
    rock.push(RX - 6, 8);
    under.poly(rock).fill(0x7b5a3c).stroke({ width: 4, color: 0x4b3322, join: 'round' });
    // lớp đá sáng hơn
    const r2: number[] = [-RX * 0.8, 20];
    for (let i = 1; i < n; i++) {
      const u = i / n;
      const x = lerp(-RX * 0.8, RX * 0.8, u);
      const taper = Math.pow(Math.abs(u - 0.5) * 2, 1.5);
      r2.push(x, 30 + (1 - taper) * 190 + Math.sin(i * 1.7) * 12);
    }
    r2.push(RX * 0.8, 20);
    under.poly(r2).fill({ color: 0x9b7650, alpha: 0.85 });
    // vết nứt + rễ cây
    for (let i = 0; i < 9; i++) {
      const x = rand(-RX * 0.6, RX * 0.6);
      const y0 = rand(30, 90);
      under.moveTo(x, y0).lineTo(x + rand(-14, 14), y0 + rand(30, 80)).stroke({ width: 3, color: 0x4b3322, alpha: 0.45, cap: 'round' });
    }
    for (let i = 0; i < 7; i++) {
      const x = rand(-RX * 0.85, RX * 0.85);
      under.moveTo(x, rand(0, 20)).quadraticCurveTo(x + rand(-20, 20), 50, x + rand(-12, 12), rand(70, 120)).stroke({ width: 3, color: 0x5a8a3a, alpha: 0.85, cap: 'round' });
    }
    // tinh thể phát sáng treo dưới đảo
    const crystals: [number, number, number][] = [[-120, 150, 30], [90, 190, 38], [10, 270, 26], [-60, 220, 20]];
    for (const [x, y, h] of crystals) {
      under.poly([x - 9, y, x, y + h, x + 9, y]).fill(0x7fe3ff).stroke({ width: 1.5, color: 0xffffff, alpha: 0.7 });
      under.poly([x - 9, y, x, y + h, x + 1, y]).fill({ color: 0xffffff, alpha: 0.35 });
    }
    // vách đảo phía trước
    const cliff: number[] = [];
    for (let a = 0; a <= 24; a++) { const th = (a / 24) * Math.PI; cliff.push(Math.cos(th) * RX, Math.sin(th) * RY); }
    for (let a = 24; a >= 0; a--) { const th = (a / 24) * Math.PI; cliff.push(Math.cos(th) * (RX - 4), Math.sin(th) * (RY - 2) + 46 + Math.sin(a * 1.9) * 6); }
    under.poly(cliff).fill(0x8a6340).stroke({ width: 3, color: 0x4b3322, join: 'round' });
    // đất nâu mịn trên vách
    for (let a = 1; a < 24; a++) {
      const th = (a / 24) * Math.PI;
      under.moveTo(Math.cos(th) * (RX - 8), Math.sin(th) * RY + 4).lineTo(Math.cos(th) * (RX - 8), Math.sin(th) * (RY - 2) + 38 + Math.sin(a * 1.9) * 5).stroke({ width: 2, color: 0x5e4129, alpha: 0.35 });
    }
    this.procIslandBase.addChild(under);

    // ---- mặt cỏ
    const ground = new Graphics();
    ground.ellipse(0, 0, RX, RY).fill(0x86c862).stroke({ width: 4, color: 0x5fa047 });
    ground.ellipse(0, -6, RX * 0.94, RY * 0.9).fill(0x9bd873);
    ground.ellipse(-30, -22, RX * 0.7, RY * 0.6).fill({ color: 0xb4e68a, alpha: 0.55 });
    // vành đất mép cỏ
    ground.ellipse(0, 0, RX, RY).stroke({ width: 8, color: 0xd9c08a, alpha: 0.5, alignment: 1 });
    // chùm cỏ nhỏ
    for (let i = 0; i < 140; i++) {
      const a = rand(0, Math.PI * 2), r = Math.sqrt(Math.random()) * 0.93;
      const x = Math.cos(a) * RX * r, y = Math.sin(a) * RY * r;
      ground.moveTo(x - 2, y).lineTo(x - 3, y - 5).moveTo(x, y).lineTo(x, y - 7).moveTo(x + 2, y).lineTo(x + 3.5, y - 5).stroke({ width: 1.3, color: 0x5fa047, alpha: 0.5 });
    }
    // 5 khu khí hậu
    for (const z of ZONES) {
      const col = z.color;
      ground.ellipse(z.x, z.y, z.r * 1.25, z.r * 0.72).fill({ color: col, alpha: 0.18 });
      ground.ellipse(z.x, z.y, z.r * 1.0, z.r * 0.58).fill({ color: col, alpha: 0.26 });
      ground.ellipse(z.x, z.y, z.r * 0.7, z.r * 0.4).fill({ color: col, alpha: 0.22 });
    }
    // hoa văn từng khu
    this.zoneGround(ground);
    this.procIslandBase.addChild(ground);
    this.rimGlowG.blendMode = 'add';
    this.islandLightG.blendMode = 'add';
    this.zoneHoverG.blendMode = 'add';
    this.clickFxGlow.blendMode = 'add';
    this.waterLayer.visible = false;
    this.buildCloudShadows();
    isl.addChild(this.rimGlowG);
    isl.addChild(this.procIslandBase);
    isl.addChild(this.waterLayer, this.waterMask);
    isl.addChild(this.cloudShadowLayer, this.cloudShadowMask);
    isl.addChild(this.islandLightG, this.zoneHoverG);
    isl.addChild(this.streamG);
    isl.addChild(this.fxG, this.fxGlow, this.shrineGlowG, this.clickFxG, this.clickFxGlow);
    this.objects.sortableChildren = true;
    isl.addChild(this.objects);
    isl.addChild(this.linkG, this.envFxG, this.envFxGlow, this.fallG, this.zoneLabelLayer);
  }

  /** Mặt nạ vùng nước bám theo đúng Hồ Nguồn Thủy, dòng suối uốn lượn & 2 thác nước trên main_floating_island.png */
  private buildWaterMask() {
    const m = this.waterMask;
    m.clear();
    // 1. Thác nước nhỏ phía trên đổ vào Hồ Nguồn Thủy
    m.roundRect(-84, -164, 30, 86, 12).fill(0xffffff);
    // 2. Hồ Nguồn Thủy
    m.ellipse(-52, -84, 54, 24).fill(0xffffff);
    // 3. Dòng suối uốn lượn giữa đảo theo STREAM_PTS
    m.moveTo(STREAM_PTS[0][0], STREAM_PTS[0][1]);
    for (let i = 1; i < STREAM_PTS.length; i++) {
      const prev = STREAM_PTS[i - 1];
      const curr = STREAM_PTS[i];
      const mx = (prev[0] + curr[0]) * 0.5;
      const my = (prev[1] + curr[1]) * 0.5;
      m.quadraticCurveTo(prev[0], prev[1], mx, my);
    }
    const last = STREAM_PTS[STREAM_PTS.length - 1];
    m.lineTo(last[0], last[1]);
    m.stroke({ width: 42, color: 0xffffff, cap: 'round', join: 'round' });
    // Miệng thác lớn hơi mở rộng trước khi đổ xuống vách đá
    m.ellipse(222, 124, 38, 18).fill(0xffffff);
    // 4. Thác nước lớn bên phải đổ xuống biển mây
    m.poly([
      200, 118,
      264, 122,
      272, 326,
      196, 326,
    ]).fill(0xffffff);
  }

  /** Lớp bóng mây trôi bán trong suốt (multiply, alpha 0.08) trên mặt cỏ Đảo Mây ở Hạ Giới */
  private buildCloudShadows() {
    this.cloudShadowMask.clear();
    this.cloudShadowMask.ellipse(0, -6, RX * 0.92, RY * 0.92).fill(0xffffff);
    this.cloudShadowLayer.blendMode = 'multiply';
    this.cloudShadowLayer.mask = this.cloudShadowMask;
    this.cloudShadowLayer.removeChildren();
    this.cloudShadows = [];
    for (let i = 0; i < 5; i++) {
      const g = new Graphics();
      const rx = rand(110, 175);
      const ry = rand(44, 72);
      g.ellipse(0, 0, rx, ry).fill({ color: 0x3b4d6b, alpha: 0.08 });
      g.ellipse(rx * 0.38, -ry * 0.12, rx * 0.68, ry * 0.72).fill({ color: 0x3b4d6b, alpha: 0.065 });
      g.ellipse(-rx * 0.34, ry * 0.14, rx * 0.58, ry * 0.62).fill({ color: 0x3b4d6b, alpha: 0.06 });
      const x = rand(-RX - 120, RX + 120);
      const y = rand(-RY * 0.72, RY * 0.72);
      g.position.set(x, y);
      this.cloudShadowLayer.addChild(g);
      this.cloudShadows.push({ g, x, y, speed: rand(16, 28), rx, ry });
    }
  }

  private zoneGround(g: Graphics) {
    // Mộc: thảm cỏ đậm + hoa
    const m = zoneOf('moc');
    for (let i = 0; i < 26; i++) { const p = randomIn(m); g.circle(p.x, p.y, rand(4, 9)).fill({ color: 0x3f9d4a, alpha: 0.45 }); }
    for (let i = 0; i < 14; i++) { const p = randomIn(m); g.circle(p.x, p.y, 2.2).fill(i % 2 ? 0xffe27a : 0xff9ec4); }
    // Hỏa: đất nung + khe magma
    const h = zoneOf('hoa');
    for (let i = 0; i < 18; i++) { const p = randomIn(h); g.ellipse(p.x, p.y, rand(8, 18), rand(3, 7)).fill({ color: 0x9a5a34, alpha: 0.5 }); }
    for (let i = 0; i < 6; i++) { const p = randomIn(h); g.moveTo(p.x, p.y).lineTo(p.x + rand(-18, 18), p.y + rand(-6, 6)).lineTo(p.x + rand(-26, 26), p.y + rand(-8, 8)).stroke({ width: 2, color: 0xff7a2a, alpha: 0.8 }); }
    // Kim: đá xám
    const k = zoneOf('kim');
    for (let i = 0; i < 18; i++) { const p = randomIn(k); g.ellipse(p.x, p.y, rand(6, 14), rand(3, 6)).fill({ color: 0x8e9aa6, alpha: 0.55 }); }
    // Thổ: đất vàng + sỏi
    const th = zoneOf('tho');
    for (let i = 0; i < 20; i++) { const p = randomIn(th); g.ellipse(p.x, p.y, rand(8, 16), rand(3, 6)).fill({ color: 0xb98a3a, alpha: 0.5 }); }
    for (let i = 0; i < 16; i++) { const p = randomIn(th); g.circle(p.x, p.y, rand(1.5, 3)).fill(0x8c6a2c); }
    // Thủy: ao nhỏ quanh suối
    const w = zoneOf('thuy');
    g.ellipse(w.x, w.y + 6, 62, 30).fill({ color: 0x4fb8e8, alpha: 0.95 }).stroke({ width: 3, color: 0xd9f3ff, alpha: 0.8 });
    g.ellipse(w.x - 8, w.y + 2, 44, 18).fill({ color: 0x7bd5f5, alpha: 0.8 });
  }

  // -------------------------------------------------------------- điều khiển (kéo rồng + Pan tự do + Click Follow Cam)
  private onDown(a: Actor, gx: number, gy: number) {
    this.panning = null;
    const p = this.objects.toLocal({ x: gx, y: gy });
    this.drag = { a, ox: a.x - p.x, oy: a.y - p.y, sx: gx, sy: gy, moved: false };
  }
  private onMove(gx: number, gy: number) {
    const w = this.app.screen.width, h = this.app.screen.height;
    this.par.tx = gx / w - 0.5; this.par.ty = gy / h - 0.5;

    // Vệt bụi sao (Cõi Ngân Hà) / cánh hoa lấp lánh (Hạ Giới) lướt theo con trỏ chuột
    if (Math.hypot(gx - this.lastTrailPos.x, gy - this.lastTrailPos.y) > 14) {
      this.lastTrailPos.x = gx; this.lastTrailPos.y = gy;
      const astral = this.genesisK > 0.4;
      this.trail.push({
        x: gx + rand(-4, 4),
        y: gy + rand(-4, 4),
        vx: rand(-16, 16),
        vy: astral ? rand(-24, -6) : rand(8, 22),
        life: 0,
        max: rand(0.45, 0.75),
        col: astral ? (Math.random() < 0.5 ? 0x8be2ff : 0xffe699) : (Math.random() < 0.5 ? 0xffb8d4 : 0xfff0a8),
        size: rand(2.2, 4.2),
      });
      if (this.trail.length > 32) this.trail.shift();
    }
    if (this.panning) {
      this.hoveredZone = null;
      const dx = gx - this.panning.sx, dy = gy - this.panning.sy;
      if (!this.panning.moved && Math.hypot(dx, dy) > 5) {
        this.panning.moved = true;
        this.followUid = null;
        this.app.canvas.style.cursor = 'grabbing';
      }
      if (this.panning.moved) {
        this.panX = clamp(this.panning.ox + dx, -420, 420);
        this.panY = clamp(this.panning.oy + dy, -260, 260);
      }
      return;
    }
    const d = this.drag;
    if (!d) {
      // Nhận diện hover chuột qua 5 vùng nguyên tố trên mặt đảo
      if (this.portalHovered) {
        this.hoveredZone = null;
      } else {
        const lp = this.objects.toLocal({ x: gx, y: gy });
        let found: Element | null = null;
        let bestD = Infinity;
        for (const z of ZONES) {
          const nd = Math.hypot((lp.x - z.x) / (z.r * 1.16), (lp.y - z.y) / (z.r * 0.76));
          if (nd <= 1.0 && nd < bestD) { bestD = nd; found = z.el; }
        }
        this.hoveredZone = found;
      }
      return;
    }
    this.hoveredZone = null;
    if (!d.moved && Math.hypot(gx - d.sx, gy - d.sy) < 6) return;
    if (!d.moved) { d.moved = true; d.a.held = true; d.a.pending = null; this.app.canvas.style.cursor = 'grabbing'; }
    const p = this.objects.toLocal({ x: gx, y: gy });
    const c = clampIsland(p.x + d.ox, p.y + d.oy, 0.93);
    d.a.x = c.x; d.a.y = c.y;
  }
  private onUp() {
    if (this.panning) {
      const moved = this.panning.moved;
      const sx = this.panning.sx;
      const sy = this.panning.sy;
      this.panning = null;
      this.app.canvas.style.cursor = '';
      if (!moved) {
        this.setSelected(null);
        this.cb.onSelect(null);
        this.handleIslandClick(sx, sy);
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
      d.a.sleepT = 0; d.a.fxMade = false;
    } else {
      this.selected = d.a.inst.uid;
      this.followUid = d.a.inst.uid; // bấm vào bất kỳ chú rồng nào tự động kích hoạt Follow Cam
      d.a.triggerBounce(); // hoạt ảnh phản hồi nhảy nảy + sóng nguyên tố + hạt tinh hoa
      this.cb.onSelect(d.a.inst.uid);
    }
  }

  // -------------------------------------------------------------- vòng lặp
  private update(dt: number) {
    this.t += dt;
    const w = this.app.screen.width, h = this.app.screen.height;

    // thời tiết mượt (tách biệt hoàn toàn Hạ Giới vs. Cõi Ngân Hà)
    const nt = !this.genesis && this.weather === 'moon' ? 1 : 0;
    const st = !this.genesis && this.weather === 'storm' ? 1 : 0;
    this.nightK = lerp(this.nightK, nt, 1 - Math.exp(-dt * 1.4));
    this.stormK = lerp(this.stormK, st, 1 - Math.exp(-dt * 1.4));
    this.drawGenesis(dt);
    const gk = this.genesisK;
    // Cõi Ngân Hà: ẩn hoàn toàn mây tầng thấp & nền trời ngày
    this.cloudBack.alpha = Math.max(0, 1 - gk * 1.3);
    this.cloudFront.alpha = Math.max(0, 1 - gk * 1.3);
    this.cloudBack.visible = this.cloudBack.alpha > 0.02;
    this.cloudFront.visible = this.cloudFront.alpha > 0.02;
    if (this.astralSprite) this.astralSprite.alpha = gk;
    if (this.skySprite) this.skySprite.alpha = Math.max(0, (1 - this.nightK * 0.7 - this.stormK * 0.45) * (1 - gk));
    this.skyG.alpha = Math.max(this.nightK * (1 - gk), 0);
    const tint = lerpColor(lerpColor(0xffffff, 0x8f9ad0, this.nightK), 0x78808c, this.stormK);
    const ovCol = gk > 0.15 ? 0x0a0430 : this.stormK > 0.01 ? 0x1c2230 : 0x0a1040;
    const ovA = Math.min(0.45, this.nightK * 0.28 + this.stormK * 0.26 + gk * 0.14);
    this.overlay.clear().rect(0, 0, w, h).fill({ color: ovCol, alpha: ovA });

    // parallax + Pan/Zoom tự do + Follow Cam
    this.par.x = lerp(this.par.x, this.par.tx, 1 - Math.exp(-dt * 3));
    this.par.y = lerp(this.par.y, this.par.ty, 1 - Math.exp(-dt * 3));
    this.cloudBack.x = -this.par.x * 26; this.cloudBack.y = -this.par.y * 12;
    this.cloudFront.x = -this.par.x * 90; this.cloudFront.y = -this.par.y * 36;
    const baseS = Math.min(w / 1040, h / 820);
    const followActor = this.followUid ? this.actors.get(this.followUid) : null;
    const targetZoom = followActor ? 1.44 : this.userZoom;
    this.camZoom = lerp(this.camZoom, targetZoom, 1 - Math.exp(-dt * 5));
    const s = baseS * this.camZoom;
    this.world.scale.set(s);
    const targetOffX = followActor ? -followActor.x * s : this.panX;
    const targetOffY = followActor ? -(followActor.y - followActor.z * 0.5) * s : this.panY;
    this.camOffX = lerp(this.camOffX, targetOffX, 1 - Math.exp(-dt * 5));
    this.camOffY = lerp(this.camOffY, targetOffY, 1 - Math.exp(-dt * 5));
    const baseX = w / 2, baseY = h * 0.45 + 18 * baseS;
    this.world.x = baseX + this.camOffX - this.par.x * 14;
    this.world.y = baseY + this.camOffY - this.par.y * 8;
    // Vật lý lơ lửng 2.5D đa tần số + độ nghiêng vi mô cực êm cho toàn bộ Đảo Mây
    this.island.y = Math.sin(this.t * 0.75) * 4.5 + Math.sin(this.t * 1.45) * 1.2;
    this.island.rotation = Math.sin(this.t * 0.55) * 0.0045;

    for (const c of this.clouds) {
      c.s.x += c.speed * dt;
      c.s.tint = tint;
      if (c.s.x > w + 320) { c.s.x = -320; c.s.y = this.cloudY(c.layer); }
    }

    this.updateRain(dt, w, h);
    this.syncWaterReflections(dt);
    this.drawAtmosphericRim(dt);
    this.updateCloudShadows(dt);
    this.drawZoneHover(dt);
    this.drawStream();
    this.drawShrineAmbient(dt);
    this.drawEnvironmentFx(dt, w, h);
    this.updateClickEffects(dt);

    // rồng: cập nhật hành vi + lực đẩy tách khoảng cách (separation steering >= 110px)
    const actorList = [...this.actors.values()];
    for (const a of actorList) a.update(dt, this.weather);
    for (let i = 0; i < actorList.length; i++) {
      for (let j = i + 1; j < actorList.length; j++) {
        const A = actorList[i], B = actorList[j];
        if (A.held || B.held) continue;
        const dx = A.x - B.x;
        const dy = A.y - B.y;
        const d = Math.hypot(dx, dy);
        if (d < MIN_SEPARATION) {
          const nx = d > 0.01 ? dx / d : Math.cos(i * 1.7 + j);
          const ny = d > 0.01 ? dy / d : Math.sin(i * 1.7 + j);
          const push = (MIN_SEPARATION - d) * 2.2 * dt;
          const pA = clampIsland(A.x + nx * push * 0.5, A.y + ny * push * 0.5, 0.92);
          const pB = clampIsland(B.x - nx * push * 0.5, B.y - ny * push * 0.5, 0.92);
          A.x = pA.x; A.y = pA.y;
          B.x = pB.x; B.y = pB.y;
        }
      }
    }
    const envTint = gk > 0.35
      ? lerpColor(0xffffff, 0xd8e4ff, gk)
      : this.stormK > 0.2
        ? lerpColor(0xffffff, 0xcad6ea, this.stormK)
        : 0xfffaf0;
    const isAstral = gk > 0.35;
    for (const a of actorList) a.render(dt, a.inst.uid === this.selected, envTint, isAstral);
    this.updateFloatingEssences(dt);
    this.drawCursorTrail(dt);
    this.updateLinks(dt);
    this.updateEffects(dt);
    this.drawEffects();
    this.updateProduction(dt);
  }

  /** Vệt bụi sao (Cõi Ngân Hà) / cánh hoa (Hạ Giới) lướt theo con trỏ chuột */
  private drawCursorTrail(dt: number) {
    const g = this.trailG;
    g.clear();
    for (let i = this.trail.length - 1; i >= 0; i--) {
      const p = this.trail[i];
      p.life += dt;
      if (p.life >= p.max) { this.trail.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const a = 1 - p.life / p.max;
      g.circle(p.x, p.y, p.size * a * 1.9).fill({ color: p.col, alpha: 0.22 * a });
      g.circle(p.x, p.y, p.size * a).fill({ color: 0xffffff, alpha: 0.85 * a });
    }
  }

  private updateRain(dt: number, w: number, h: number) {
    const g = this.rainG;
    g.clear();
    if (this.stormK < 0.03 || this.genesisK > 0.45) return;
    const k = this.stormK * (1 - this.genesisK);
    for (const d of this.rain) {
      d.y += d.v * dt; d.x -= 160 * dt;
      if (d.y > h) { d.y = -20; d.x = Math.random() * (w + 200); }
      g.moveTo(d.x, d.y).lineTo(d.x + 5, d.y + 20).stroke({ width: 1.4, color: 0xcfe3ff, alpha: 0.45 * k });
    }
    this.nextFlash -= dt;
    if (this.weather === 'storm' && this.nextFlash <= 0) { this.flash = 1; this.nextFlash = rand(4, 10); }
    if (this.flash > 0) {
      this.flash -= dt * 2.5;
      g.rect(0, 0, w, h).fill({ color: 0xeef4ff, alpha: Math.max(0, this.flash) * 0.35 });
    }
  }

  /**
   * Kết hợp WaterFlowFilter GPU shader với vệt bọt trắng mềm (water foam streaks)
   * và làn sương mù trắng bốc lên ở chân thác lớn đổ xuống biển mây.
   */
  private drawStream() {
    const g = this.streamG;
    g.clear();
    const t = this.t;

    // 1. Thác nước nhỏ phía trên (đổ xuống Hồ Nguồn Thủy: x ≈ -70, y từ -158 đến -84)
    for (let i = 0; i < 6; i++) {
      const ph = (t * 0.92 + i / 6) % 1;
      const lane = ((i % 3) - 1) * 6;
      const x = -70 + lane + Math.sin(t * 2.4 + i * 1.9) * 2.2;
      const y0 = -158 + ph * 64;
      const len = 12 + (i % 2) * 8;
      const a = Math.sin(ph * Math.PI) * 0.42;
      g.moveTo(x, y0).lineTo(x + Math.sin(t * 3 + i) * 1.5, y0 + len)
        .stroke({ width: 2.2, color: 0xf4fcff, alpha: a, cap: 'round' });
    }
    // Bọt sóng & sương mù nhẹ chân thác trên
    for (let i = 0; i < 4; i++) {
      const rp = (t * 0.48 + i / 4) % 1;
      g.ellipse(-64 + (i - 1.5) * 6, -84, 6 + rp * 22, 2.4 + rp * 9)
        .stroke({ width: 1.4, color: 0xffffff, alpha: 0.36 * (1 - rp) });
      g.circle(-66 + Math.sin(t * 1.4 + i * 2.1) * 12, -84 - rp * 10, 5 + rp * 7)
        .fill({ color: 0xf0fbff, alpha: 0.16 * Math.sin(rp * Math.PI) });
    }

    // 2. Dòng suối uốn lượn giữa đảo: vệt bọt trắng mềm (foam streaks) + ánh lấp lánh chạy dọc STREAM_PTS
    for (let i = 0; i < 16; i++) {
      const u = ((t * 0.24 + i / 16) % 1) * (STREAM_PTS.length - 1);
      const seg = Math.min(STREAM_PTS.length - 2, Math.floor(u));
      const f = u - seg;
      const x0 = STREAM_PTS[seg][0], y0 = STREAM_PTS[seg][1];
      const x1 = STREAM_PTS[seg + 1][0], y1 = STREAM_PTS[seg + 1][1];
      const dx = x1 - x0, dy = y1 - y0;
      const d = Math.hypot(dx, dy) || 1;
      const ux = dx / d, uy = dy / d;
      const perp = ((i % 3) - 1) * 6 + Math.sin(t * 2.3 + i) * 3;
      const px = lerp(x0, x1, f) - uy * perp;
      const py = lerp(y0, y1, f) + ux * perp;
      const streakLen = 7 + (i % 3) * 4;
      const fade = Math.sin(clamp(u / (STREAM_PTS.length - 1), 0, 1) * Math.PI);
      g.moveTo(px - ux * streakLen * 0.5, py - uy * streakLen * 0.5)
        .lineTo(px + ux * streakLen * 0.5, py + uy * streakLen * 0.5)
        .stroke({ width: 1.8 + (i % 2) * 0.7, color: 0xffffff, alpha: 0.34 * fade, cap: 'round' });
      if (i % 3 === 0) {
        const spark = 0.35 + 0.65 * Math.abs(Math.sin(t * 4.5 + i * 1.7));
        g.moveTo(px - 3.5, py).lineTo(px + 3.5, py).moveTo(px, py - 2.5).lineTo(px, py + 2.5)
          .stroke({ width: 1.1, color: this.genesisK > 0.4 ? 0xb8f0ff : 0xfff8d6, alpha: 0.58 * spark });
      }
    }

    // 3. Thác nước lớn bên phải đổ xuống biển mây (x ≈ +232, y từ +124 đến +316): vệt bọt dài + sương mù bốc lên
    for (let i = 0; i < 16; i++) {
      const ph = (t * 0.88 + i / 16) % 1;
      const lane = ((i % 5) - 2) * 10;
      const x = 232 + lane + Math.sin(t * 2.1 + i * 1.3) * 2.6;
      const y = 124 + ph * 176;
      const streakLen = 16 + (i % 3) * 10;
      const a = Math.sin(ph * Math.PI) * 0.44;
      g.moveTo(x, y).lineTo(x + Math.sin(t * 2.5 + i) * 1.8, y + streakLen)
        .stroke({ width: 2.2 + (i % 2) * 1.1, color: 0xf6fdff, alpha: a, cap: 'round' });
    }
    // Bọt trắng ở miệng thác lớn
    for (let i = 0; i < 5; i++) {
      const ph = (t * 0.6 + i / 5) % 1;
      const bx = 212 + i * 10 + Math.sin(t * 2 + i) * 3;
      g.ellipse(bx, 125 + ph * 5, 5 + ph * 4, 2.5 + ph * 2)
        .fill({ color: 0xffffff, alpha: 0.32 * (1 - ph) });
    }
    // Làn sương mù trắng + bụi tinh tú phát quang nhẹ ở chân thác lớn (232, 312) hòa mượt vào không gian xung quanh
    const gk = this.genesisK;
    const mistCol = gk > 0.35
      ? (this.cosmicWeather === 'solar_storm' ? 0x8efae0 : 0xc4d8ff)
      : lerpColor(0xf4fbff, 0xbfd8ff, this.nightK * 0.65);
    for (let i = 0; i < 12; i++) {
      const ph = (t * 0.36 + i / 12) % 1;
      const spread = (i % 2 === 0 ? 1 : -1) * (10 + ph * 48) + Math.sin(t * 1.2 + i * 1.7) * 14;
      const bx = 232 + spread;
      const by = 314 - ph * 42;
      const r = 13 + ph * 28;
      const a = Math.sin(ph * Math.PI) * 0.24;
      g.ellipse(bx, by, r * 1.32, r * 0.74).fill({ color: mistCol, alpha: a });
      g.ellipse(bx, by - 4, r * 0.74, r * 0.45).fill({ color: 0xffffff, alpha: a * 0.82 });
    }
    // Dải bụi tinh tú / sương phát quang tỏa nhẹ ở chân thác lớn
    for (let i = 0; i < 10; i++) {
      const ph = (t * 0.42 + i / 10) % 1;
      const sx = 232 + Math.sin(t * 1.5 + i * 2.3) * (24 + ph * 34);
      const sy = 312 - ph * 46;
      const sa = Math.sin(ph * Math.PI) * (0.34 + gk * 0.42 + this.nightK * 0.22);
      const sc = gk > 0.35 ? (i % 2 ? 0x9ef0ff : 0xe4b8ff) : (i % 2 ? 0xffffff : 0xd6f4ff);
      g.circle(sx, sy, 4.2 * (1 - ph * 0.4)).fill({ color: sc, alpha: sa * 0.28 });
      g.circle(sx, sy, 1.5 + (i % 2) * 0.8).fill({ color: 0xffffff, alpha: sa * 0.85 });
    }
  }

  /** Đồng bộ màu phản chiếu mặt nước (uReflectTint & uSurge) theo thời tiết Hạ Giới và Cõi Ngân Hà */
  private syncWaterReflections(dt: number) {
    const gk = this.genesisK;
    this.waterFilter.time = this.t;
    this.waterFilter.astral = gk;

    const lowerReflect = lerpColor(
      lerpColor(0xffe8a6, 0x9cc8ff, this.nightK), // Ngày Nắng (vàng ấm) -> Đêm Trăng (trăng bạc xanh)
      0xa6c8e8,                                    // Mưa Bão
      this.stormK,
    );
    const auroraPhase = 0.5 + 0.5 * Math.sin(this.t * 1.3);
    const cosmicReflect = this.cosmicWeather === 'solar_storm'
      ? lerpColor(0x52f2cc, 0xc66cff, auroraPhase) // Bão Từ Vũ Trụ (cực quang ngọc lục bảo - tím)
      : this.cosmicWeather === 'meteor'
        ? lerpColor(0x88dcff, 0xfff0b8, this.meteors.length > 0 ? 0.55 : 0.18) // Mưa Sao Băng
        : 0xa482ff; // Tinh Vân (tím lam)

    const meteorPulse = gk > 0.2 && this.cosmicWeather === 'meteor' && this.meteors.length > 0
      ? Math.min(0.45, this.meteors.length * 0.22)
      : 0;
    const stormSurge = Math.max(0, this.flash) * (1 - gk);
    const cosmicSurge = this.cosmicLightning * gk;
    const totalSurge = Math.min(1, Math.max(stormSurge, cosmicSurge, meteorPulse));

    let targetReflect = lerpColor(lowerReflect, cosmicReflect, gk);
    if (totalSurge > 0.05) {
      targetReflect = lerpColor(targetReflect, 0xdcf4ff, Math.min(1, totalSurge * 0.85));
    }
    this.curWaterReflect = lerpColor(this.curWaterReflect, targetReflect, 1 - Math.exp(-dt * 4.5));
    this.waterFilter.setReflectTintHex(this.curWaterReflect);
    this.waterFilter.surge = totalSurge;
  }

  /** Vòng hào quang định vị mờ dịu (alpha ~0.18) dưới mặt cỏ khi rà chuột qua 5 vùng nguyên tố */
  private drawZoneHover(dt: number) {
    const g = this.zoneHoverG;
    g.clear();
    const kSmooth = 1 - Math.exp(-dt * 8.5);
    for (const z of ZONES) {
      const target = this.hoveredZone === z.el ? 1 : 0;
      this.zoneHoverK[z.el] = lerp(this.zoneHoverK[z.el], target, kSmooth);
      const hk = this.zoneHoverK[z.el];
      if (hk < 0.01) continue;
      const col = ELEMENT_INFO[z.el].color;
      const pulse = 0.92 + Math.sin(this.t * 3.4 + z.x * 0.02) * 0.08;
      const rx = z.r * 0.96 * pulse;
      const ry = z.r * 0.54 * pulse;
      g.ellipse(z.x, z.y, rx, ry).fill({ color: col, alpha: 0.14 * hk });
      g.ellipse(z.x, z.y, rx * 1.02, ry * 1.02).stroke({ width: 2.2, color: col, alpha: 0.26 * hk });
      g.ellipse(z.x, z.y, rx * 0.72, ry * 0.72).stroke({ width: 1.2, color: 0xffffff, alpha: 0.18 * hk });
    }
  }

  /** Hào quang viền khí quyển (Atmospheric Rim Glow) quanh vách đá Đảo Mây + đồng bộ ánh sáng mặt đảo theo thời tiết */
  private drawAtmosphericRim(dt: number) {
    const gk = this.genesisK;
    // Chọn màu hào quang & tông ánh sáng mặt đảo theo Hạ Giới hoặc Cõi Ngân Hà
    const lowerRim = lerpColor(lerpColor(0xffdf8a, 0x6ea8ff, this.nightK), 0x7394b8, this.stormK);
    const lowerTint = lerpColor(lerpColor(0xfffaf0, 0xc0ccf0, this.nightK), 0x9aa6b8, this.stormK);
    const cosmicRim = this.cosmicWeather === 'solar_storm'
      ? 0x4ef5c8
      : this.cosmicWeather === 'meteor'
        ? 0x76dcff
        : 0xa86bff;
    const cosmicTint = this.cosmicWeather === 'solar_storm'
      ? 0xd4ecff
      : this.cosmicWeather === 'meteor'
        ? 0xdceeff
        : 0xddd4ff;

    let targetRim = lerpColor(lowerRim, cosmicRim, gk);
    let targetTint = lerpColor(lowerTint, cosmicTint, gk);
    // Chớp sáng đồng bộ khi có sét bão hoặc sét cực quang
    const flashBoost = Math.max(Math.max(0, this.flash) * (1 - gk), this.cosmicLightning * gk);
    if (flashBoost > 0.02) {
      targetRim = lerpColor(targetRim, 0xeef6ff, Math.min(1, flashBoost * 0.85));
      targetTint = lerpColor(targetTint, 0xffffff, Math.min(1, flashBoost * 0.6));
    }

    const kSmooth = 1 - Math.exp(-dt * 3.5);
    this.curRimColor = lerpColor(this.curRimColor, targetRim, kSmooth);
    this.curIslandTint = lerpColor(this.curIslandTint, targetTint, kSmooth);

    if (this.islandSprite) this.islandSprite.tint = this.curIslandTint;
    if (this.waterSprite) this.waterSprite.tint = this.curIslandTint;

    const g = this.rimGlowG;
    g.clear();
    const pulse = 0.86 + Math.sin(this.t * 1.4) * 0.14 + flashBoost * 0.45;
    const baseAlpha = (0.14 + gk * 0.12 + this.nightK * 0.05) * pulse;
    // Hào quang mềm bao quanh viền trên & chóp đá lơ lửng phía dưới Đảo Mây
    g.ellipse(0, 18, RX * 1.07, RY * 1.12).fill({ color: this.curRimColor, alpha: baseAlpha * 0.42 });
    g.ellipse(0, 4, RX * 1.01, RY * 1.03).stroke({ width: 16, color: this.curRimColor, alpha: baseAlpha * 0.55 });
    g.ellipse(0, 128, RX * 0.62, 165).fill({ color: this.curRimColor, alpha: baseAlpha * 0.36 });
    g.ellipse(0, 4, RX * 0.99, RY * 0.99).stroke({ width: 5, color: 0xffffff, alpha: baseAlpha * 0.35 });

    // Ánh sáng khí quyển dịu chiếu lên mặt trên đảo
    const lg = this.islandLightG;
    lg.clear();
    lg.ellipse(-30, -32, RX * 0.78, RY * 0.66)
      .fill({ color: this.curRimColor, alpha: (0.045 + gk * 0.035 + flashBoost * 0.08) * pulse });
  }

  /** Cập nhật bóng mây trôi ngang qua thảm cỏ Đảo Mây (chỉ hiện ở Hạ Giới, đồng bộ tốc độ gió) */
  private updateCloudShadows(dt: number) {
    const gk = this.genesisK;
    const visAlpha = Math.max(0, (1 - gk * 1.4) * (1 - this.nightK * 0.55));
    this.cloudShadowLayer.visible = visAlpha > 0.02;
    if (!this.cloudShadowLayer.visible) return;
    this.cloudShadowLayer.alpha = visAlpha;
    const windMult = 1 + this.stormK * 1.55;
    for (const cs of this.cloudShadows) {
      cs.x += cs.speed * windMult * dt;
      if (cs.x - cs.rx > RX + 140) {
        cs.x = -RX - cs.rx - rand(40, 180);
        cs.y = rand(-RY * 0.72, RY * 0.72);
      }
      cs.g.position.set(cs.x, cs.y);
    }
  }

  /** Kiểm tra tọa độ local trên đảo có nằm trên Hồ Nguồn Thủy, dòng suối hoặc 2 thác nước không */
  private isPointInWater(x: number, y: number): boolean {
    // Hồ Nguồn Thủy
    if (Math.hypot((x + 52) / 58, (y + 84) / 28) <= 1) return true;
    // Thác nước nhỏ phía trên
    if (distToSegment(x, y, -70, -160, -64, -84) <= 22) return true;
    // Dòng suối uốn lượn giữa đảo
    for (let i = 0; i < STREAM_PTS.length - 1; i++) {
      const [x1, y1] = STREAM_PTS[i], [x2, y2] = STREAM_PTS[i + 1];
      if (distToSegment(x, y, x1, y1, x2, y2) <= 26) return true;
    }
    // Thác nước lớn bên phải
    if (distToSegment(x, y, 232, 120, 232, 320) <= 36) return true;
    return false;
  }

  /** Xử lý click trực tiếp lên môi trường Đảo Mây (khi không bấm trúng rồng hoặc cổng) */
  private handleIslandClick(gx: number, gy: number) {
    const p = this.objects.toLocal({ x: gx, y: gy });
    const inWater = this.isPointInWater(p.x, p.y);
    const inIsland = Math.hypot(p.x / (RX * 1.02), p.y / (RY * 1.06)) <= 1;

    if (inWater) {
      const drops = Array.from({ length: 12 }, (_, i) => {
        const ang = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
        const spd = rand(55, 120);
        return {
          x: p.x + rand(-6, 6),
          y: p.y + rand(-3, 3),
          vx: Math.cos(ang) * spd * 0.75 + rand(-18, 18),
          vy: Math.sin(ang) * spd - rand(25, 55),
          r: rand(1.8, 3.6),
          col: i % 2 === 0 ? 0xffffff : 0x8be4ff,
        };
      });
      this.waterSplashes.push({ x: p.x, y: p.y, age: 0, max: 1.25, drops });
      if (this.waterSplashes.length > 8) this.waterSplashes.shift();
    }

    if (!inIsland && !inWater) return;

    // Tìm vùng nguyên tố chứa điểm click
    let hitZone: Zone | null = null;
    let bestD = Infinity;
    for (const z of ZONES) {
      const nd = Math.hypot((p.x - z.x) / (z.r * 1.18), (p.y - z.y) / (z.r * 0.78));
      if (nd <= 1.0 && nd < bestD) {
        bestD = nd;
        hitZone = z;
      }
    }
    if (hitZone) {
      const col = ELEMENT_INFO[hitZone.el].color;
      const particles = Array.from({ length: 20 }, (_, i) => {
        const a = (i / 20) * Math.PI * 2 + rand(-0.18, 0.18);
        const spd = rand(42, 115);
        return {
          x: p.x,
          y: p.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd * 0.55 - rand(32, 78),
          r: rand(2.2, 4.4),
          col: i % 3 === 0 ? 0xffffff : col,
        };
      });
      this.zoneBursts.push({ x: p.x, y: p.y, col, age: 0, max: 1.15, particles });
      if (this.zoneBursts.length > 6) this.zoneBursts.shift();

      const label = new Text({
        text: `✦ ${hitZone.name} ✦`,
        style: {
          fontFamily: 'Baloo 2, Nunito, sans-serif',
          fontSize: 15,
          fontWeight: '800',
          fill: 0xfff8e6,
          stroke: { color: lerpColor(col, 0x161224, 0.72), width: 4 },
        },
      });
      label.anchor.set(0.5);
      label.position.set(p.x, p.y - 14);
      label.alpha = 0;
      this.zoneLabelLayer.addChild(label);
      this.floatingLabels.push({ text: label, startY: p.y - 14, age: 0, max: 1.75 });
    }
  }

  /** Cập nhật & vẽ hiệu ứng click mặt nước (3 vòng sóng + tia nước) và cộng hưởng 5 vùng nguyên tố */
  private updateClickEffects(dt: number) {
    const g = this.clickFxG;
    const gl = this.clickFxGlow;
    g.clear();
    gl.clear();

    // 1. Sóng đồng tâm (3 vòng) + tia nước bắn lên khi click vùng nước
    for (let i = this.waterSplashes.length - 1; i >= 0; i--) {
      const sp = this.waterSplashes[i];
      sp.age += dt;
      if (sp.age >= sp.max) { this.waterSplashes.splice(i, 1); continue; }
      for (let ring = 0; ring < 3; ring++) {
        const delay = ring * 0.14;
        const u = (sp.age - delay) / (sp.max - delay);
        if (u <= 0 || u >= 1) continue;
        const ease = 1 - Math.pow(1 - u, 2.2);
        const rx = 8 + ease * (48 + ring * 10);
        const ry = 3.5 + ease * (20 + ring * 4);
        const a = (1 - u) * (0.78 - ring * 0.14);
        g.ellipse(sp.x, sp.y, rx, ry).stroke({ width: 2.2 * (1 - u) + 0.6, color: 0xffffff, alpha: a });
        gl.ellipse(sp.x, sp.y, rx * 0.96, ry * 0.96).stroke({ width: 3.5 * (1 - u), color: 0x7ce4ff, alpha: a * 0.55 });
      }
      for (const d of sp.drops) {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vy += 260 * dt;
        const lifeK = clamp(1 - sp.age / 0.72, 0, 1);
        if (lifeK > 0) {
          g.circle(d.x, d.y, d.r * lifeK).fill({ color: d.col, alpha: 0.9 * lifeK });
          gl.circle(d.x, d.y, d.r * 1.9 * lifeK).fill({ color: 0x8be4ff, alpha: 0.28 * lifeK });
        }
      }
    }

    // 2. Cộng hưởng địa hình 5 vùng nguyên tố: ánh sáng mặt đất rực lên + bùng nổ hạt nguyên tố
    for (let i = this.zoneBursts.length - 1; i >= 0; i--) {
      const b = this.zoneBursts[i];
      b.age += dt;
      if (b.age >= b.max) { this.zoneBursts.splice(i, 1); continue; }
      const u = b.age / b.max;
      const flashA = Math.sin(Math.min(1, u * 1.4) * Math.PI) * (1 - u * 0.6);
      const rad = 18 + (1 - Math.pow(1 - u, 2.5)) * 78;
      gl.ellipse(b.x, b.y, rad * 1.15, rad * 0.52).fill({ color: b.col, alpha: 0.24 * flashA });
      gl.ellipse(b.x, b.y, rad, rad * 0.44).stroke({ width: 3 * (1 - u) + 0.8, color: b.col, alpha: 0.8 * (1 - u) });
      gl.ellipse(b.x, b.y, rad * 0.65, rad * 0.28).stroke({ width: 1.8 * (1 - u), color: 0xffffff, alpha: 0.7 * (1 - u) });
      for (const pt of b.particles) {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= Math.exp(-dt * 2.2);
        pt.vy += 85 * dt;
        const pa = 1 - u;
        gl.circle(pt.x, pt.y, pt.r * 2.1 * pa).fill({ color: pt.col, alpha: 0.26 * pa });
        gl.circle(pt.x, pt.y, pt.r * pa).fill({ color: 0xffffff, alpha: 0.92 * pa });
      }
    }

    // 3. Tên vùng đất nổi mượt mà rồi mờ dần
    for (let i = this.floatingLabels.length - 1; i >= 0; i--) {
      const fl = this.floatingLabels[i];
      fl.age += dt;
      if (fl.age >= fl.max) {
        fl.text.destroy();
        this.floatingLabels.splice(i, 1);
        continue;
      }
      const u = fl.age / fl.max;
      const fadeIn = clamp(u / 0.16, 0, 1);
      const fadeOut = clamp((1 - u) / 0.35, 0, 1);
      fl.text.alpha = fadeIn * fadeOut;
      fl.text.y = fl.startY - (1 - Math.pow(1 - u, 2)) * 34;
      fl.text.scale.set(0.88 + fadeIn * 0.12);
    }
  }

  /** Hạt tinh hoa bay lơ lửng theo màu nguyên tố tại 5 khu vực; tăng tốc bay lên mượt khi rà chuột vào vùng đó */
  private drawShrineAmbient(dt: number) {
    const g = this.shrineGlowG;
    g.clear();
    const t = this.t;
    const nightBoost = 1 + this.nightK * 0.65 + this.genesisK * 0.5;
    for (const z of ZONES) {
      const col = ELEMENT_INFO[z.el].color;
      const hk = this.zoneHoverK[z.el];
      this.zoneEssencePhase[z.el] = (this.zoneEssencePhase[z.el] + dt * (0.24 + hk * 0.44)) % 1000;
      const basePh = this.zoneEssencePhase[z.el];
      const count = hk > 0.15 ? 8 : 5;
      for (let i = 0; i < count; i++) {
        const ph = (basePh + i / count + z.x * 0.01) % 1;
        const px = z.x + Math.sin(t * (1.2 + hk * 0.8) + i * 2.3 + z.y) * (34 + hk * 10);
        const py = z.y + 8 - ph * (68 + hk * 24);
        const a = Math.sin(ph * Math.PI) * (0.48 + hk * 0.28) * nightBoost;
        const r = (1.8 + (i % 2) * 1.1) * (1 + hk * 0.25);
        g.circle(px, py, r).fill({ color: i % 2 ? 0xffffff : col, alpha: Math.min(0.92, a) });
      }
    }
  }

  /** Hệ sinh thái & thời tiết động: tia nắng/cánh hoa/đom đóm (Ngày Nắng), phát quang (Đêm Trăng), gợn mưa (Mưa Bão) */
  private drawEnvironmentFx(dt: number, w: number, h: number) {
    const g = this.envFxG;
    const gl = this.envFxGlow;
    const sr = this.sunRaysG;
    g.clear(); gl.clear(); sr.clear();
    const t = this.t;
    const sunnyK = Math.max(0, 1 - this.nightK - this.stormK - this.genesisK * 0.8);

    // 1. Tia nắng xiên ấm áp (Ngày Nắng)
    if (sunnyK > 0.04) {
      for (let i = 0; i < 3; i++) {
        const bx = w * (0.18 + i * 0.28) + Math.sin(t * 0.25 + i) * 35;
        sr.poly([bx, 0, bx + 110, 0, bx - 140, h, bx - 250, h])
          .fill({ color: 0xfff2c2, alpha: 0.045 * sunnyK });
      }
      // Cánh hoa bay theo gió nhẹ
      for (const p of this.petals) {
        p.x += (p.vx + Math.sin(t * 1.5 + p.rot) * 8) * dt;
        p.y += p.vy * dt;
        p.rot += dt * 1.8;
        if (p.x > RX + 40 || p.y > RY + 40) { p.x = rand(-RX - 40, RX * 0.4); p.y = rand(-RY - 50, -RY * 0.2); }
        g.ellipse(p.x, p.y, 4.2, 2.2).fill({ color: p.col, alpha: 0.72 * sunnyK });
      }
    }

    // 2. Đom đóm & đốm tinh hoa vàng xanh (Ngày Nắng & Đêm Trăng phát quang rõ rệt)
    const fireflyK = Math.max(sunnyK * 0.75, this.nightK * 1.15, this.genesisK * 0.9);
    if (fireflyK > 0.05) {
      for (const f of this.fireflies) {
        f.ph += dt * f.speed;
        const fx = f.x + Math.sin(f.ph) * 26;
        const fy = f.y + Math.cos(f.ph * 0.8) * 14 - 18;
        const blink = 0.45 + Math.sin(t * 3.2 + f.ph) * 0.55;
        const col = this.nightK > 0.4 ? 0x8affc1 : 0xe8ff7a;
        gl.circle(fx, fy, f.r * 3.2).fill({ color: col, alpha: 0.14 * blink * fireflyK });
        gl.circle(fx, fy, f.r).fill({ color: 0xffffff, alpha: 0.85 * blink * fireflyK });
      }
    }

    // 3. Gợn nước mưa rơi trên mặt đất khi Mưa Bão
    if (this.stormK > 0.05) {
      for (const r of this.rainRipples) {
        r.t += dt * 1.35;
        if (r.t >= 1) {
          r.t = 0;
          const p = clampIsland(rand(-RX * 0.85, RX * 0.85), rand(-RY * 0.75, RY * 0.75), 0.88);
          r.x = p.x; r.y = p.y;
        }
        g.ellipse(r.x, r.y, 3 + r.t * 16, 1.2 + r.t * 6)
          .stroke({ width: 1.2, color: 0xd8ecff, alpha: 0.45 * (1 - r.t) * this.stormK });
      }
    }
  }

  // ---- địa hình biến đổi khi rồng nghỉ hoặc cộng hưởng Tương Sinh
  private updateEffects(dt: number) {
    // 1. Khi rồng ngủ
    for (const a of this.actors.values()) {
      if (TIER_INFO[a.sp.tier].order >= 3 && a.state === 'sleep' && !a.held && !a.fxMade && a.sleepT > 2.2) {
        a.fxMade = true;
        for (const el of a.sp.elements) {
          const kind = FX_OF_ELEMENT[el];
          let x = a.x + (a.sp.elements.length > 1 ? (el === a.sp.elements[0] ? -28 : 30) : 0);
          let y = a.y + 2;
          if (kind === 'ice' && Math.abs(x - streamX(y)) < 85) x = streamX(y);
          const cnt = kind === 'crystal' ? 6 : kind === 'moss' ? 9 : kind === 'bloom' ? 8 : 6;
          const seeds = Array.from({ length: cnt }, () => ({ ox: rand(-36, 36), oy: rand(-12, 12), r: Math.random() }));
          this.effects.push({ x, y, kind, owner: a.inst.uid, grow: 0, seeds });
        }
      }
    }
    // 2. Khi 2 rồng Tương Sinh đứng gần nhau -> tự động biến đổi mặt đất xung quanh
    const activeLinkOwners = new Set<string>();
    for (const l of this.links) {
      const A = this.actors.get(l.a), B = this.actors.get(l.b);
      if (!A || !B) continue;
      const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2 + 2;
      for (const el of [l.from, l.to]) {
        const owner = A.sp.elements.includes(el) ? A : B;
        if (TIER_INFO[owner.sp.tier].order < 3) continue; // chỉ Cổ Đại / Sử Thi / Huyền Thoại mới biến đổi địa hình
        const oid = `link:${l.a}:${l.b}:${el}`;
        activeLinkOwners.add(oid);
        const existing = this.effects.find((e) => e.owner === oid);
        const kind = FX_OF_ELEMENT[el];
        let tx = mx + (el === l.from ? -26 : 26);
        const ty = my;
        if (kind === 'ice' && Math.abs(tx - streamX(ty)) < 110) tx = streamX(ty);
        if (existing) {
          existing.x = lerp(existing.x, tx, 1 - Math.exp(-dt * 3));
          existing.y = lerp(existing.y, ty, 1 - Math.exp(-dt * 3));
        } else {
          const cnt = kind === 'crystal' ? 6 : kind === 'moss' ? 9 : kind === 'bloom' ? 8 : 6;
          const seeds = Array.from({ length: cnt }, () => ({ ox: rand(-34, 34), oy: rand(-11, 11), r: Math.random() }));
          this.effects.push({ x: tx, y: ty, kind, owner: oid, grow: 0, seeds, fromLink: true });
        }
      }
    }
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      let active = false;
      if (e.fromLink) {
        active = activeLinkOwners.has(e.owner);
      } else {
        const o = this.actors.get(e.owner);
        active = !!o && o.state === 'sleep' && !o.held;
      }
      e.grow = active ? Math.min(1, e.grow + dt / (e.fromLink ? 1.8 : 3)) : e.grow - dt / 8;
      if (e.grow <= 0 && !active) this.effects.splice(i, 1);
    }
  }

  private drawEffects() {
    const g = this.fxG, gl = this.fxGlow;
    g.clear(); gl.clear();
    gl.blendMode = 'add';
    const t = this.t;
    for (const e of this.effects) {
      const s = Math.min(1, e.grow) ;
      const ease = s * s * (3 - 2 * s);
      switch (e.kind) {
        case 'ice':
          g.ellipse(e.x, e.y, 66 * ease, 27 * ease).fill({ color: 0xc8ecff, alpha: 0.85 * ease }).stroke({ width: 2.5, color: 0xffffff, alpha: 0.9 * ease });
          g.ellipse(e.x - 8, e.y - 3, 42 * ease, 15 * ease).fill({ color: 0xf0fbff, alpha: 0.7 * ease });
          for (const sd of e.seeds) g.moveTo(e.x, e.y).lineTo(e.x + sd.ox * 1.5 * ease, e.y + sd.oy * ease).stroke({ width: 1, color: 0x8fcdee, alpha: 0.7 * ease });
          for (const sd of e.seeds) gl.circle(e.x + sd.ox * 1.4, e.y + sd.oy, (1.5 + Math.sin(t * 4 + sd.r * 9) * 1.2) * ease + 0.5).fill({ color: 0xffffff, alpha: 0.9 * ease });
          break;
        case 'moss':
          g.ellipse(e.x, e.y, 60 * ease, 24 * ease).fill({ color: 0x2f7a46, alpha: 0.7 * ease });
          for (const sd of e.seeds) g.ellipse(e.x + sd.ox, e.y + sd.oy, 10 * ease, 5 * ease).fill({ color: 0x4fc267, alpha: 0.8 * ease });
          for (const sd of e.seeds) {
            const p = 0.6 + Math.sin(t * 2 + sd.r * 8) * 0.4;
            gl.circle(e.x + sd.ox, e.y + sd.oy - 2, 12 * ease).fill({ color: 0x6dffa0, alpha: 0.16 * p * ease });
            gl.circle(e.x + sd.ox, e.y + sd.oy - 2, 3.2 * ease).fill({ color: 0xc8ffd8, alpha: 0.95 * p * ease });
          }
          break;
        case 'crystal':
          g.ellipse(e.x, e.y + 2, 50 * ease, 18 * ease).fill({ color: 0x6a7a99, alpha: 0.35 * ease });
          for (const sd of e.seeds.slice().sort((a, b) => a.oy - b.oy)) {
            const bx = e.x + sd.ox, by = e.y + sd.oy + 4, h = (14 + sd.r * 26) * ease, w = (4 + sd.r * 3) * ease + 0.5;
            const col = sd.r > 0.5 ? 0x8fe8ff : 0xc9b8ff;
            g.poly([bx - w, by, bx - w * 0.4, by - h * 0.8, bx, by - h, bx + w * 0.6, by - h * 0.75, bx + w, by]).fill(col).stroke({ width: 1.2, color: 0xffffff, alpha: 0.75 });
            g.poly([bx, by - h, bx + w * 0.6, by - h * 0.75, bx + w, by, bx + 1, by]).fill({ color: 0xffffff, alpha: 0.3 });
            gl.circle(bx, by - h * 0.6, 12 * ease).fill({ color: col, alpha: (0.12 + Math.sin(t * 2.5 + sd.r * 7) * 0.05) * ease });
          }
          break;
        case 'ember':
          g.ellipse(e.x, e.y, 58 * ease, 23 * ease).fill({ color: 0x4a1f16, alpha: 0.75 * ease });
          for (const sd of e.seeds) g.moveTo(e.x, e.y).lineTo(e.x + sd.ox, e.y + sd.oy).lineTo(e.x + sd.ox * 1.5, e.y + sd.oy * 1.2).stroke({ width: 2, color: 0xff7a2a, alpha: 0.95 * ease });
          for (const sd of e.seeds) {
            const k = (t * 0.5 + sd.r) % 1;
            gl.circle(e.x + sd.ox + Math.sin(t * 3 + sd.r * 9) * 4, e.y + sd.oy - k * 40, 2.3 * (1 - k)).fill({ color: 0xffb84a, alpha: 0.95 * ease * (1 - k) });
            gl.circle(e.x + sd.ox, e.y + sd.oy, 9 * ease).fill({ color: 0xff6a1f, alpha: 0.14 * ease });
          }
          break;
        case 'bloom':
          g.ellipse(e.x, e.y, 58 * ease, 22 * ease).fill({ color: 0xc89a3a, alpha: 0.45 * ease });
          for (const sd of e.seeds) {
            const x = e.x + sd.ox, y = e.y + sd.oy;
            for (let k = 0; k < 5; k++) { const a = k * 1.2566 + t * 0.3; g.circle(x + Math.cos(a) * 4 * ease, y + Math.sin(a) * 2.4 * ease - 3, 2.6 * ease).fill(0xffe27a); }
            g.circle(x, y - 3, 2 * ease).fill(0xe8841c);
            gl.circle(x, y - 3, 8 * ease).fill({ color: 0xffd25a, alpha: 0.13 * ease });
          }
          break;
      }
    }
  }

  // ---- Tương Sinh: luồng sáng nối giữa 2 rồng
  private updateLinks(dt: number) {
    const g = this.linkG;
    g.clear();
    g.blendMode = 'add';
    const list = [...this.actors.values()];
    const links: LinkInfo[] = [];
    for (const a of list) a.linked = 0;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const A = list[i], B = list[j];
        if (A.held || B.held) continue;
        if (TIER_INFO[A.sp.tier].order < 2 || TIER_INFO[B.sp.tier].order < 2) continue; // tia Tương Sinh: từ Quý Hiếm trở lên
        if (Math.hypot(A.x - B.x, (A.y - B.y) * 1.6) > 170) continue;
        let found: { from: Element; to: Element } | null = null;
        for (const x of A.sp.elements) for (const y of B.sp.elements) {
          if (isSinh(x, y)) found = { from: x, to: y };
          else if (isSinh(y, x)) found = { from: y, to: x };
          if (found) break;
        }
        if (!found) continue;
        A.linked++; B.linked++;
        links.push({ a: A.inst.uid, b: B.inst.uid, from: found.from, to: found.to });
        const x1 = A.x, y1 = A.y - A.z - 30 * A.speciesScale, x2 = B.x, y2 = B.y - B.z - 30 * B.speciesScale;
        const mx = (x1 + x2) / 2, my = Math.min(y1, y2) - 26 - Math.abs(x1 - x2) * 0.1;
        const c1 = ELEMENT_INFO[found.from].color, c2 = ELEMENT_INFO[found.to].color;
        const src = A.sp.elements.includes(found.from) ? A : B;
        const flow = src === A ? 1 : -1;
        g.moveTo(x1, y1).quadraticCurveTo(mx, my, x2, y2).stroke({ width: 9, color: c1, alpha: 0.12 });
        g.moveTo(x1, y1).quadraticCurveTo(mx, my, x2, y2).stroke({ width: 3, color: c2, alpha: 0.55 });
        for (let k = 0; k < 5; k++) {
          let u = (this.t * 0.55 + k / 5) % 1;
          if (flow < 0) u = 1 - u;
          const ix = (1 - u) * (1 - u) * x1 + 2 * (1 - u) * u * mx + u * u * x2;
          const iy = (1 - u) * (1 - u) * y1 + 2 * (1 - u) * u * my + u * u * y2;
          g.circle(ix, iy, 5).fill({ color: lerpColor(c1, c2, u), alpha: 0.35 });
          g.circle(ix, iy, 2.2).fill({ color: 0xffffff, alpha: 0.95 });
        }
      }
    }
    const key = links.map((l) => l.a + l.b + l.from + l.to).join('|');
    if (key !== this.linkKey) { this.linkKey = key; this.links = links; this.cb.onLinks(links); }
  }

  // ---- Tinh Hoa Ngũ Hành + hiệu ứng +1 bay vút từ rồng
  private spawnFloatingEssence(a: Actor, el: Element) {
    if (this.floatingEssences.length >= 16) return;
    const col = ELEMENT_INFO[el].color;
    const c = new Container();
    const orb = new Graphics();
    orb.blendMode = 'add';
    orb.circle(-11, 0, 8.5).fill({ color: col, alpha: 0.38 });
    orb.circle(-11, 0, 4.2).fill({ color: col, alpha: 0.95 });
    orb.circle(-12, -1, 1.8).fill({ color: 0xffffff, alpha: 0.95 });

    const txt = new Text({
      text: '+1',
      style: {
        fontFamily: 'Baloo 2, Nunito, sans-serif',
        fontSize: 14,
        fontWeight: '800',
        fill: col,
        stroke: { color: 0x24160b, width: 3.5 },
      },
    });
    txt.anchor.set(0, 0.5);
    txt.position.set(-2, 0);

    c.addChild(orb, txt);
    const sx = a.x + rand(-14, 14);
    const sy = a.y - a.z - 52 * a.speciesScale;
    c.position.set(sx, sy);
    c.eventMode = 'none';
    this.zoneLabelLayer.addChild(c);
    this.floatingEssences.push({
      c, x: sx, y: sy,
      vx: rand(-26, -8),
      vy: rand(-58, -42),
      age: 0,
      max: 1.35,
    });
  }

  private updateFloatingEssences(dt: number) {
    for (let i = this.floatingEssences.length - 1; i >= 0; i--) {
      const f = this.floatingEssences[i];
      f.age += dt;
      if (f.age >= f.max) {
        f.c.destroy({ children: true });
        this.floatingEssences.splice(i, 1);
        continue;
      }
      const u = f.age / f.max;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vx -= 14 * dt; // hơi cong nhẹ hướng về cụm tài nguyên góc trên bên trái
      f.vy *= Math.exp(-dt * 0.6);
      const fadeIn = clamp(u / 0.14, 0, 1);
      const fadeOut = clamp((1 - u) / 0.38, 0, 1);
      f.c.position.set(f.x, f.y);
      f.c.alpha = fadeIn * fadeOut;
      f.c.scale.set(0.78 + fadeIn * 0.28 - u * 0.12);
    }
  }

  private updateProduction(dt: number) {
    for (const a of this.actors.values()) {
      let rate = 0.22 * (1 + (a.inst.level - 1) * 0.08) * TIER_INFO[a.sp.tier].essenceMult * (this.genesis ? 2 : 1);
      const zones = a.sp.elements.map(zoneOf);
      if (zones.some((z) => Math.hypot((a.x - z.x) / z.r, (a.y - z.y) / (z.r * 0.6)) < 1)) rate *= 1.3;
      if (a.state === 'sleep') rate *= 1.4;
      if (a.linked > 0) rate *= 1 + 0.8 * Math.min(2, a.linked); // Tương Sinh tăng tốc
      const gained = rate * dt;
      a.essenceAcc += gained;
      if (a.essenceAcc >= 1) {
        a.essenceAcc -= Math.floor(a.essenceAcc);
        const el = a.sp.elements[Math.floor(Math.random() * a.sp.elements.length)];
        this.spawnFloatingEssence(a, el);
      }
      for (const el of a.sp.elements) this.prodAcc[el] += gained / a.sp.elements.length;
    }
    this.prodTimer += dt;
    if (this.prodTimer >= 1) {
      this.prodTimer = 0;
      for (const el of Object.keys(this.prodAcc) as Element[]) {
        if (this.prodAcc[el] > 0) { this.cb.onEssence(el, this.prodAcc[el]); this.prodAcc[el] = 0; }
      }
    }
  }

  getState(uid: string) { return this.actors.get(uid)?.state ?? 'idle'; }
}
