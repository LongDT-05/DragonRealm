// Vẽ rồng 2D thủ tục (procedural) với chuyển động sóng sine: nhún thở, đuôi lượn, cánh vỗ.
import type { Graphics } from 'pixi.js';
import type { DragonSpecies } from '../data/dragons';

export type DragonState = 'idle' | 'walk' | 'run' | 'fly' | 'eat' | 'sleep';
export interface Pose { t: number; state: DragonState; walkPhase: number }

function shade(c: number, k: number) {
  const r = Math.max(0, Math.min(255, ((c >> 16) & 255) * k));
  const g = Math.max(0, Math.min(255, ((c >> 8) & 255) * k));
  const b = Math.max(0, Math.min(255, (c & 255) * k));
  return (r << 16) | (g << 8) | b;
}

/** Vẽ rồng nhìn sang phải, gốc toạ độ = giữa chân (mặt đất). */
export function drawDragon(g: Graphics, glow: Graphics, sp: DragonSpecies, p: Pose) {
  g.clear();
  glow.clear();
  const { t, state, walkPhase } = p;
  if (sp.aura) {
    const pulse = 0.6 + Math.sin(t * 2) * 0.15;
    glow.circle(0, -32, 66).fill({ color: sp.aura, alpha: 0.09 * pulse });
    glow.circle(0, -32, 46).fill({ color: sp.aura, alpha: 0.13 * pulse });
    glow.ellipse(0, -2, 52, 12).stroke({ width: 2, color: sp.aura, alpha: 0.5 * pulse });
    for (let i = 0; i < 5; i++) {
      const a = t * 0.9 + i * 1.2566;
      glow.circle(Math.cos(a) * 58, -32 + Math.sin(a) * 34, 2.6).fill({ color: 0xffffff, alpha: 0.8 });
    }
  }
  const c = sp.colors;
  const dark = shade(c.body, 0.62);
  const breath = Math.sin(t * 2.2);

  const sleeping = state === 'sleep';
  const flying = state === 'fly';
  const moving = state === 'walk' || state === 'run';
  const bodyY = sleeping ? -13 : flying ? -34 + Math.sin(t * 8) * 3 : -29 + (moving ? Math.abs(Math.sin(walkPhase)) * -2.5 : 0);
  const ry = (sleeping ? 12 : 16) + breath * (sleeping ? 1.6 : 1.1);
  const rx = sleeping ? 30 : 27;

  // ---- đuôi (chuỗi đoạn lượn sóng sine)
  let tx = -rx + 4, ty = bodyY + 3;
  let ang = Math.PI + (flying ? 0.15 : -0.2);
  const speed = moving ? 5 : flying ? 4 : 2.2;
  let tailEnd = { x: tx, y: ty, a: ang };
  for (let i = 0; i < 10; i++) {
    const w = 13 * (1 - i / 10) + 2;
    ang += Math.sin(t * speed - i * 0.55) * (0.06 + i * 0.012) + (sleeping ? -0.16 : 0.012);
    const nx = tx + Math.cos(ang) * 7.2;
    const ny = Math.min(-2, ty + Math.sin(ang) * 7.2) ;
    g.moveTo(tx, ty).lineTo(nx, ny).stroke({ width: w, color: c.body, cap: 'round', join: 'round' });
    if (i % 2 === 0) g.moveTo(tx, ty + w * 0.2).lineTo(nx, ny + w * 0.2).stroke({ width: Math.max(1, w * 0.35), color: c.belly, alpha: 0.5, cap: 'round' });
    tx = nx; ty = ny;
    tailEnd = { x: tx, y: ty, a: ang };
  }
  drawTailTip(g, glow, sp, tailEnd.x, tailEnd.y, tailEnd.a, t);

  // ---- cánh sau
  drawWing(g, sp, -2, bodyY - 12, t, state, true, dark);

  // ---- chân xa
  drawLegs(g, sp, bodyY, ry, walkPhase + Math.PI, state, dark, true);

  // ---- thân
  g.ellipse(0, bodyY, rx, ry).fill(c.body).stroke({ width: 1.6, color: dark, alpha: 0.5 });
  g.ellipse(3, bodyY + ry * 0.38, rx * 0.76, ry * 0.56).fill({ color: c.belly, alpha: 0.95 });
  g.ellipse(-7, bodyY - ry * 0.45, rx * 0.5, ry * 0.25).fill({ color: 0xffffff, alpha: 0.14 });
  // vân vảy
  for (let i = 0; i < 4; i++) {
    g.arc(-14 + i * 9, bodyY - 2, 5, 0.3, Math.PI - 0.3).stroke({ width: 1, color: dark, alpha: 0.25 });
  }

  // ---- gai lưng
  for (let i = 0; i < 5; i++) {
    const x = -18 + i * 8.5;
    const topY = bodyY - ry * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)) + 1;
    const h = 6 + Math.sin(t * 2 + i) * 0.8;
    g.poly([x - 3.5, topY, x, topY - h, x + 3.5, topY]).fill(c.armor && sp.armor ? c.armor : c.accent);
  }

  // ---- giáp bạc (Hắc Long)
  if (sp.armor && c.armor) {
    for (let i = 0; i < 5; i++) {
      const x = -17 + i * 8.5;
      g.ellipse(x, bodyY - 1, 4.4, ry * 0.78).fill({ color: c.armor, alpha: 0.55 }).stroke({ width: 1.3, color: 0xffffff, alpha: 0.75 });
    }
    g.ellipse(15, bodyY - 6, 9, 7.5).fill(c.armor).stroke({ width: 1.5, color: 0x8996a8 });
    g.ellipse(13, bodyY - 8, 4, 2.4).fill({ color: 0xffffff, alpha: 0.7 });
  }

  // ---- chân gần
  drawLegs(g, sp, bodyY, ry, walkPhase, state, c.body, false);

  // ---- cổ + đầu
  let hx = 36, hy = bodyY - 22 + Math.sin(t * 1.7) * 1.6;
  if (state === 'eat') { hx = 44; hy = -9 + Math.abs(Math.sin(t * 5)) * 5; }
  if (sleeping) { hx = 34; hy = bodyY + 3 + breath * 0.8; }
  if (flying) { hx = 40; hy = bodyY - 14; }
  if (state === 'run') { hx += 3; hy += 5; }
  const sx = 19, sy = bodyY - 7;
  g.moveTo(sx, sy).quadraticCurveTo((sx + hx) / 2 + 2, Math.min(sy, hy) - 2, hx, hy).stroke({ width: 13, color: c.body, cap: 'round' });
  g.moveTo(sx + 1, sy + 3).quadraticCurveTo((sx + hx) / 2 + 3, Math.min(sy, hy) + 2, hx, hy + 3).stroke({ width: 5, color: c.belly, alpha: 0.7, cap: 'round' });

  // sừng (sau đầu)
  const hornCol = c.horn;
  g.poly([hx - 6, hy - 6, hx - 21, hy - 17 + (sleeping ? 6 : 0), hx - 1, hy - 8]).fill(hornCol).stroke({ width: 1, color: shade(hornCol, 0.6), alpha: 0.6 });
  g.poly([hx - 1, hy - 7, hx - 13, hy - 21 + (sleeping ? 7 : 0), hx + 3, hy - 8]).fill(hornCol).stroke({ width: 1, color: shade(hornCol, 0.6), alpha: 0.6 });
  if (sp.hornGlow) {
    const pulse = 0.55 + Math.sin(t * 3) * 0.2;
    const tips: [number, number][] = [[hx - 21, hy - 17 + (sleeping ? 6 : 0)], [hx - 13, hy - 21 + (sleeping ? 7 : 0)]];
    for (const [x, y] of tips) {
      glow.circle(x, y, 9).fill({ color: hornCol, alpha: 0.18 * pulse });
      glow.circle(x, y, 5).fill({ color: hornCol, alpha: 0.4 * pulse });
      glow.circle(x, y, 2).fill({ color: 0xffffff, alpha: 0.9 });
    }
    g.poly([hx - 6, hy - 6, hx - 21, hy - 17 + (sleeping ? 6 : 0), hx - 1, hy - 8]).fill({ color: 0xbffbff, alpha: 0.35 });
  }

  g.ellipse(hx, hy, 12.5, 9).fill(c.body).stroke({ width: 1.4, color: dark, alpha: 0.5 });
  g.ellipse(hx + 9, hy + 2.5, 8.5, 5.8).fill(shade(c.body, 1.08));
  g.ellipse(hx + 9, hy + 4.5, 7, 3).fill({ color: c.belly, alpha: 0.6 });
  g.circle(hx + 14.5, hy + 1, 1.2).fill({ color: dark });
  if (state === 'eat') g.ellipse(hx + 13, hy + 6, 4, 2).fill({ color: 0x5a2020, alpha: 0.8 });
  if (sleeping) {
    g.moveTo(hx + 1, hy - 2).quadraticCurveTo(hx + 4, hy + 1, hx + 7, hy - 2).stroke({ width: 1.6, color: 0x2a1a10, cap: 'round' });
  } else {
    g.circle(hx + 3.5, hy - 2.5, 3.1).fill(c.eye).stroke({ width: 0.8, color: 0x222222, alpha: 0.6 });
    g.circle(hx + 4.4, hy - 2.6, 1.4).fill(0x1a1a1a);
    g.circle(hx + 3.8, hy - 3.4, 0.6).fill(0xffffff);
    if (sp.hornGlow) glow.circle(hx + 3.5, hy - 2.5, 6).fill({ color: c.eye, alpha: 0.35 });
  }
  // cheek blush
  g.circle(hx + 1, hy + 3, 2.2).fill({ color: 0xff8a8a, alpha: 0.28 });

  // ---- cánh trước
  drawWing(g, sp, 5, bodyY - 12, t, state, false, dark);
}

