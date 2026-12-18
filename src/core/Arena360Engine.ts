// Đấu Trường Tự Do 360° (GDD v2.0): Nút Triệu Hồi Chung Miễn Phí, Hybrid Ground/Air AI,
// Thần Vực, Bullet-Time Glyph Link, PvE 5 Vùng / Săn Boss Giáp Nguyên Tố / Cổng Thế Giới Rồng & PvP Rank Thiên Đỉnh.
import {
  ELEMENT_INFO, LORD_IDS, SINH, SPECIES, TIER_INFO, TIERS, elementMultiplier, getStats, isSinh, makeDragon,
  type AttackStyle, type DivineDomain, type DragonInstance, type DragonSpecies, type Element, type MovementType, type Tier,
} from '../data/dragons';
import { PVE_STAGES, currentWeeklyLaw, type CelestialLaw } from '../data/progression';
import type { Variant } from '../store/gameStore';

export type BattleMode = 'pve' | 'pvp';
export type Side = 'player' | 'enemy';
export type Phase = 'playing' | 'victory' | 'defeat';

export const ARENA_R = 420;
export const DEPTH = 0.56;
export const FULL_CHARGE = 100;
export const RALLY_COOLDOWN = 8;
export const SUDDEN_DEATH_TIME = 60;
const SLOW = 0.28;

export interface Unit {
  id: string;
  side: Side;
  slotIdx: number;
  species: DragonSpecies;
  name: string;
  level: number;
  tier: Tier;
  stage: 'baby' | 'adult';
  movementType: MovementType;
  imprint?: Element;
  /** Tàn Hồn (GDD v5.3 Mục 2.5): khi rồng gục, tồn tại 15s làm 1 mắt xích cầu nối, dùng 1 lần tan biến */
  remnantTimer: number;
  isBoss?: boolean;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  atk: number;
  def: number;
  range: number;
  rate: number;
  speed: number;
  cd: number;
  alive: boolean;
  freeze: number;
  root: number;
  slow: number;
  burn: number;
  burnTick: number;
  stun: number;
  charge: number;
  novaCd: number;
  hitFlash: number;
  attackAnim: number;
  facing: number;
  spawnT: number;
  /** Boss tụ lực đỏ (có thể ngắt bằng Glyph Link) */
  bossCastTimer: number;
  bossCastCd: number;
}

export interface Projectile {
  id: string;
  side: Side;
  x: number;
  y: number;
  tx: number;
  ty: number;
  targetId: string;
  speed: number;
  style: AttackStyle;
  color: number;
  dmg: number;
  aoe?: number;
  els: Element[];
  domainBoost?: boolean;
}

export type Vfx =
  | { kind: 'slash'; x: number; y: number; dir: number; color: number; ice?: boolean }
  | { kind: 'vine'; x: number; y: number }
  | { kind: 'fire_boom'; x: number; y: number; r: number }
  | { kind: 'frost'; x: number; y: number }
  | { kind: 'slam'; x: number; y: number }
  | { kind: 'nova'; x: number; y: number; r: number; color: number }
  | { kind: 'damage'; x: number; y: number; amount: number; adv?: boolean; heal?: boolean; chaos?: boolean }
  | { kind: 'label'; x: number; y: number; text: string; color: number }
  | { kind: 'glyph_chain'; nodes: { x: number; y: number; color: number }[] }
  | { kind: 'backlash'; x: number; y: number }
  | { kind: 'genesis' }
  | { kind: 'sudden_bolt'; x: number; y: number };

export type GlyphResult =
  | { kind: 'none'; text: string }
  | { kind: 'chain'; text: string; length: number; interrupted?: boolean }
  | { kind: 'backlash'; text: string }
  | { kind: 'genesis'; text: string };

let seq = 0;
const uid = (p: string) => `${p}${++seq}`;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

/** Mở khóa sẵn 5 ô đội hình (GDD v5.3 Mục 3). Tối đa 2 Dị Long/đội; PvP kiểm tra thêm Luật Tuần. */
export function squadValid(list: DragonInstance[], mode: BattleMode, law?: CelestialLaw): { ok: boolean; max: number; text: string } {
  const max = 5;
  if (list.length === 0) return { ok: false, max, text: 'Chọn ít nhất 1 rồng (tối đa 5 rồng).' };
  if (list.length > max) return { ok: false, max, text: 'Tối đa 5 rồng trong đội hình.' };
  const variantCount = list.filter((d) => SPECIES[d.speciesId].tier === 'variant').length;
  if (variantCount > 2) return { ok: false, max, text: 'Tối đa 2 Dị Long trong cùng 1 đội hình (GDD v5.3).' };
  if (mode === 'pvp' && law?.maxEmperor) {
    const empCount = list.filter((d) => SPECIES[d.speciesId].tier === 'emperor').length;
    if (empCount > law.maxEmperor) {
      return { ok: false, max, text: `Luật Tuần: tối đa ${law.maxEmperor} Long Đế trong Thách Đấu Bóng.` };
    }
  }
  const lords = new Set(list.filter((d) => LORD_IDS.includes(d.speciesId)).map((d) => d.speciesId));
  const all5 = lords.size === LORD_IDS.length;
  return {
    ok: true,
    max,
    text: all5 ? '✦ Đủ 5 Long Đế: sẵn sàng Sáng Thế Thiên Địa (Ngân Hà)!' : `Đội hình ${list.length}/5 sẵn sàng xuất trận.`,
  };
}

