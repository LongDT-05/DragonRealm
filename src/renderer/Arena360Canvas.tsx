// Renderer & UI Đấu Trường Tự Do 360° (GDD v2.0): Nút Triệu Hồi Chung Miễn Phí, Hybrid Ground/Air AI,
// Sprite Adult/Baby, PvE 5 Vùng + Càn Quét 3 Sao / Săn Boss / Cổng Thế Giới Rồng & PvP Xếp Hạng Thiên Đỉnh.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Application, Container, Graphics, Sprite, Text, type Texture } from 'pixi.js';
import { Check, Flag, Lock, Shield, Sparkles, Star, Swords, Trophy, Zap } from 'lucide-react';
import {
  ARENA_R, DEPTH, FULL_CHARGE, RALLY_COOLDOWN,
  Arena360Engine, generatePvpOpponent, squadValid,
  type BattleMode, type Unit, type Vfx,
} from '../core/Arena360Engine';
import { drawDragon } from './dragonArt';
import { ENV_ASSETS, getCachedTexture, loadTextureSafe } from './assetLoader';
import {
  ELEMENTS, ELEMENT_INFO, KHAC, LORD_IDS, SINH, SPECIES, TIER_INFO, getStats, tierOf,
  type DragonInstance,
} from '../data/dragons';
import { PVE_STAGES, currentWeeklyLaw, rankForPoints } from '../data/progression';
import { ownsAllLords, useGame, type BattleReward, type Variant } from '../store/gameStore';
import { DragonChip } from '../ui/DragonChip';
import { ElementBadge } from '../ui/ElementBadge';
import { TierBadge, tierFrame } from '../ui/Tier';

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const COSMIC = 'radial-gradient(ellipse at 50% 30%,#3b1b7d 0%,#190c47 42%,#060220 100%)';

interface UView {
  c: Container; shadow: Graphics; body: Container; art: Graphics; glow: Graphics; sprite: Sprite | null; spriteUrl: string;
  ring: Graphics; bar: Graphics; dust: Graphics;
  t: number; phase: number; hpShown: number; px: number; py: number; tilt: number;
}
interface Slash { x: number; y: number; dir: number; color: number; ice?: boolean; t: number }
interface Boom { x: number; y: number; r: number; t: number; color: number; kind: 'fire' | 'frost' | 'slam' | 'vine' | 'nova' | 'back' | 'bolt' }
interface Chain { nodes: { x: number; y: number; color: number }[]; t: number }
interface Floater { t: Text; life: number; max: number; vy: number }

class ArenaRenderer {
  app!: Application;
  destroyed = false; ready = false;
  bgLayer = new Container();
  arenaSprite: Sprite | null = null;
  astralSprite: Sprite | null = null;
  world = new Container();
  boardG = new Graphics();
  unitLayer = new Container(); projG = new Graphics(); fxG = new Graphics(); fxGlow = new Graphics();
  glyphG = new Graphics(); textLayer = new Container();
  scale = 1; ox = 0; oy = 0; t = 0; shake = 0; cosmicK = 0;
  views = new Map<string, UView>();
  slashes: Slash[] = []; booms: Boom[] = []; chains: Chain[] = []; floaters: Floater[] = [];
  glyph: { active: boolean; pts: { x: number; y: number }[]; ids: string[] } = { active: false, pts: [], ids: [] };

  constructor(private host: HTMLElement, private eng: Arena360Engine) {
    host.style.background = eng.variant === 'portal'
      ? COSMIC
      : eng.mode === 'pve'
        ? 'linear-gradient(180deg,#1d2536 0%,#364259 55%,#5b6880 100%)'
        : 'linear-gradient(180deg,#6fc4f5 0%,#bce7fa 52%,#ffe5b4 100%)';
  }

  async init() {
    const app = new Application();
    await app.init({ resizeTo: this.host, backgroundAlpha: 0, antialias: true, resolution: Math.min(window.devicePixelRatio || 1, 2), autoDensity: true, powerPreference: 'high-performance' });
    if (this.destroyed) { app.destroy(true); return; }
    this.app = app;
    this.host.appendChild(app.canvas);
    this.unitLayer.sortableChildren = true;
    this.fxGlow.blendMode = 'add';
    this.world.addChild(this.boardG, this.unitLayer, this.projG, this.fxG, this.fxGlow, this.glyphG, this.textLayer);
    app.stage.addChild(this.bgLayer, this.world);
    app.renderer.on('resize', () => this.layout());
    this.layout();
    this.loadBgTextures();
    this.ready = true;
    app.ticker.add((tk) => this.tick(Math.min(0.05, tk.deltaMS / 1000)));
  }

  private async loadBgTextures() {
    const [arenaTex, astralTex] = await Promise.all([
      loadTextureSafe(ENV_ASSETS.stormArena),
      loadTextureSafe(ENV_ASSETS.astralSky),
    ]);
    if (this.destroyed || !this.ready) return;
    if (arenaTex) {
      this.arenaSprite = new Sprite(arenaTex);
      this.bgLayer.addChild(this.arenaSprite);
    }
    if (astralTex) {
      this.astralSprite = new Sprite(astralTex);
      this.astralSprite.alpha = this.eng.variant === 'portal' ? 0.85 : 0;
      this.bgLayer.addChild(this.astralSprite);
    }
    this.layoutBg();
  }

  private layoutBg() {
    const w = this.app.screen.width, h = this.app.screen.height;
    for (const sp of [this.arenaSprite, this.astralSprite]) {
      if (!sp) continue;
      const sc = Math.max(w / Math.max(1, sp.texture.width), h / Math.max(1, sp.texture.height));
      sp.scale.set(sc);
      sp.position.set((w - sp.texture.width * sc) / 2, (h - sp.texture.height * sc) / 2);
    }
  }

  destroy() {
    this.destroyed = true;
    if (this.ready) this.app.destroy({ removeView: true }, { children: true, texture: true });
    this.ready = false;
  }

  layout() {
    const w = this.app.screen.width, h = this.app.screen.height;
    const top = 96, bot = 136;
    const usable = Math.max(260, h - top - bot);
    this.scale = Math.min((w - 36) / (ARENA_R * 2 + 40), usable / (ARENA_R * DEPTH * 2 + 120));
    this.ox = w / 2;
    this.oy = top + usable * 0.48;
    this.world.scale.set(this.scale);
    this.world.position.set(this.ox, this.oy);
    this.layoutBg();
  }

  toWorld(cx: number, cy: number) {
    const r = this.host.getBoundingClientRect();
    return { x: (cx - r.left - this.ox) / this.scale, y: (cy - r.top - this.oy) / this.scale };
  }