function drawWing(g: Graphics, sp: DragonSpecies, sx: number, sy: number, t: number, state: DragonState, back: boolean, dark: number) {
  const flying = state === 'fly';
  const sleeping = state === 'sleep';
  const flap = flying ? Math.sin(t * 9 + (back ? 0.5 : 0)) * 0.75 : Math.sin(t * 1.5) * 0.04;
  let base = flying ? -2.0 + flap : sleeping ? -3.0 : -2.7 + flap;
  if (sleeping) { sy += 3; }
  const off = back ? -7 : 0;
  const pts: number[] = [sx + off, sy];
  const lens = [40, 36, 31];
  for (let k = 0; k < 3; k++) {
    const a = base + k * 0.46 + (flying ? 0 : 0.1);
    pts.push(sx + off + Math.cos(a) * lens[k], sy + Math.sin(a) * lens[k] * (flying ? 1 : 0.9));
  }
  pts.push(sx + off - 8, sy + 9);
  const col = back ? shade(sp.colors.accent, 0.78) : sp.colors.accent;
  g.poly(pts).fill({ color: col, alpha: back ? 0.95 : 0.88 }).stroke({ width: 1.4, color: dark, alpha: 0.5 });
  for (let k = 0; k < 3; k++) g.moveTo(sx + off, sy).lineTo(pts[2 + k * 2], pts[3 + k * 2]).stroke({ width: 2, color: shade(sp.colors.body, 0.8), cap: 'round', alpha: 0.9 });
}