/** Tạo đội hình đối thủ Thách Đấu Bóng (PvP) */
export function generatePvpOpponent(playerSquad: DragonInstance[], pvpPoints: number): DragonInstance[] {
  const avgLv = Math.max(1, Math.round(playerSquad.reduce((s, d) => s + d.level, 0) / Math.max(1, playerSquad.length)));
  const maxTierOrder = pvpPoints >= 450 ? 2 : pvpPoints >= 180 ? 1 : 0;
  const pool = Object.values(SPECIES).filter((s) => TIER_INFO[s.tier].order <= maxTierOrder);
  const out: DragonInstance[] = [];
  for (let i = 0; i < 5; i++) {
    const sp = pool[Math.floor(Math.random() * pool.length)];
    out.push(makeDragon(sp.id, undefined, Math.max(1, avgLv + (i === 0 ? 1 : 0))));
  }
  return out;
}

export class Arena360Engine {
  phase: Phase = 'playing';
  elapsed = 0;
  summoned = false;
  rallyCd = 0;
  rallyTimer = 0;
  rallyTarget = { x: 0, y: 0 };

  squad: DragonInstance[];
  enemySquad: DragonInstance[];
  units: Unit[] = [];
  projectiles: Projectile[] = [];
  vfx: Vfx[] = [];
  logs: string[] = [];

  slowMo = false;
  genesisTimer = 0;
  suddenDeath = false;
  private suddenBoltCd = 2.5;

  /** PvP Glyph Clash: đối thủ đang tụ Trận Pháp (người chơi vẽ nhanh hơn sẽ ngắt!) */
  enemyGlyphWarning = 0;
  private enemyGlyphCd = 11;

  glyphCasts = 0;
  playerDeaths = 0;
  enemyLabel: string;
  weeklyLaw: CelestialLaw | null;
  version = 0;
  private uiT = 0;
  private listeners = new Set<() => void>();

  constructor(
    public mode: BattleMode,
    squad: DragonInstance[],
    public variant: Variant = 'explore',
    public stageId = 1,
    pvpOpponent?: DragonInstance[],
  ) {
    this.squad = squad.slice(0, 5);
    this.weeklyLaw = mode === 'pvp' ? currentWeeklyLaw() : null;
    this.enemySquad = [];

    if (variant === 'explore') {
      const st = PVE_STAGES.find((x) => x.id === stageId) ?? PVE_STAGES[0];
      this.enemyLabel = st.name;
      this.spawnExploreEnemies(st.element, stageId >= 4 ? 1 : 0, stageId);
    } else if (variant === 'boss') {
      this.enemyLabel = 'Đền Phong Ấn Cổ Xưa — Săn Boss';
      this.spawnSealBoss(stageId);
    } else if (variant === 'portal') {
      this.enemyLabel = 'Cổng Thế Giới Rồng — Thực Thể Hư Không';
      this.spawnPortalRaid();
    } else {
      this.enemyLabel = 'Thách Đấu Bóng (PvP 5v5)';
      this.enemySquad = pvpOpponent ?? generatePvpOpponent(this.squad, 100);
      this.spawnTeamUnits(this.enemySquad, 'enemy');
    }

    this.log(`${this.enemyLabel}: Bấm [Triệu Hồi Đội Hình] để gọi toàn bộ ${this.squad.length} rồng ra sân miễn phí!`);
  }