  glyphStart() { this.glyph = { active: true, pts: [], ids: [] }; }
  glyphMove(cx: number, cy: number) {
    if (!this.glyph.active) return;
    const p = this.toWorld(cx, cy);
    this.glyph.pts.push(p);
    if (this.glyph.pts.length > 160) this.glyph.pts.shift();
    for (const u of this.eng.fullUnits()) {
      if (this.glyph.ids.includes(u.id)) continue;
      const hover = u.movementType === 'air' ? 34 : 16;
      const r = 46 * u.species.size;
      if (Math.hypot(p.x - u.x, p.y - (u.y * DEPTH - hover)) < r) this.glyph.ids.push(u.id);
    }
  }
  glyphEnd() {
    const ids = this.glyph.ids;
    this.glyph = { active: false, pts: [], ids: [] };
    return this.eng.resolveGlyph(ids);
  }

  private tick(dt: number) {
    this.t += dt;
    this.eng.update(dt);
    this.consume();

    const wantCosmic = this.eng.genesisTimer > 0 || this.eng.variant === 'portal';
    this.cosmicK = lerp(this.cosmicK, wantCosmic ? 1 : 0, 1 - Math.exp(-dt * 3));
    if (this.astralSprite) this.astralSprite.alpha = this.eng.genesisTimer > 0 ? this.cosmicK : this.eng.variant === 'portal' ? 0.75 : 0;

    this.shake = Math.max(0, this.shake - dt * 3);
    this.world.position.set(this.ox + (Math.random() - 0.5) * this.shake * 8, this.oy + (Math.random() - 0.5) * this.shake * 8);

    this.drawBoard();
    this.drawUnits(dt);
    this.drawProj();
    this.drawFx(dt);
    this.drawGlyph();
  }

  private drawBoard() {
    const g = this.boardG; g.clear();
    const R = ARENA_R, ry = R * DEPTH, t = this.t;
    // Vòng giới hạn sân đấu 360° (nền thật đã có storm_arena_bg.png nên vẽ nhẹ bán trong suốt)
    g.ellipse(0, 0, R, ry).fill({ color: 0x0b1224, alpha: this.arenaSprite ? 0.14 : 0.45 }).stroke({ width: 3.5, color: 0xffe4a0, alpha: 0.42 });
    g.ellipse(0, 0, R * 0.65, ry * 0.65).stroke({ width: 1.4, color: 0xffffff, alpha: 0.16 });
    // Ngũ giác Ngũ Hành ở tâm
    const pts = LORD_IDS.map((id, i) => {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5 + t * 0.08;
      return { x: Math.cos(a) * 120, y: Math.sin(a) * 120 * DEPTH, c: ELEMENT_INFO[SPECIES[id].elements[0]].color };
    });
    for (let i = 0; i < 5; i++) {
      const A = pts[i], B = pts[(i + 1) % 5];
      g.moveTo(A.x, A.y).lineTo(B.x, B.y).stroke({ width: 2, color: A.c, alpha: 0.35 });
    }

    // Thần Vực (Divine Domain) của Long Thần đang xuất trận
    for (const d of this.eng.activeDomains('player')) {
      const pulse = 0.85 + Math.sin(t * 2.6 + d.unit.x) * 0.15;
      const ux = d.unit.x, uy = d.unit.y * DEPTH;
      const ampCol = ELEMENT_INFO[d.amplifies].color;
      g.ellipse(ux, uy, 140 * pulse, 140 * DEPTH * pulse).fill({ color: d.color, alpha: 0.1 });
      g.ellipse(ux, uy, 140 * pulse, 140 * DEPTH * pulse).stroke({ width: 2.5, color: ampCol, alpha: 0.5 });
      for (const ally of this.eng.units) {
        if (!ally.alive || ally.side !== 'player' || ally.id === d.unit.id) continue;
        if (ally.species.elements.includes(d.amplifies)) {
          g.moveTo(ux, uy).lineTo(ally.x, ally.y * DEPTH).stroke({ width: 2, color: ampCol, alpha: 0.38 });
        }
      }
    }

    // Vòng xoáy Sáng Thế Thiên Địa
    if (this.eng.genesisTimer > 0) {
      const k = Math.min(1, this.eng.genesisTimer / 1.2, (7 - this.eng.genesisTimer) * 2 + 0.2);
      for (let arm = 0; arm < 5; arm++) for (let i = 0; i < 34; i++) {
        const r = 14 + i * 12.5, a = arm * 1.2566 + r * 0.018 + t * 2.4;
        g.circle(Math.cos(a) * r, Math.sin(a) * r * DEPTH, 3.4 - i * 0.05).fill({ color: pts[arm].c, alpha: 0.8 * k });
      }
    }
  }

  private makeView(u: Unit): UView {
    const c = new Container(), shadow = new Graphics(), dust = new Graphics(), body = new Container(), art = new Graphics(), glow = new Graphics(), ring = new Graphics(), bar = new Graphics();
    glow.blendMode = 'add';
    body.addChild(art, glow);
    ring.scale.y = 0.42;
    c.addChild(shadow, dust, ring, body, bar);
    this.unitLayer.addChild(c);
    return { c, shadow, dust, body, art, glow, sprite: null, spriteUrl: '', ring, bar, t: Math.random() * 10, phase: 0, hpShown: u.hp, px: u.x, py: u.y, tilt: 0 };
  }

  private syncUnitSprite(u: Unit, v: UView) {
    const url = u.species.sprites ? (u.stage === 'baby' ? u.species.sprites.baby : u.species.sprites.adult) : '';
    if (!url) {
      if (v.sprite) v.sprite.visible = false;
      v.art.visible = true;
      return;
    }
    if (url !== v.spriteUrl) {
      v.spriteUrl = url;
      const cached = getCachedTexture(url);
      if (cached) this.applyTex(v, cached, u);
      else loadTextureSafe(url).then((tex) => { if (tex && v.spriteUrl === url && !this.destroyed) this.applyTex(v, tex, u); });
    }
  }

  private applyTex(v: UView, tex: Texture, u: Unit) {
    if (!v.sprite) {
      v.sprite = new Sprite(tex);
      v.sprite.anchor.set(0.5, 0.88);
      v.body.addChild(v.sprite);
    } else {
      v.sprite.texture = tex;
      v.sprite.visible = true;
    }
    const baseH = u.isBoss ? 155 : u.stage === 'baby' ? 76 : 112;
    v.sprite.scale.set(baseH / Math.max(1, tex.height));
    v.art.visible = false;
  }