function drawLegs(g: Graphics, sp: DragonSpecies, bodyY: number, ry: number, phase: number, state: DragonState, color: number, far: boolean) {
  const hipY = bodyY + ry * 0.55;
  const col = far ? shade(color, 0.7) : color;
  const sleeping = state === 'sleep';
  const flying = state === 'fly';
  const amp = state === 'run' ? 13 : state === 'walk' ? 8 : 0;
  const hips = [-15, 14];
  hips.forEach((hxp, idx) => {
    const ph = phase + (idx === 0 ? Math.PI : 0);
    let fx = hxp + Math.sin(ph) * amp;
    let fy = -Math.max(0, Math.cos(ph)) * (amp * 0.5);
    if (flying) { fx = hxp + 7 + (far ? 3 : 0); fy = hipY + 7; }
    if (sleeping) { fx = hxp + (far ? 8 : 12); fy = -2; }
    const kneeX = (hxp + fx) / 2 + 3;
    const kneeY = (hipY + fy) / 2 - 1;
    g.moveTo(hxp, hipY).lineTo(kneeX, kneeY).lineTo(fx, fy).stroke({ width: 8, color: col, cap: 'round', join: 'round' });
    g.ellipse(fx + 3, fy, 6.5, 3.4).fill(col);
    for (let k = 0; k < 3; k++) g.circle(fx + 6 + k * 1.6, fy + 0.6, 1.1).fill({ color: 0xf6efe0, alpha: far ? 0.6 : 1 });
  });
}