  subscribe(fn: () => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  private emit() { this.version++; this.listeners.forEach((f) => f()); }
  log(s: string) { this.logs.push(s); if (this.logs.length > 40) this.logs.shift(); }
  drainVfx() { const v = this.vfx; this.vfx = []; return v; }

  // ---------------------------------------------------------------- Khởi tạo kẻ địch
  private spawnExploreEnemies(mainEl: Element, maxOrder: number, stageId: number) {
    const pool = Object.values(SPECIES).filter((s) => TIER_INFO[s.tier].order <= maxOrder && s.tier !== 'emperor');
    const themed = pool.filter((s) => s.elements.includes(mainEl));
    const list: DragonInstance[] = [];
    for (let i = 0; i < 5; i++) {
      const src = i < 3 && themed.length ? themed : pool;
      const sp = src[Math.floor(Math.random() * src.length)];
      list.push(makeDragon(sp.id, undefined, Math.max(1, stageId * 2)));
    }
    this.enemySquad = list;
    this.spawnTeamUnits(list, 'enemy', 0.8 + stageId * 0.14);
  }

  private spawnSealBoss(stageId: number) {
    // 3 Boss MVP theo GDD v5.3: Thạch Giáp (Thổ), Lôi Ưng (Hỏa), Kính Yêu (Kim)
    const bossDefs: { id: string; name: string }[] = [
      { id: 'lac_son_thach_long', name: 'Boss Thạch Giáp' },
      { id: 'xuan_viem_long', name: 'Boss Lôi Ưng' },
      { id: 'kim_tinh_than_long', name: 'Boss Kính Yêu' },
    ];
    const bdef = bossDefs[(stageId - 1) % bossDefs.length];
    const bossSp = SPECIES[bdef.id] ?? SPECIES.tho_co_ban;
    const d = makeDragon(bossSp.id, bdef.name, Math.max(4, stageId * 3));
    const boss = this.createUnit(d, 'enemy', 0, 0, -190, 3.6);
    boss.isBoss = true;
    boss.maxShield = Math.round(boss.maxHp * 0.4);
    boss.shield = boss.maxShield;
    boss.bossCastCd = 9;
    this.units.push(boss);

    const guards = ['kim_co_ban', 'thuy_co_ban'].map((id) => makeDragon(id, undefined, Math.max(1, stageId * 2)));
    guards.forEach((g, idx) => {
      this.units.push(this.createUnit(g, 'enemy', idx + 1, idx === 0 ? -135 : 135, -140, 0.85));
    });
  }

  private spawnPortalRaid() {
    const voidSp = SPECIES.hac_de_huyen_thuy_long;
    const bossD = makeDragon(voidSp.id, 'Thực Thể Hư Không', 10);
    const boss = this.createUnit(bossD, 'enemy', 0, 0, -185, 4.2);
    boss.isBoss = true;
    boss.maxShield = Math.round(boss.maxHp * 0.45);
    boss.shield = boss.maxShield;
    boss.bossCastCd = 8.5;
    this.units.push(boss);

    const echoes = ['bang_hai_long', 'xuan_viem_long', 'lac_son_thach_long'].map((id) => makeDragon(id, undefined, 6));
    echoes.forEach((d, idx) => {
      this.units.push(this.createUnit(d, 'enemy', idx + 1, (idx - 1) * 145, -120, 0.95));
    });
  }

  private spawnTeamUnits(team: DragonInstance[], side: Side, hpMul = 1) {
    // Phân vai Tiền Tuyến (2 ô đi bộ) & Không Trung (3 ô bay lượn)
    const groundIdx: number[] = [];
    const airIdx: number[] = [];
    team.forEach((d, i) => {
      if (SPECIES[d.speciesId].movementType === 'ground' && groundIdx.length < 2) groundIdx.push(i);
      else airIdx.push(i);
    });
    const baseY = side === 'player' ? 165 : -165;
    const frontY = side === 'player' ? 115 : -115;

    groundIdx.forEach((slotIdx, k) => {
      const x = groundIdx.length === 1 ? 0 : (k === 0 ? -95 : 95);
      const u = this.createUnit(team[slotIdx], side, slotIdx, x, frontY, hpMul);
      u.movementType = 'ground';
      this.units.push(u);
    });
    airIdx.forEach((slotIdx, k) => {
      const spread = airIdx.length <= 1 ? 0 : (k - (airIdx.length - 1) / 2) * 125;
      const u = this.createUnit(team[slotIdx], side, slotIdx, spread, baseY + 45 * (side === 'player' ? 1 : -1), hpMul);
      u.movementType = 'air';
      this.units.push(u);
    });
  }

  private createUnit(d: DragonInstance, side: Side, slotIdx: number, x: number, y: number, hpMul = 1): Unit {
    const sp = SPECIES[d.speciesId];
    const st = getStats(d);
    return {
      id: uid(side === 'player' ? 'p' : 'e'),
      side,
      slotIdx,
      species: sp,
      name: d.name,
      level: d.level,
      tier: sp.tier,
      stage: d.stage ?? 'adult',
      movementType: sp.movementType,
      imprint: d.imprint,
      remnantTimer: 0,
      x,
      y,
      hp: Math.round(st.hp * hpMul),
      maxHp: Math.round(st.hp * hpMul),
      shield: 0,
      maxShield: 0,
      atk: st.atk,
      def: st.def,
      range: sp.attack.range,
      rate: sp.attack.rate,
      speed: sp.attack.speed,
      cd: 0.35,
      alive: true,
      freeze: 0,
      root: 0,
      slow: 0,
      burn: 0,
      burnTick: 0,
      stun: 0,
      charge: 0,
      novaCd: 6,
      hitFlash: 0,
      attackAnim: 0,
      facing: side === 'player' ? 1 : -1,
      spawnT: 0,
      bossCastTimer: 0,
      bossCastCd: 10,
    };
  }

  // ---------------------------------------------------------------- Nút Triệu Hồi Chung Miễn Phí & Hiệu Triệu Tập Hợp
  /** Triệu hồi toàn bộ đội hình (tối đa 5 rồng) ra sân cùng lúc — 0 Linh Khí! */
  summonAll(): boolean {
    if (this.summoned || this.phase !== 'playing') return false;
    this.summoned = true;
    this.spawnTeamUnits(this.squad, 'player', 1);

    for (const u of this.units) {
      if (u.side !== 'player') continue;
      const col = u.species.aura ?? ELEMENT_INFO[u.species.elements[0]].color;
      this.vfx.push({ kind: 'nova', x: u.x, y: u.y, r: u.tier === 'emperor' ? 115 : 55, color: col });
      if (u.tier === 'emperor' && u.species.domain) {
        const ampName = ELEMENT_INFO[u.species.domain.amplifies].name;
        this.vfx.push({ kind: 'label', x: u.x, y: u.y, text: `✦ ${u.species.domain.name} (+${ampName})`, color: col });
        this.log(`✦ ${u.name} khai mở ${u.species.domain.name} — khuếch đại hệ ${ampName}!`);
      }
    }
    this.log(`⚔ Toàn bộ ${this.squad.length} rồng đã xuất trận! Chờ vòng sáng vàng để vẽ Trận Pháp Tương Sinh.`);
    this.emit();
    return true;
  }

  /** Hiệu Triệu Tập Hợp (hồi chiêu 8s): gom đàn rồng về tâm chiến trường */
  rally(tx = 0, ty = 40): boolean {
    if (!this.summoned || this.rallyCd > 0 || this.phase !== 'playing') return false;
    this.rallyCd = RALLY_COOLDOWN;
    this.rallyTimer = 1.8;
    this.rallyTarget = { x: tx, y: ty };
    this.vfx.push({ kind: 'nova', x: tx, y: ty, r: 95, color: 0xffe08a });
    this.vfx.push({ kind: 'label', x: tx, y: ty - 20, text: '✦ Hiệu Triệu Tập Hợp!', color: 0xffe08a });
    this.log('✦ Hiệu Triệu Tập Hợp! Đàn rồng hội tụ về trung tâm.');
    this.emit();
    return true;
  }

  // ---------------------------------------------------------------- Thần Vực (Divine Domain)
  activeDomains(side: Side): { unit: Unit; domain: DivineDomain; amplifies: Element; color: number }[] {
    const out: { unit: Unit; domain: DivineDomain; amplifies: Element; color: number }[] = [];
    for (const u of this.units) {
      if (!u.alive || u.side !== side || u.tier !== 'emperor') continue;
      const el = u.species.elements[0];
      const amplifies = u.species.domain?.amplifies ?? SINH[el];
      const domain = u.species.domain ?? { name: 'Thần Vực', amplifies, desc: '' };
      out.push({ unit: u, domain, amplifies, color: u.species.aura ?? ELEMENT_INFO[el].color });
    }
    return out;
  }

  isDomainBoosted(u: Unit): boolean {
    if (!u.alive) return false;
    for (const d of this.activeDomains(u.side)) {
      if (d.unit.id !== u.id && u.species.elements.includes(d.amplifies)) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- Vòng lặp 60 FPS
  update(rawDt: number) {
    if (this.phase !== 'playing') return;
    const dt = rawDt * (this.slowMo ? SLOW : 1);
    this.elapsed += dt;
    this.rallyCd = Math.max(0, this.rallyCd - dt);
    this.rallyTimer = Math.max(0, this.rallyTimer - dt);

    // Thiên Phạt (Sudden Death sau 60s)
    if (this.elapsed >= SUDDEN_DEATH_TIME) {
      if (!this.suddenDeath) {
        this.suddenDeath = true;
        this.vfx.push({ kind: 'label', x: 0, y: -40, text: '⚡ THIÊN PHẠT! (Giảm hồi máu · Tăng sát thương)', color: 0xffd24a });
        this.log('⚡ Thiên Phạt sau 60 giây! Sấm sét giáng xuống toàn đấu trường.');
      }
      this.suddenBoltCd -= dt;
      if (this.suddenBoltCd <= 0) {
        this.suddenBoltCd = 2.4;
        const alive = this.units.filter((u) => u.alive);
        if (alive.length) {
          const pick = alive[Math.floor(Math.random() * alive.length)];
          this.vfx.push({ kind: 'sudden_bolt', x: pick.x, y: pick.y });
          this.hurt(null, pick, pick.maxHp * 0.06, false, false, false);
        }
      }
    }

    // PvP Glyph Clash: AI đối thủ tụ lực Trận Pháp
    if (this.mode === 'pvp' && this.summoned) {
      if (this.enemyGlyphWarning > 0) {
        this.enemyGlyphWarning -= dt;
        if (this.enemyGlyphWarning <= 0) {
          this.executeEnemyGlyph();
        }
      } else {
        this.enemyGlyphCd -= dt;
        if (this.enemyGlyphCd <= 0 && this.units.some((u) => u.alive && u.side === 'enemy')) {
          this.enemyGlyphWarning = 3.0;
          this.enemyGlyphCd = 13;
          this.vfx.push({ kind: 'label', x: 0, y: -150, text: '⚠ Địch đang vẽ Trận Pháp! Vẽ nhanh để áp chế!', color: 0xff7052 });
        }
      }
    }

    this.updateUnits(dt);
    this.updateProjectiles(dt);

    if (this.genesisTimer > 0) {
      this.genesisTimer -= dt;
      const healMult = this.suddenDeath ? 0.5 : 1;
      for (const u of this.units) {
        if (!u.alive) continue;
        if (u.side === 'enemy') this.hurt(null, u, 75 * dt, false, true, true);
        else u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.05 * healMult * dt);
      }
    }

    // Dọn dẹp unit tử trận (giữ lại Tàn Hồn của rồng người chơi trong 15s làm cầu nối Glyph Link)
    for (const u of this.units) {
      if (!u.alive && u.side === 'player' && u.remnantTimer === 15) this.playerDeaths++;
    }
    this.units = this.units.filter((u) => u.alive || u.remnantTimer > 0);

    // Kiểm tra thắng/thua
    const enemyAlive = this.units.some((u) => u.alive && u.side === 'enemy');
    const playerAlive = this.units.some((u) => u.alive && u.side === 'player');
    if (!enemyAlive) {
      this.phase = 'victory';
      this.log('★ CHIẾN THẮNG! Toàn bộ kẻ địch đã bị đánh bại! ★');
      this.emit();
      return;
    }
    if (this.summoned && !playerAlive) {
      this.phase = 'defeat';
      this.log('Đội hình của bạn đã thất thủ...');
      this.emit();
      return;
    }

    this.uiT += rawDt;
    if (this.uiT >= 0.1) { this.uiT = 0; this.emit(); }
  }

  private executeEnemyGlyph() {
    const enemies = this.units.filter((u) => u.alive && u.side === 'enemy');
    const players = this.units.filter((u) => u.alive && u.side === 'player');
    if (!enemies.length || !players.length) return;
    this.vfx.push({ kind: 'glyph_chain', nodes: enemies.slice(0, 3).map((u) => ({ x: u.x, y: u.y, color: 0xff5a4a })) });
    this.vfx.push({ kind: 'label', x: 0, y: -110, text: '💥 Địch tung Trận Pháp!', color: 0xff5a4a });
    for (const p of players) {
      this.hurt(null, p, 95, false, false);
      p.freeze = Math.max(p.freeze, 0.9);
    }
  }

  private updateUnits(dt: number) {
    for (const u of this.units) {
      if (!u.alive) {
        if (u.remnantTimer > 0) u.remnantTimer = Math.max(0, u.remnantTimer - dt);
        continue;
      }
      u.spawnT = Math.min(1, u.spawnT + dt * 2.8);
      u.hitFlash = Math.max(0, u.hitFlash - dt * 4);
      u.attackAnim = Math.max(0, u.attackAnim - dt * 3.5);
      u.freeze = Math.max(0, u.freeze - dt);
      u.root = Math.max(0, u.root - dt);
      u.slow = Math.max(0, u.slow - dt);
      u.stun = Math.max(0, u.stun - dt);

      // Tốc độ tích nộ theo GDD v5.3 (11s–13.5s) + Thần Vực Long Đế (+15% tốc nộ cho hệ nó sinh ra)
      const baseChargePerSec = FULL_CHARGE / (u.species.chargeSeconds || TIER_INFO[u.tier].chargeSeconds);
      const domainMult = this.isDomainBoosted(u) ? 1.15 : 1;
      const lawMult =
        this.weeklyLaw?.chargeBoostElements && u.species.elements.some((e) => this.weeklyLaw!.chargeBoostElements!.includes(e))
          ? (this.weeklyLaw.chargeBoostMult ?? 1)
          : 1;
      if (this.summoned) {
        u.charge = Math.min(FULL_CHARGE, u.charge + baseChargePerSec * domainMult * lawMult * dt);
      }

      if (u.burn > 0) {
        u.burn -= dt; u.burnTick += dt;
        if (u.burnTick >= 0.5) { u.burnTick = 0; this.hurt(null, u, 10, false, true); if (!u.alive) continue; }
      }

      // Boss Tụ Lực Đỏ (có thể ngắt bằng Glyph Link)
      if (u.isBoss && this.summoned) {
        if (u.bossCastTimer > 0) {
          u.bossCastTimer -= dt;
          if (u.bossCastTimer <= 0) {
            this.vfx.push({ kind: 'nova', x: u.x, y: u.y, r: 300, color: 0xff3b2f });
            this.vfx.push({ kind: 'label', x: u.x, y: u.y - 60, text: '🔥 BOSS BÙNG NỔ!', color: 0xff3b2f });
            for (const p of this.units) if (p.alive && p.side === 'player') this.hurt(u, p, u.atk * 2.1, false);
          }
          continue; // đang tụ lực đỏ thì đứng yên
        } else {
          u.bossCastCd -= dt;
          if (u.bossCastCd <= 0) {
            u.bossCastTimer = 4.0;
            u.bossCastCd = 13;
            this.vfx.push({ kind: 'label', x: u.x, y: u.y - 65, text: '⚠ BOSS TỤ LỰC ĐỎ! Vẽ Glyph Link để ngắt!', color: 0xff4a3a });
            this.log('⚠ Boss đang Tụ Lực Đỏ! Vẽ Trận Pháp Tương Sinh để Ngắt Chiêu!');
          }
        }
      }

      // Chưa triệu hồi đội hình người chơi -> địch tuần tra nhẹ
      if (!this.summoned) continue;

      const disabled = u.freeze > 0 || u.stun > 0;
      if (disabled) continue;

      // Hiệu Triệu Tập Hợp: ưu tiên gom đội hình người chơi về điểm rally
      if (u.side === 'player' && this.rallyTimer > 0) {
        const dx = this.rallyTarget.x - u.x, dy = this.rallyTarget.y - u.y;
        const L = Math.hypot(dx, dy);
        if (L > 45) {
          u.facing = dx >= 0 ? 1 : -1;
          u.x += (dx / L) * u.speed * 1.45 * dt;
          u.y += (dy / L) * u.speed * 1.45 * dt;
          continue;
        }
      }

      // Tìm mục tiêu gần nhất
      let tgt: Unit | null = null, bd = Infinity;
      for (const o of this.units) {
        if (!o.alive || o.side === u.side) continue;
        const d = dist(u.x, u.y, o.x, o.y);
        if (d < bd) { bd = d; tgt = o; }
      }
      if (!tgt) continue;

      if (Math.abs(tgt.x - u.x) > 4) u.facing = tgt.x > u.x ? 1 : -1;
      if (bd - 18 <= u.range) {
        u.cd -= dt;
        if (u.cd <= 0) { u.cd = 1 / u.rate; u.attackAnim = 1; this.attack(u, tgt); }
      } else if (u.root <= 0) {
        const sp = u.speed * (u.slow > 0 ? 0.5 : 1);
        const dx = tgt.x - u.x, dy = tgt.y - u.y, L = Math.hypot(dx, dy) || 1;
        u.x += (dx / L) * sp * dt;
        u.y += (dy / L) * sp * dt;
      }

      // Giãn cách tránh chồng khít
      for (const o of this.units) {
        if (o === u || !o.alive) continue;
        const dd = dist(u.x, u.y, o.x, o.y);
        if (dd < 38 && dd > 0.01) {
          u.x += ((u.x - o.x) / dd) * 32 * dt;
          u.y += ((u.y - o.y) / dd) * 32 * dt;
        }
      }
      const r = Math.hypot(u.x, u.y);
      if (r > ARENA_R - 18) { u.x *= (ARENA_R - 18) / r; u.y *= (ARENA_R - 18) / r; }

      // Chiêu phạm vi tự động cho bậc Cổ Đại trở lên
      const ord = TIER_INFO[u.tier].order;
      if (ord >= 3 && !u.isBoss) {
        u.novaCd -= dt;
        const R = ord === 3 ? 115 : ord === 4 ? 135 : 155;
        if (u.novaCd <= 0 && this.units.some((o) => o.alive && o.side !== u.side && dist(u.x, u.y, o.x, o.y) < R)) {
          u.novaCd = ord === 3 ? 11 : ord === 4 ? 9.5 : 8;
          this.nova(u, R, ord === 5 ? 1.45 : 1);
        }
      }
    }
  }

  private nova(u: Unit, R: number, power: number) {
    const el = u.species.elements[0];
    const boosted = this.isDomainBoosted(u);
    const dMul = (boosted ? 1.25 : 1) * (this.suddenDeath ? 1.6 : 1);
    const fxMul = boosted ? 1.4 : 1;
    this.vfx.push({ kind: 'nova', x: u.x, y: u.y, r: R, color: ELEMENT_INFO[el].color });
    for (const o of this.units) {
      if (!o.alive || o.side === u.side || dist(u.x, u.y, o.x, o.y) > R) continue;
      const { mult, advantage } = elementMultiplier(u.species.elements, o.species.elements);
      this.hurt(u, o, u.atk * 1.45 * power * dMul * mult * (30 / (22 + o.def * 0.4)), advantage);
      if (!o.alive) continue;
      if (el === 'moc') o.root = Math.max(o.root, 2.2 * fxMul);
      if (el === 'thuy') o.freeze = Math.max(o.freeze, 1.5 * fxMul);
      if (el === 'hoa') o.burn = Math.max(o.burn, 3.2 * fxMul);
      if (el === 'kim') o.slow = Math.max(o.slow, 2.8 * fxMul);
      if (el === 'tho') { const dx = o.x - u.x, dy = o.y - u.y, L = Math.hypot(dx, dy) || 1; o.x += (dx / L) * 55 * fxMul; o.y += (dy / L) * 55 * fxMul; }
    }
  }

  private attack(u: Unit, tgt: Unit) {
    const boosted = this.isDomainBoosted(u);
    const suddenMul = this.suddenDeath ? 1.6 + Math.max(0, this.elapsed - SUDDEN_DEATH_TIME) * 0.02 : 1;
    const base = u.atk * (boosted ? 1.25 : 1) * suddenMul;
    const fxMul = boosted ? 1.4 : 1;
    const st = u.species.attack.style;
    const el = u.species.elements[0];
    const col = ELEMENT_INFO[el].color;

    if (st === 'slash' || st === 'slam' || st === 'ice_slash') {
      this.vfx.push(st === 'slam' ? { kind: 'slam', x: tgt.x, y: tgt.y } : { kind: 'slash', x: tgt.x, y: tgt.y, dir: u.facing, color: st === 'ice_slash' ? 0x5ff2ff : col, ice: st === 'ice_slash' });
      const { mult, advantage } = elementMultiplier(u.species.elements, tgt.species.elements);
      this.hurt(u, tgt, base * mult * (30 / (22 + tgt.def * 0.4)), advantage);
      if (tgt.alive) {
        if (st === 'slam') { const dx = tgt.x - u.x, dy = tgt.y - u.y, L = Math.hypot(dx, dy) || 1; tgt.x += (dx / L) * 20 * fxMul; tgt.y += (dy / L) * 20 * fxMul; }
        if (st === 'ice_slash') { tgt.freeze = Math.max(tgt.freeze, 1 * fxMul); this.vfx.push({ kind: 'frost', x: tgt.x, y: tgt.y }); }
      }
      return;
    }
    this.projectiles.push({
      id: uid('pr'), side: u.side, x: u.x, y: u.y, tx: tgt.x, ty: tgt.y, targetId: tgt.id,
      speed: st === 'fireball' ? 350 : 410, style: st, color: col, dmg: base,
      aoe: st === 'fireball' ? (u.species.attack.aoe ?? 72) * (boosted ? 1.25 : 1) : undefined,
      els: u.species.elements, domainBoost: boosted,
    });
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const t = this.units.find((u) => u.alive && u.id === p.targetId) ?? null;
      if (t) { p.tx = t.x; p.ty = t.y; }
      const dx = p.tx - p.x, dy = p.ty - p.y, L = Math.hypot(dx, dy);
      const step = p.speed * dt;
      if (L <= step + 10) { this.land(p, t); this.projectiles.splice(i, 1); }
      else { p.x += (dx / L) * step; p.y += (dy / L) * step; }
    }
  }

  private land(p: Projectile, t: Unit | null) {
    const hurtUnit = (o: Unit) => {
      const { mult, advantage } = elementMultiplier(p.els, o.species.elements);
      this.hurt(null, o, p.dmg * mult * (30 / (22 + o.def * 0.4)), advantage);
    };
    if (p.style === 'fireball') {
      this.vfx.push({ kind: 'fire_boom', x: p.tx, y: p.ty, r: p.aoe ?? 72 });
      for (const o of this.units) if (o.alive && o.side !== p.side && dist(o.x, o.y, p.tx, p.ty) <= (p.aoe ?? 72)) hurtUnit(o);
      return;
    }
    if (!t || !t.alive) return;
    hurtUnit(t);
    if (!t.alive) return;
    const fxMul = p.domainBoost ? 1.4 : 1;
    if (p.style === 'frost') { t.freeze = Math.max(t.freeze, 1.2 * fxMul); this.vfx.push({ kind: 'frost', x: t.x, y: t.y }); }
    if (p.style === 'vine') { t.root = Math.max(t.root, 1.5 * fxMul); this.vfx.push({ kind: 'vine', x: t.x, y: t.y }); }
  }

  private hurt(att: Unit | null, u: Unit, dmg: number, adv = false, silent = false, chaos = false) {
    if (!u.alive) return;
    let d = Math.max(1, Math.round(dmg));
    // Thanh Giáp Nguyên Tố của Boss: Tương Khắc phá giáp ×2.2, Hỗn Mang xuyên thẳng giáp!
    if (u.shield > 0 && !chaos) {
      const shieldDmg = Math.round(d * (adv ? 2.2 : 1));
      u.shield = Math.max(0, u.shield - shieldDmg);
      d = Math.max(1, Math.round(d * 0.35));
      if (u.shield === 0) {
        u.stun = Math.max(u.stun, 2.5);
        this.vfx.push({ kind: 'label', x: u.x, y: u.y - 68, text: '💥 VỠ GIÁP NGUYÊN TỐ!', color: 0xffe08a });
        this.log(`💥 Đã phá vỡ Giáp Nguyên Tố của ${u.name}!`);
      }
    }
    u.hp -= d;
    u.hitFlash = 1;
    if (att) att.charge = Math.min(FULL_CHARGE, att.charge + 2.5);
    if (!silent) this.vfx.push({ kind: 'damage', x: u.x, y: u.y, amount: d, adv, chaos });
    if (u.hp <= 0) {
      u.alive = false;
      u.hp = 0;
      if (u.side === 'player') {
        u.remnantTimer = 15; // GDD v5.3 Mục 2.5: Tàn Hồn tồn tại 15s làm cầu nối Tương Sinh
        this.vfx.push({ kind: 'label', x: u.x, y: u.y - 42, text: '✦ TÀN HỒN (15s)', color: 0xa8e8ff });
      }
    }
  }

  // ---------------------------------------------------------------- Bullet-Time Glyph Link (GDD v5.3)
  beginGlyph() { this.slowMo = true; this.emit(); }
  fullUnits() {
    return this.units.filter(
      (u) => u.side === 'player' && ((u.alive && u.charge >= FULL_CHARGE) || (!u.alive && u.remnantTimer > 0)),
    );
  }
  static linkOk(a: Unit, b: Unit) {
    return a.species.elements.some((x) => b.species.elements.some((y) => isSinh(x, y)));
  }

  resolveGlyph(ids: string[]): GlyphResult {
    this.slowMo = false;
    const nodes = ids
      .map((id) => this.units.find((u) => u.id === id && (u.alive || u.remnantTimer > 0)))
      .filter((u): u is Unit => !!u);
    if (nodes.length < 2) { this.emit(); return { kind: 'none', text: 'Cần nối tối thiểu 2 rồng theo vòng Tương Sinh.' }; }
    const colorOf = (u: Unit) => ELEMENT_INFO[u.species.elements[0]].color;
    const livingNodes = nodes.filter((u) => u.alive);
    const lords = livingNodes.filter((u) => LORD_IDS.includes(u.species.id));

    let valid = true;
    for (let i = 0; i + 1 < nodes.length; i++) if (!Arena360Engine.linkOk(nodes[i], nodes[i + 1])) valid = false;

    if (!valid) {
      const bad = nodes[nodes.length - 1];
      if (bad.alive) {
        bad.charge = Math.max(0, bad.charge - 50);
        bad.stun = Math.max(bad.stun, 1.5);
        bad.hitFlash = 1;
        this.vfx.push({ kind: 'backlash', x: bad.x, y: bad.y });
      }
      this.vfx.push({ kind: 'label', x: bad.x, y: bad.y - 54, text: '⚠ SAI HỆ! (-50 nộ & Choáng 1.5s)', color: 0xff5a4a });
      this.log('⚠ Vẽ sai chiều Tương Sinh! Rồng nối sai mất 50 nộ & choáng 1.5s.');
      this.emit();
      return { kind: 'backlash', text: 'Sai chiều Tương Sinh (-50 nộ, choáng 1.5s).' };
    }

    // Tiêu thụ Tàn Hồn sau 1 lần làm cầu nối
    for (const u of nodes) {
      if (!u.alive && u.remnantTimer > 0) u.remnantTimer = 0;
    }

    // Kiểm tra ngắt chiêu Boss Tụ Lực Đỏ khi mắt cuối là Thủy (hoặc chuỗi hợp lệ)
    let interrupted = false;
    const tailNode = livingNodes[livingNodes.length - 1] ?? nodes[nodes.length - 1];
    const endEl = tailNode.species.elements[0];
    if (endEl === 'thuy') {
      for (const e of this.units) {
        if (e.alive && e.side === 'enemy' && e.isBoss && e.bossCastTimer > 0) {
          e.bossCastTimer = 0;
          e.freeze = Math.max(e.freeze, 2.0);
          interrupted = true;
          this.vfx.push({ kind: 'label', x: e.x, y: e.y - 74, text: '❄ NGẮT CHIÊU TỐI THƯỢNG!', color: 0x70e5ff });
          this.log('❄ Chuỗi kết Thủy ngắt chiêu tối thượng Boss & đóng băng 2s!');
        }
      }
    }
    if (this.enemyGlyphWarning > 0) {
      this.enemyGlyphWarning = 0;
      interrupted = true;
      this.vfx.push({ kind: 'label', x: 0, y: -120, text: '⚡ ÁP CHẾ TRẬN PHÁP ĐỊCH!', color: 0x70e5ff });
    }

    // Sáng Thế Thiên Địa (GDD v5.3 Mục 6.2: hệ số 30, bỏ qua giáp, chặn trần 40% Max HP trên Boss)
    if (nodes.length === 5 && lords.length === 5 && new Set(nodes.map((u) => u.species.elements[0])).size === 5) {
      for (const u of livingNodes) u.charge = 0;
      this.glyphCasts++;
      this.genesisTimer = 7;
      this.vfx.push({ kind: 'glyph_chain', nodes: nodes.map((u) => ({ x: u.x, y: u.y, color: colorOf(u) })) });
      this.vfx.push({ kind: 'genesis' });
      this.vfx.push({ kind: 'label', x: 0, y: -40, text: '✦ SÁNG THẾ THIÊN ĐỊA · NGÂN HÀ ✦', color: 0xffe9a0 });
      const avgAtk = livingNodes.reduce((s, u) => s + u.atk, 0) / Math.max(1, livingNodes.length);
      for (const e of this.units) {
        if (!e.alive || e.side !== 'enemy') continue;
        const rawDmg = avgAtk * 30;
        const cappedDmg = e.isBoss ? Math.min(rawDmg, e.maxHp * 0.4) : rawDmg;
        this.hurt(null, e, cappedDmg, false, false, true);
        e.freeze = Math.max(e.freeze, 2.0);
      }
      this.log('✦ SÁNG THẾ THIÊN ĐỊA! Bầu trời chuyển Ngân Hà (chặn trần 40% HP Boss).');
      this.emit();
      return { kind: 'genesis', text: 'Sáng Thế Thiên Địa (Ngân Hà)!' };
    }

    // Mắt cuối quyết định hiệu ứng, độ dài quyết định độ mạnh (GDD v5.3 Mục 2.3 & 6.2)
    const n = nodes.length;
    const lenMult = n >= 5 ? 18.5 : n === 4 ? 14.0 : n === 3 ? 9.9 : 6.0;
    const endRatio: Record<Element, number> = { kim: 1.0, hoa: 0.7, thuy: 0.6, tho: 0.4, moc: 0.3 };
    const avgAtk = livingNodes.reduce((s, u) => s + u.atk, 0) / Math.max(1, livingNodes.length);
    const chainDmg = avgAtk * lenMult * endRatio[endEl];
    const healMult = this.suddenDeath ? 0.5 : 1;
    const enemies = this.units.filter((e) => e.alive && e.side === 'enemy');
    const mainTarget = enemies.find((e) => e.isBoss) ?? enemies[0];

    this.glyphCasts++;
    this.vfx.push({ kind: 'glyph_chain', nodes: nodes.map((u) => ({ x: u.x, y: u.y, color: colorOf(u) })) });
    this.vfx.push({ kind: 'label', x: tailNode.x, y: tailNode.y - 56, text: `✦ CHUỖI ×${n} · KẾT ${ELEMENT_INFO[endEl].name.toUpperCase()}`, color: colorOf(tailNode) });
    this.vfx.push({ kind: 'nova', x: tailNode.x, y: tailNode.y, r: 160, color: colorOf(tailNode) });

    if (endEl === 'hoa') {
      for (const e of enemies) {
        const { mult, advantage } = elementMultiplier(['hoa'], e.species.elements);
        this.hurt(tailNode, e, chainDmg * mult * (100 / (100 + e.def)), advantage);
        if (e.alive) e.burn = Math.max(e.burn, 4.0);
      }
    } else if (mainTarget) {
      const armorBypass = tailNode.imprint === 'kim' ? 0.7 : 1;
      const { mult, advantage } = elementMultiplier([endEl], mainTarget.species.elements);
      this.hurt(tailNode, mainTarget, chainDmg * mult * (100 / (100 + mainTarget.def * armorBypass)), advantage);
      if (mainTarget.alive) {
        if (endEl === 'kim') { mainTarget.def = Math.max(0, Math.round(mainTarget.def * 0.2)); mainTarget.shield = 0; }
        if (endEl === 'thuy') mainTarget.freeze = Math.max(mainTarget.freeze, 2.0);
      }
    }
    if (endEl === 'tho') {
      for (const a of this.units) if (a.alive && a.side === 'player') a.shield = Math.max(a.shield, Math.round(a.maxHp * 0.25));
    }
    if (endEl === 'moc') {
      for (const a of this.units) if (a.alive && a.side === 'player') a.hp = Math.min(a.maxHp, a.hp + a.maxHp * 0.25 * healMult);
    }

    // Hiệu ứng Khắc Ấn (GDD v5.3 Mục 3.2) khi rồng kết chuỗi mang Khắc Ấn
    if (tailNode.imprint) {
      if (tailNode.imprint === 'moc') {
        const weakest = this.units.filter((a) => a.alive && a.side === 'player').sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        if (weakest) weakest.hp = Math.min(weakest.maxHp, weakest.hp + weakest.maxHp * 0.1 * healMult);
      } else if (tailNode.imprint === 'thuy' && mainTarget?.alive) {
        mainTarget.slow = Math.max(mainTarget.slow, 3.0);
      } else if (tailNode.imprint === 'hoa' && mainTarget?.alive) {
        mainTarget.burn = Math.max(mainTarget.burn, 4.0);
      } else if (tailNode.imprint === 'tho') {
        for (const a of this.units) if (a.alive && a.side === 'player' && a.movementType === 'ground') a.shield = Math.max(a.shield, Math.round(a.maxHp * 0.15));
      }
    }

    for (const u of livingNodes) u.charge = 0;
    this.log(`✦ Trận Pháp ×${n} kết hệ ${ELEMENT_INFO[endEl].name}!`);
    this.emit();
    return { kind: 'chain', text: interrupted ? `Ngắt chiêu! Chuỗi ×${n}` : `Chuỗi ×${n} (${ELEMENT_INFO[endEl].name})`, length: n, interrupted };
  }
}

export { TIERS, rand };