  private drawUnits(dt: number) {
    const alive = new Set<string>();
    for (const u of this.eng.units) {
      if (!u.alive) continue;
      alive.add(u.id);
      let v = this.views.get(u.id);
      if (!v) { v = this.makeView(u); this.views.set(u.id, v); }
      this.syncUnitSprite(u, v);

      v.t += dt;
      const dx = u.x - v.px;
      const dy = u.y - v.py;
      const moved = Math.hypot(dx, dy);
      const vx = dx / Math.max(0.001, dt);
      v.px = u.x; v.py = u.y;
      v.phase += dt * (moved > 0.3 ? 11 : 4);
      v.hpShown = lerp(v.hpShown, u.hp, 1 - Math.exp(-dt * 9));

      const isAir = u.movementType === 'air';
      const bossScale = u.isBoss ? 1.45 : 1;
      const sc = 0.64 * u.species.size * bossScale * (0.45 + 0.55 * u.spawnT);
      const usingSprite = !!(v.sprite && v.sprite.visible);

      // Phân vai Đi Bộ (sát đất + bước nhún) vs Bay Lượn (chao lượn tầng không sóng sin)
      const hover = isAir
        ? 30 + Math.sin(v.t * 3.4 + u.slotIdx) * 6.5
        : moved > 0.3 ? Math.abs(Math.sin(v.phase)) * 5 : 0;

      // Nghiêng người mượt theo vận tốc vx khi đổi hướng & uốn lượn
      const targetTilt = isAir
        ? Math.max(-0.18, Math.min(0.18, vx / 260)) + Math.sin(v.t * 4.2 + u.slotIdx) * 0.035
        : Math.max(-0.1, Math.min(0.1, vx / 360)) + (moved > 0.3 ? Math.sin(v.phase) * 0.03 : 0);
      v.tilt = lerp(v.tilt, targetTilt, 1 - Math.exp(-dt * 10));

      v.c.position.set(u.x, u.y * DEPTH);
      v.c.zIndex = u.y;
      v.c.alpha = u.spawnT;

      const lunge = u.attackAnim > 0 ? Math.sin(u.attackAnim * Math.PI) * 10 * u.facing : 0;
      v.body.x = lunge;
      v.body.y = -hover;
      // Sprite gốc hướng TRÁI: khi đi/hướng sang phải (u.facing > 0) -> lật gương (-sc); sang trái -> giữ (+sc)
      const flipX = usingSprite ? (u.facing > 0 ? -1 : 1) : (u.facing > 0 ? 1 : -1);
      v.body.scale.set(flipX * Math.abs(sc), Math.abs(sc));
      v.body.rotation = v.tilt;
      v.body.tint = u.bossCastTimer > 0 ? 0xff7060 : u.hitFlash > 0.2 ? 0xffaaaa : u.freeze > 0 ? 0xaeeeff : u.stun > 0 ? 0xd8c8a0 : 0xffffff;

      if (usingSprite && v.sprite) {
        const breath = Math.sin(v.t * 2.6);
        const wingWave = isAir ? Math.sin(v.t * 8.5 + u.slotIdx) * 0.035 : 0;
        const baseH = u.isBoss ? 155 : u.stage === 'baby' ? 80 : 116;
        const bs = baseH / Math.max(1, v.sprite.texture.height);
        v.sprite.scale.set(bs * (1 + breath * 0.028 + wingWave), bs * (1 - breath * 0.028 - wingWave * 0.7));
      } else {
        drawDragon(v.art, v.glow, u.species, { t: v.t, state: isAir ? 'fly' : moved > 0.3 ? 'walk' : 'idle', walkPhase: v.phase });
      }

      // Bóng tiếp xúc co giãn theo độ cao bay (hover) & nhịp thở
      const heightRatio = Math.min(1, hover / 70);
      const breathSh = 1 + Math.sin(v.t * 2.6) * 0.03;
      const sh = (1 - heightRatio * 0.42) * breathSh;
      v.shadow.clear();
      v.shadow.ellipse(0, 2, 26 * u.species.size * bossScale * sh, 8 * u.species.size * bossScale * sh).fill({ color: 0x000000, alpha: 0.34 * (1 - heightRatio * 0.45) });
      v.dust.clear();
      if (!isAir && moved > 0.4) {
        for (let k = 0; k < 2; k++) {
          const dph = (v.t * 3 + k * 0.5) % 1;
          v.dust.circle(-u.facing * (10 + dph * 18), 2 - dph * 8, 4 * (1 - dph)).fill({ color: 0xe6d4b0, alpha: 0.45 * (1 - dph) });
        }
      }

      // Vòng tích nộ vàng (chỉ phe người chơi)
      const rr = 38 * u.species.size;
      v.ring.clear();
      const full = u.side === 'player' && u.charge >= FULL_CHARGE;
      if (u.side === 'player') {
        v.ring.circle(0, 0, rr).stroke({ width: 3, color: 0x000000, alpha: 0.25 });
        v.ring.arc(0, 0, rr, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * u.charge) / FULL_CHARGE)
          .stroke({ width: full ? 5 : 3.5, color: full ? 0xffe14a : 0x6dd5ff, cap: 'round' });
        if (full) v.ring.circle(0, 0, rr + 5 + Math.sin(this.t * 8) * 3).stroke({ width: 2.2, color: 0xfff4a0, alpha: 0.85 });
      }
      // Vòng cảnh báo Boss tụ lực đỏ
      if (u.isBoss && u.bossCastTimer > 0) {
        v.ring.circle(0, 0, rr * 1.6).stroke({ width: 4, color: 0xff3b2f, alpha: 0.6 + Math.sin(this.t * 14) * 0.3 });
      }

      // Thanh máu nổi + Thanh Giáp Nguyên Tố của Boss
      v.bar.clear();
      const bw = u.isBoss ? 110 : 48;
      const by = -hover - (u.isBoss ? 118 : 66 * u.species.size);
      v.bar.roundRect(-bw / 2 - 1, by - 1, bw + 2, 8, 3).fill({ color: 0x22150c, alpha: 0.88 });
      v.bar.roundRect(-bw / 2, by, bw * Math.max(0, v.hpShown / u.maxHp), 6, 2.5).fill(u.side === 'player' ? 0x56d964 : 0xf05644);
      if (u.maxShield > 0 && u.shield > 0) {
        v.bar.roundRect(-bw / 2 - 1, by - 9, bw + 2, 6, 3).fill({ color: 0x162238, alpha: 0.9 });
        v.bar.roundRect(-bw / 2, by - 8, bw * (u.shield / u.maxShield), 4, 2).fill(0x5ff2ff);
      }
      u.species.elements.forEach((e, i) => v.bar.circle(bw / 2 + 6 + i * 8, by + 3, 3.4).fill(ELEMENT_INFO[e].color).stroke({ width: 1, color: 0x22150c }));
      if (u.freeze > 0) v.bar.ellipse(0, -hover - 24, 26, 30).fill({ color: 0x9eeeff, alpha: 0.3 }).stroke({ width: 2, color: 0xffffff, alpha: 0.8 });
      if (u.root > 0) for (let k = -1; k <= 1; k++) v.bar.moveTo(k * 10, 2).quadraticCurveTo(k * 15, -10, k * 6, -22).stroke({ width: 3, color: 0x329c46, cap: 'round' });
    }
    for (const [id, v] of this.views) if (!alive.has(id)) { v.c.destroy({ children: true }); this.views.delete(id); }
  }

  private drawProj() {
    const g = this.projG; g.clear();
    for (const p of this.eng.projectiles) {
      const x = p.x, y = p.y * DEPTH - 28;
      if (p.style === 'fireball') { g.circle(x, y, 13).fill({ color: 0xff6e24, alpha: 0.4 }); g.circle(x, y, 8).fill(0xff8c24); g.circle(x, y, 4.5).fill(0xffe57a); }
      else if (p.style === 'frost') g.poly([x + 12, y, x - 8, y - 5, x - 4, y, x - 8, y + 5]).fill(0x70e5ff).stroke({ width: 1.4, color: 0xffffff });
      else if (p.style === 'vine') g.circle(x, y, 7).fill(0x45b852).stroke({ width: 2, color: 0xc2f59a });
      else g.circle(x, y, 6).fill(p.color).stroke({ width: 1.5, color: 0xffffff });
    }
  }

  private consume() {
    for (const e of this.eng.drainVfx() as Vfx[]) {
      const y = 'y' in e ? e.y * DEPTH : 0;
      switch (e.kind) {
        case 'slash': this.slashes.push({ x: e.x, y: y - 24, dir: e.dir, color: e.color, ice: e.ice, t: 0 }); break;
        case 'fire_boom': this.booms.push({ x: e.x, y: y - 6, r: e.r, t: 0, color: 0xff6e24, kind: 'fire' }); this.shake = Math.max(this.shake, 0.3); break;
        case 'frost': this.booms.push({ x: e.x, y: y - 20, r: 34, t: 0, color: 0x70e5ff, kind: 'frost' }); break;
        case 'vine': this.booms.push({ x: e.x, y: y + 4, r: 34, t: 0, color: 0x45c458, kind: 'vine' }); break;
        case 'slam': this.booms.push({ x: e.x, y, r: 48, t: 0, color: 0xd7a53f, kind: 'slam' }); this.shake = Math.max(this.shake, 0.3); break;
        case 'nova': this.booms.push({ x: e.x, y, r: e.r, t: 0, color: e.color, kind: 'nova' }); this.shake = Math.max(this.shake, e.r > 100 ? 0.4 : 0); break;
        case 'backlash': this.booms.push({ x: e.x, y: y - 20, r: 60, t: 0, color: 0xff4a4a, kind: 'back' }); this.shake = Math.max(this.shake, 0.5); break;
        case 'sudden_bolt': this.booms.push({ x: e.x, y, r: 50, t: 0, color: 0xffe066, kind: 'bolt' }); this.shake = Math.max(this.shake, 0.35); break;
        case 'damage': {
          const txt = e.chaos ? `✦-${e.amount} Hỗn Mang` : `${e.heal ? '+' : '-'}${e.amount}${e.adv ? '!' : ''}`;
          const col = e.chaos ? 0xe0b0ff : e.heal ? 0x6dff8a : e.adv ? 0xffd24a : 0xff6252;
          this.float(e.x + (Math.random() - 0.5) * 14, y - 60, txt, col, e.chaos ? 24 : e.adv ? 22 : 17, e.chaos ? 1.4 : 1.0);
          break;
        }
        case 'label': this.float(e.x, y - 70, e.text, e.color, 18, 1.8); break;
        case 'glyph_chain': this.chains.push({ nodes: e.nodes, t: 0 }); break;
        case 'genesis': this.shake = 1.2; break;
      }
    }
  }

  private float(x: number, y: number, text: string, color: number, size: number, max: number) {
    const t = new Text({ text, style: { fontFamily: 'Baloo 2, Nunito, sans-serif', fontSize: size, fontWeight: '800', fill: color, stroke: { color: 0x26170d, width: 4 } } });
    t.anchor.set(0.5); t.position.set(x, y);
    this.textLayer.addChild(t);
    this.floaters.push({ t, life: 0, max, vy: -34 });
  }

  private drawFx(dt: number) {
    const g = this.fxG, gl = this.fxGlow; g.clear(); gl.clear();
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i]; s.t += dt / 0.24;
      if (s.t >= 1) { this.slashes.splice(i, 1); continue; }
      const a = 1 - s.t, r = 24 + s.t * 16;
      const st = s.dir > 0 ? -1.1 : Math.PI - 1.1, en = s.dir > 0 ? 1.0 : Math.PI + 1.0;
      g.arc(s.x, s.y, r, st, en).stroke({ width: 7 * a, color: s.color, alpha: a, cap: 'round' });
      gl.arc(s.x, s.y, r + 2, st, en).stroke({ width: 3 * a, color: 0xffffff, alpha: a * 0.9, cap: 'round' });
    }
    for (let i = this.booms.length - 1; i >= 0; i--) {
      const b = this.booms[i]; b.t += dt / 0.5;
      if (b.t >= 1) { this.booms.splice(i, 1); continue; }
      const a = 1 - b.t;
      if (b.kind === 'fire') {
        gl.ellipse(b.x, b.y, b.r * (0.35 + b.t * 0.65), b.r * DEPTH * (0.35 + b.t * 0.65)).fill({ color: 0xff6e24, alpha: 0.4 * a });
      } else if (b.kind === 'bolt') {
        gl.moveTo(b.x, b.y - 260).lineTo(b.x - 10, b.y - 120).lineTo(b.x + 8, b.y - 60).lineTo(b.x, b.y).stroke({ width: 5 * a, color: 0xfff08a, alpha: a });
      } else if (b.kind === 'frost') {
        for (let k = 0; k < 6; k++) { const an = (k / 6) * Math.PI * 2, rr = b.r * b.t; g.moveTo(b.x, b.y).lineTo(b.x + Math.cos(an) * rr, b.y + Math.sin(an) * rr * 0.7).stroke({ width: 2.5, color: 0xbff6ff, alpha: a }); }
      } else if (b.kind === 'vine') {
        for (let k = -2; k <= 2; k++) { const h = 28 * Math.sin(b.t * Math.PI); g.moveTo(b.x + k * 7, b.y + 4).quadraticCurveTo(b.x + k * 11, b.y - h * 0.5, b.x + k * 5, b.y - h).stroke({ width: 3, color: 0x45c458, alpha: a, cap: 'round' }); }
      } else if (b.kind === 'nova') {
        gl.ellipse(b.x, b.y, b.r * b.t, b.r * DEPTH * b.t).fill({ color: b.color, alpha: 0.22 * a });
        g.ellipse(b.x, b.y, b.r * b.t, b.r * DEPTH * b.t).stroke({ width: 4, color: b.color, alpha: a });
      } else if (b.kind === 'back') {
        for (let k = 0; k < 8; k++) { const an = (k / 8) * Math.PI * 2 + b.t * 3, rr = b.r * b.t; gl.circle(b.x + Math.cos(an) * rr, b.y + Math.sin(an) * rr * 0.6, 4 * a).fill({ color: 0xff3a3a, alpha: a }); }
      } else g.ellipse(b.x, b.y, b.r * b.t, b.r * 0.35 * b.t).stroke({ width: 3.5, color: b.color, alpha: a });
    }
    for (let i = this.chains.length - 1; i >= 0; i--) {
      const c = this.chains[i]; c.t += dt / 1.1;
      if (c.t >= 1) { this.chains.splice(i, 1); continue; }
      const a = 1 - c.t;
      for (let k = 0; k + 1 < c.nodes.length; k++) {
        const A = c.nodes[k], B = c.nodes[k + 1];
        const ay = A.y * DEPTH - 36, by = B.y * DEPTH - 36;
        gl.moveTo(A.x, ay).quadraticCurveTo((A.x + B.x) / 2, Math.min(ay, by) - 40, B.x, by).stroke({ width: 12 * a, color: A.color, alpha: 0.5 * a });
        gl.moveTo(A.x, ay).quadraticCurveTo((A.x + B.x) / 2, Math.min(ay, by) - 40, B.x, by).stroke({ width: 3.5 * a, color: 0xffffff, alpha: a });
      }
    }
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i]; f.life += dt; f.t.y += f.vy * dt;
      f.t.alpha = Math.min(1, (f.max - f.life) * 2.4);
      f.t.scale.set(f.life < 0.14 ? 0.65 + f.life * 3.5 : 1);
      if (f.life >= f.max) { f.t.destroy(); this.floaters.splice(i, 1); }
    }
  }

  private drawGlyph() {
    const g = this.glyphG; g.clear();
    if (this.eng.phase !== 'playing') return;
    for (const u of this.eng.fullUnits()) {
      const hover = u.movementType === 'air' ? 34 : 16;
      const k = 0.5 + Math.sin(this.t * 6) * 0.5;
      g.circle(u.x, u.y * DEPTH - hover, 38 * u.species.size).stroke({ width: 2.2, color: 0xfff0a0, alpha: 0.3 + 0.4 * k });
    }
    const gl = this.glyph;
    if (!gl.active) return;
    for (let i = 1; i < gl.pts.length; i++) {
      const a = gl.pts[i - 1], b = gl.pts[i], al = i / gl.pts.length;
      g.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: 10, color: 0xffe08a, alpha: 0.18 * al, cap: 'round' });
      g.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: 3, color: 0xffffff, alpha: 0.9 * al, cap: 'round' });
    }
    const nodes = gl.ids.map((id) => this.eng.units.find((u) => u.id === id)).filter((u): u is Unit => !!u);
    nodes.forEach((u, i) => {
      const hover = u.movementType === 'air' ? 34 : 16;
      const x = u.x, y = u.y * DEPTH - hover;
      g.circle(x, y, 42 * u.species.size).stroke({ width: 4, color: ELEMENT_INFO[u.species.elements[0]].color, alpha: 0.95 });
      if (i > 0) {
        const p = nodes[i - 1], ok = Arena360Engine.linkOk(p, u);
        const ph = p.movementType === 'air' ? 34 : 16;
        g.moveTo(p.x, p.y * DEPTH - ph).lineTo(x, y).stroke({ width: 6, color: ok ? 0x6dff9e : 0xff5a4a, alpha: 0.9 });
      }
    });
  }
}