function drawTailTip(g: Graphics, glow: Graphics, sp: DragonSpecies, x: number, y: number, a: number, t: number) {
  const ca = Math.cos(a), sa = Math.sin(a);
  const R = (lx: number, ly: number): [number, number] => [x + lx * ca - ly * sa, y + lx * sa + ly * ca];
  const poly = (pts: [number, number][], color: number, alpha = 1) => g.poly(pts.flat()).fill({ color, alpha });
  switch (sp.tailTip) {
    case 'flame': {
      const f = 1 + Math.sin(t * 12) * 0.18;
      poly([R(0, -7), R(15 * f, 0), R(0, 7)], 0xff6a1f);
      poly([R(0, -4), R(10 * f, 0), R(0, 4)], 0xffd24a);
      glow.circle(...R(8, 0), 14).fill({ color: 0xff7a2a, alpha: 0.28 });
      glow.circle(...R(5, 0), 7).fill({ color: 0xffd24a, alpha: 0.4 });
      break;
    }
    case 'leaf':
      poly([R(-2, 0), R(7, -8), R(18, 0), R(7, 8)], 0x45a24a);
      g.moveTo(...R(-1, 0)).lineTo(...R(16, 0)).stroke({ width: 1, color: 0xc8f0a0 });
      break;
    case 'crystal':
      poly([R(0, -5), R(12, 0), R(0, 5), R(-3, 0)], 0xe8f1fa);
      poly([R(0, -5), R(12, 0), R(3, 0)], 0x9fb4c8);
      break;
    case 'wave':
      g.circle(...R(5, 0), 7).fill(0x7fd0ff).stroke({ width: 1.5, color: 0xffffff, alpha: 0.7 });
      g.circle(...R(7, -2), 2).fill({ color: 0xffffff, alpha: 0.8 });
      break;
    case 'rock':
      g.circle(...R(5, 0), 9).fill(0x8c6a2c).stroke({ width: 1.5, color: 0x5c4426 });
      g.circle(...R(8, -2), 2.5).fill({ color: 0xd7a53f, alpha: 0.9 });
      break;
    case 'ice': {
      poly([R(0, -6), R(18, 0), R(0, 6), R(-4, 0)], 0x5ff2ff, 0.9);
      poly([R(0, -6), R(18, 0), R(4, 0)], 0xffffff, 0.55);
      glow.circle(...R(9, 0), 13).fill({ color: 0x5ff2ff, alpha: 0.22 + Math.sin(t * 3) * 0.06 });
      break;
    }
  }
}