// ================================================================== React UI
function useEng(eng: Arena360Engine | null) {
  return useSyncExternalStore((cb) => (eng ? eng.subscribe(cb) : () => {}), () => (eng ? eng.version : 0));
}

export function Arena360Canvas({ mode }: { mode: BattleMode }) {
  const { dragons, stageStars, pvpPoints, pvpWins, pvpLosses, defenseSquad, sweepStage, setDefenseSquad } = useGame();
  const allLords = ownsAllLords(dragons);
  const weeklyLaw = useMemo(() => currentWeeklyLaw(), []);
  const rank = rankForPoints(pvpPoints);

  const [squad, setSquad] = useState<string[]>([]);
  const [variant, setVariant] = useState<Variant>(mode === 'pvp' ? 'ranked' : 'explore');
  const [stageId, setStageId] = useState<number>(1);
  const [sweepMsg, setSweepMsg] = useState('');
  const [engine, setEngine] = useState<Arena360Engine | null>(null);

  const pvpOpponent = useMemo(
    () => (mode === 'pvp' ? generatePvpOpponent(dragons.slice(0, 5), pvpPoints) : []),
    [mode, dragons, pvpPoints],
  );

  useEffect(() => {
    setEngine(null);
    setSquad([]);
    setSweepMsg('');
    if (mode === 'pvp') {
      setVariant('ranked');
    } else if (sessionStorage.getItem('portal') && ownsAllLords(useGame.getState().dragons)) {
      setVariant('portal');
    } else {
      setVariant('explore');
    }
    sessionStorage.removeItem('portal');
  }, [mode]);

  useEffect(() => {
    if (!engine && squad.length === 0 && dragons.length > 0) {
      const sorted = [...dragons].sort((a, b) => TIER_INFO[tierOf(b)].order - TIER_INFO[tierOf(a)].order || getStats(b).atk - getStats(a).atk);
      const lords = sorted.filter((d) => LORD_IDS.includes(d.speciesId));
      let pick = lords.length === 5 && (mode === 'pve' || !weeklyLaw.maxLegendary) ? lords : sorted.slice(0, 5);
      if (mode === 'pvp' && weeklyLaw.maxLegendary) {
        let leg = 0;
        pick = sorted.filter((d) => {
          if (SPECIES[d.speciesId].tier === 'legendary') {
            if (leg >= weeklyLaw.maxLegendary!) return false;
            leg++;
          }
          return true;
        }).slice(0, 5);
      }
      setSquad(pick.map((d) => d.uid));
    }
  }, [engine, dragons, squad.length, mode, weeklyLaw]);

  const chosen = dragons.filter((d) => squad.includes(d.uid));
  const valid = squadValid(chosen, mode, mode === 'pvp' ? weeklyLaw : undefined);

  if (!engine) {
    const toggle = (uid: string) => setSquad((s) => (s.includes(uid) ? s.filter((x) => x !== uid) : s.length < 5 ? [...s, uid] : s));
    const sorted = [...dragons].sort((a, b) => TIER_INFO[tierOf(b)].order - TIER_INFO[tierOf(a)].order);

    const doSweep = (id: number) => {
      const res = sweepStage(id);
      setSweepMsg(res.ok ? `✦ Càn Quét thành công! Nhận Tinh Hoa & +${res.food} Thức Ăn Linh Khí.` : (res.error ?? 'Không thể Càn Quét.'));
    };

    return (
      <div
        className="absolute inset-0 z-10 flex items-center justify-center p-4 pt-24"
        style={{ background: mode === 'pve' ? 'linear-gradient(#1f2738,#4d5b73)' : 'linear-gradient(#7bcbf5,#ffe7b8)' }}
      >
        <div className="notebook max-w-5xl w-full p-5 max-h-full overflow-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-extrabold text-leather flex items-center gap-2">
              {mode === 'pve' ? <><Swords /> Thám Hiểm PvE — Long Giới</> : <><Trophy /> Đấu Trường Thiên Đỉnh (PvP Rank)</>}
            </h2>
            {mode === 'pvp' && (
              <div className="flex items-center gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-full text-white font-bold" style={{ background: rank.color }}>
                  🏆 {rank.name} ({pvpPoints} điểm)
                </span>
                <span className="font-bold text-ink-soft">Thắng {pvpWins} · Thua {pvpLosses}</span>
              </div>
            )}
          </div>

          {mode === 'pve' ? (
            <div className="mt-2 space-y-2">
              <div className="flex gap-2 flex-wrap">
                <button className="btn-ink text-sm" data-active={variant === 'explore'} onClick={() => setVariant('explore')}>
                  ⛈ Quần Đảo Bão Tố (5 Vùng & Càn Quét)
                </button>
                <button className="btn-ink text-sm" data-active={variant === 'boss'} onClick={() => setVariant('boss')}>
                  🐉 Đền Phong Ấn Cổ Xưa (Săn Boss · +Mảnh Cổ Ngữ)
                </button>
                <button className="btn-ink text-sm flex items-center gap-1" data-active={variant === 'portal'} disabled={!allLords} onClick={() => setVariant('portal')}>
                  {!allLords && <Lock size={13} />} ✦ Cổng Thế Giới Rồng {allLords ? '(×3 & Tinh Thể)' : '(cần 5 Long Thần)'}
                </button>
              </div>

              {variant === 'explore' && (
                <div className="grid sm:grid-cols-5 gap-1.5">
                  {PVE_STAGES.map((st) => {
                    const stars = stageStars[st.id] ?? 0;
                    return (
                      <div
                        key={st.id}
                        onClick={() => setStageId(st.id)}
                        className="rounded-xl border-2 p-2 cursor-pointer bg-white/65 transition"
                        style={{ borderColor: stageId === st.id ? '#e8a016' : ELEMENT_INFO[st.element].css }}
                      >
                        <div className="font-display font-bold text-xs leading-tight">{st.name}</div>
                        <div className="flex gap-0.5 mt-1">
                          {[1, 2, 3].map((k) => <Star key={k} size={12} className={k <= stars ? 'text-amber-500 fill-amber-400' : 'text-black/20'} />)}
                        </div>
                        {stars >= 3 ? (
                          <button
                            className="btn-ink w-full mt-1.5 text-[11px] !py-0.5"
                            onClick={(e) => { e.stopPropagation(); doSweep(st.id); }}
                          >
                            ⚡ Càn Quét
                          </button>
                        ) : (
                          <div className="text-[10px] text-ink-soft mt-1">Đạt 3★ mở Càn Quét</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              {sweepMsg && <div className="text-xs font-bold text-green-800">{sweepMsg}</div>}
            </div>
          ) : (
            <div className="mt-2 grid md:grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-amber-100/80 border border-amber-500/40 p-2.5">
                <div className="font-display font-extrabold text-sm text-amber-900">✦ Quy Luật Thiên Đỉnh Tuần Này</div>
                <div className="font-bold mt-0.5">{weeklyLaw.name}</div>
                <div className="text-ink-soft">{weeklyLaw.desc}</div>
                <button
                  className="btn-ink mt-2 text-xs !py-0.5"
                  onClick={() => { setDefenseSquad(squad); setSweepMsg('Đã lưu đội hình hiện tại làm Đội Hình Phòng Thủ PvP!'); }}
                >
                  <Shield size={12} className="inline mr-1" /> Lưu làm Đội Hình Thủ ({defenseSquad.length}/5)
                </button>
              </div>
              <div className="rounded-xl bg-white/65 border border-leather/30 p-2.5">
                <div className="font-display font-extrabold text-sm text-red-800">Đối thủ khiêu chiến (Lộ 3/5 rồng)</div>
                <div className="flex gap-1.5 mt-1.5 flex-wrap items-center">
                  {pvpOpponent.slice(0, 3).map((d) => (
                    <div key={d.uid} className="flex items-center gap-1 bg-white/80 rounded-lg px-1.5 py-0.5 border border-leather/30">
                      <DragonChip sp={SPECIES[d.speciesId]} small />
                      <span className="font-bold text-[11px]">{d.name}</span>
                    </div>
                  ))}
                  {[0, 1].map((k) => (
                    <span key={k} className="px-2 py-1 rounded-lg bg-ink/15 font-bold text-[11px] text-ink-soft">? Ẩn</span>
                  ))}
                </div>
              </div>
              {sweepMsg && <div className="text-xs font-bold text-green-800 md:col-span-2">{sweepMsg}</div>}
            </div>
          )}

          <div className="text-sm font-bold mt-3">
            Đội hình xuất trận (mở sẵn 5 ô — Triệu Hồi Chung miễn phí): {squad.length}/5
            <span className={`ml-2 text-xs ${valid.ok ? 'text-green-800' : 'text-red-700'}`}>{valid.text}</span>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 mt-2 max-h-[36vh] overflow-auto pr-1">
            {sorted.map((d) => {
              const sp = SPECIES[d.speciesId], st = getStats(d), sel = squad.includes(d.uid), fr = tierFrame(sp.tier);
              return (
                <button
                  key={d.uid}
                  onClick={() => toggle(d.uid)}
                  className={`${fr.className} text-left p-2 flex gap-2 items-center`}
                  style={{ ...fr.style, outline: sel ? '3px solid #e8a016' : undefined, outlineOffset: 1 }}
                >
                  <DragonChip sp={sp} stage={d.stage} />
                  <div className="flex-1 min-w-0">
                    <div className="font-display font-bold text-sm truncate">{d.name}</div>
                    <div className="flex gap-1 flex-wrap">
                      {sp.elements.map((e) => <ElementBadge key={e} el={e} size={10} />)}
                      <TierBadge tier={sp.tier} small />
                    </div>
                    <div className="text-[11px] text-ink-soft">
                      {sp.movementType === 'ground' ? 'Tiền Tuyến' : 'Không Trung'} · Nộ {TIER_INFO[sp.tier].chargeSeconds}s · HP {st.hp}
                    </div>
                  </div>
                  {sel && <Check className="text-green-700 shrink-0" />}
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 text-xs bg-white/55 rounded-xl p-2 flex flex-wrap gap-x-4 gap-y-1">
            <span><b>Tương Sinh:</b> {ELEMENTS.map((e) => <span key={e}><span style={{ color: ELEMENT_INFO[e].css }} className="font-bold">{ELEMENT_INFO[e].name}</span>→{ELEMENT_INFO[SINH[e]].name} </span>)}</span>
            <span><b>Tương Khắc (+25%):</b> {ELEMENTS.map((e) => <span key={e}><span style={{ color: ELEMENT_INFO[e].css }} className="font-bold">{ELEMENT_INFO[e].name}</span>→{ELEMENT_INFO[KHAC[e]].name} </span>)}</span>
          </div>

          <button
            className="btn-ink w-full mt-3 !py-2.5 text-lg"
            disabled={!valid.ok}
            onClick={() => setEngine(new Arena360Engine(mode, chosen, variant, stageId, mode === 'pvp' ? pvpOpponent : undefined))}
          >
            ⚔ Vào Đấu Trường 360°!
          </button>
        </div>
      </div>
    );
  }

  return <Battle engine={engine} onExit={() => { setEngine(null); }} />;
}

function Battle({ engine, onExit }: { engine: Arena360Engine; onExit: () => void }) {
  useEng(engine);
  const setMode = useGame((s) => s.setMode);
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<ArenaRenderer | null>(null);
  const glyphing = useRef(false);
  const [toast, setToast] = useState('');
  const [initError, setInitError] = useState<string | null>(null);
  const [reward, setReward] = useState<BattleReward | null>(null);
  const rewarded = useRef(false);

  const say = (t: string) => { setToast(t); setTimeout(() => setToast(''), 2400); };

  useEffect(() => {
    const v = new ArenaRenderer(hostRef.current!, engine);
    viewRef.current = v;
    v.init().catch((err) => setInitError(err instanceof Error ? err.message : String(err)));
    return () => { v.destroy(); viewRef.current = null; };
  }, [engine]);

  useEffect(() => {
    if ((engine.phase === 'victory' || engine.phase === 'defeat') && !rewarded.current) {
      rewarded.current = true;
      const uids = engine.squad.map((d) => d.uid);
      const t = setTimeout(() => {
        setReward(
          useGame.getState().grantBattle(engine.phase === 'victory', uids, engine.mode, engine.variant, {
            stageId: engine.stageId,
            noDeaths: engine.playerDeaths === 0,
            glyphCasts: engine.glyphCasts,
          }),
        );
      }, 900);
      return () => clearTimeout(t);
    }
  }, [engine.phase, engine]);

  useEffect(() => {
    const move = (e: PointerEvent) => { if (glyphing.current) viewRef.current?.glyphMove(e.clientX, e.clientY); };
    const up = () => {
      if (!glyphing.current) return;
      glyphing.current = false;
      const r = viewRef.current?.glyphEnd();
      if (r && r.kind !== 'none') say(r.kind === 'backlash' ? '⚠ ' + r.text : '✦ ' + r.text);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, []);

  const onHostDown = (e: React.PointerEvent) => {
    const v = viewRef.current; if (!v || engine.phase !== 'playing') return;
    if (!engine.summoned) { say('Bấm nút [Triệu Hồi Đội Hình] phía dưới để ra quân!'); return; }
    if (engine.fullUnits().length === 0) { say('Chưa có rồng đầy nộ — chờ vòng sáng vàng xuất hiện.'); return; }
    glyphing.current = true; v.glyphStart(); engine.beginGlyph(); v.glyphMove(e.clientX, e.clientY);
  };

  const fullCount = engine.fullUnits().length;
  const pAlive = engine.units.filter((u) => u.side === 'player').length;
  const eAlive = engine.units.filter((u) => u.side === 'enemy').length;

  return (
    <div className="absolute inset-0 select-none">
      <div ref={hostRef} className="absolute inset-0" style={{ touchAction: 'none' }} onPointerDown={onHostDown} />

      {initError && (
        <div className="notebook absolute top-36 left-1/2 -translate-x-1/2 z-30 max-w-md p-3 text-xs text-red-800">
          <b>Lỗi khởi tạo PixiJS Đấu Trường:</b> {initError}
        </div>
      )}

      {/* Thanh trạng thái trên cùng */}
      <div className="notebook absolute top-20 left-1/2 -translate-x-1/2 px-4 py-1.5 z-10 flex items-center gap-4">
        <div className="text-xs font-bold text-sky-800">Đội bạn: <b>{pAlive}/{engine.squad.length}</b></div>
        <div className="text-center">
          <div className="font-display font-extrabold text-sm leading-tight text-leather">{engine.enemyLabel}</div>
          <div className="text-[11px] text-ink-soft">
            {Math.floor(engine.elapsed)}s {engine.suddenDeath ? '⚡ Thiên Phạt' : ''} · Trận Pháp: <b>{engine.glyphCasts}</b> · Đầy nộ: <b>{fullCount}</b>
          </div>
        </div>
        <div className="text-xs font-bold text-red-700">Địch: <b>{eAlive}</b></div>
        <button className="btn-ink !px-2 !py-0.5 text-xs" onClick={onExit} title="Rút lui"><Flag size={13} /></button>
      </div>

      {/* Thần Vực đang kích hoạt */}
      {engine.activeDomains('player').length > 0 && (
        <div className="absolute top-20 right-3 z-10 flex flex-col gap-1 pointer-events-none">
          {engine.activeDomains('player').map((d) => (
            <div key={d.unit.id} className="notebook px-2.5 py-1 text-[11px] font-bold flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: ELEMENT_INFO[d.amplifies].css }} />
              <span>{d.domain.name}: <b style={{ color: ELEMENT_INFO[d.amplifies].css }}>+{ELEMENT_INFO[d.amplifies].name}</b></span>
            </div>
          ))}
        </div>
      )}

      {(toast || engine.slowMo || engine.enemyGlyphWarning > 0) && (
        <div className="absolute top-36 left-1/2 -translate-x-1/2 z-20 px-4 py-1 rounded-full bg-amber-400 text-ink font-display font-extrabold text-sm shadow-lg border-2 border-white pointer-events-none">
          {engine.slowMo
            ? '⏳ Bullet-Time: Kéo nối các rồng vòng vàng theo Thủy→Mộc→Hỏa→Thổ→Kim'
            : engine.enemyGlyphWarning > 0
              ? `⚠ Địch đang vẽ Trận Pháp (${engine.enemyGlyphWarning.toFixed(1)}s)! Vẽ ngay để áp chế!`
              : toast}
        </div>
      )}

      {engine.genesisTimer > 0 && (
        <div className="absolute top-48 left-1/2 -translate-x-1/2 z-20 font-display font-extrabold text-2xl text-amber-200 pointer-events-none" style={{ textShadow: '0 0 18px #a070ff' }}>
          ✦ SÁNG THẾ THIÊN ĐỊA · HỖN MANG ✦
        </div>
      )}

      {/* Bảng đáy: Nút Triệu Hồi Chung Miễn Phí (SummonAllBtn) / Hiệu Triệu Tập Hợp (8s) + Thanh trạng thái 5 rồng */}
      <div className="absolute bottom-2 inset-x-0 z-20 flex justify-center px-2 pointer-events-none">
        <div className="notebook w-full max-w-4xl p-2.5 pointer-events-auto flex flex-wrap items-center gap-3">
          {!engine.summoned ? (
            <button
              className="btn-ink !px-5 !py-2.5 text-base flex items-center gap-2 shrink-0"
              data-active="true"
              onClick={() => engine.summonAll()}
            >
              <Swords size={18} /> Triệu Hồi Đội Hình (Miễn phí)
            </button>
          ) : (
            <button
              className="btn-ink !px-4 !py-2 text-sm flex items-center gap-1.5 shrink-0"
              disabled={engine.rallyCd > 0}
              onClick={() => engine.rally(0, 30)}
            >
              <Sparkles size={15} /> {engine.rallyCd > 0 ? `Tập Hợp (${Math.ceil(engine.rallyCd)}s)` : `Hiệu Triệu Tập Hợp (${RALLY_COOLDOWN}s)`}
            </button>
          )}

          <div className="flex-1 grid grid-cols-5 gap-1.5 min-w-[260px]">
            {engine.squad.map((d, idx) => {
              const sp = SPECIES[d.speciesId];
              const u = engine.units.find((x) => x.side === 'player' && x.slotIdx === idx);
              const pct = u ? Math.round((u.charge / FULL_CHARGE) * 100) : 0;
              const full = u && u.charge >= FULL_CHARGE;
              return (
                <div
                  key={d.uid}
                  className="rounded-xl border-2 p-1.5 bg-white/75 flex items-center gap-1.5"
                  style={{
                    borderColor: full ? '#ffd24a' : TIER_INFO[sp.tier].color,
                    opacity: engine.summoned && !u ? 0.4 : 1,
                    boxShadow: full ? '0 0 10px rgba(255,210,74,0.8)' : undefined,
                  }}
                >
                  <DragonChip sp={sp} small stage={d.stage} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-extrabold truncate">{d.name}</div>
                    <div className="h-1.5 bg-black/15 rounded-full overflow-hidden mt-0.5">
                      <div className="h-full bg-amber-400" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="text-[9px] text-ink-soft flex items-center gap-0.5">
                      <Zap size={9} /> {u ? (full ? 'Đầy nộ!' : `${pct}%`) : engine.summoned ? 'Gục' : 'Chờ'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Kết quả Thắng / Thua */}
      {(engine.phase === 'victory' || engine.phase === 'defeat') && reward && (
        <div className="absolute inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="notebook p-6 text-center w-96">
            <div className="font-display text-3xl font-extrabold" style={{ color: engine.phase === 'victory' ? '#b8760a' : '#7a3030' }}>
              {engine.phase === 'victory' ? '★ Chiến Thắng! ★' : 'Thất Thủ'}
            </div>
            {reward.starsEarned !== undefined && (
              <div className="flex justify-center gap-1 mt-1">
                {[1, 2, 3].map((k) => <Star key={k} size={22} className={k <= reward.starsEarned! ? 'text-amber-500 fill-amber-400' : 'text-black/20'} />)}
              </div>
            )}
            {reward.rankDelta !== undefined && (
              <div className={`text-sm font-bold mt-1 ${reward.rankDelta >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                Điểm Rank Thiên Đỉnh: {reward.rankDelta >= 0 ? `+${reward.rankDelta}` : reward.rankDelta}
              </div>
            )}
            <div className="text-xs text-ink-soft mt-1">Trận Pháp: <b>{engine.glyphCasts}</b> · Tử trận: <b>{engine.playerDeaths}</b></div>
            <div className="mt-2 text-sm font-bold">Phần thưởng:</div>
            <div className="flex justify-center gap-2 flex-wrap mt-1 text-xs font-bold">
              {ELEMENTS.map((e) => <span key={e} style={{ color: ELEMENT_INFO[e].css }}>{ELEMENT_INFO[e].name} +{reward.essence[e] ?? 0}</span>)}
            </div>
            <div className="mt-1 text-xs font-bold">
              📜 +{reward.glyphs} Mảnh Cổ Ngữ · 🍎 +{reward.food} Thức Ăn
              {reward.stones > 0 ? ` · 💎 +${reward.stones} Đá` : ''}
              {reward.genesisCrystals > 0 ? ` · ✨ +${reward.genesisCrystals} Tinh Thể Sáng Thế` : ''}
            </div>
            <div className="flex gap-2 mt-4">
              <button className="btn-ink flex-1" onClick={onExit}>Tiếp tục</button>
              <button className="btn-ink flex-1" onClick={() => setMode('island')}>Về Đảo Mây</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export type { DragonInstance };
