// Long Giới — Dragon Realm (GDD v2.0): Ngũ Hành, 6 bậc phân cấp, 28 loài rồng, 2 hình thái Baby/Adult & Thần Vực.

export type Element = 'kim' | 'moc' | 'thuy' | 'hoa' | 'tho';
export const ELEMENTS: Element[] = ['kim', 'moc', 'thuy', 'hoa', 'tho'];

export interface ElementInfo { id: Element; name: string; zone: string; color: number; css: string; desc: string }
export const ELEMENT_INFO: Record<Element, ElementInfo> = {
  kim: { id: 'kim', name: 'Kim', zone: 'Mỏm Kim Quặng', color: 0xc9d3dd, css: '#8d9db0', desc: 'Kim loại, sắc bén, phòng thủ' },
  moc: { id: 'moc', name: 'Mộc', zone: 'Rừng Thanh Mộc', color: 0x5fc25a, css: '#43b440', desc: 'Cây cỏ, trói chân, hồi phục' },
  thuy: { id: 'thuy', name: 'Thủy', zone: 'Hồ Nguồn Thủy', color: 0x3fa7e8, css: '#2c9ce0', desc: 'Nước & băng, đóng băng' },
  hoa: { id: 'hoa', name: 'Hỏa', zone: 'Đồi Hỏa Diệm', color: 0xf0642d, css: '#e85525', desc: 'Lửa, thiêu đốt bùng nổ' },
  tho: { id: 'tho', name: 'Thổ', zone: 'Cao Nguyên Hoàng Thổ', color: 0xd7a53f, css: '#c28a1c', desc: 'Đất đá, kiên cố, địa chấn' },
};

/** Tương Sinh: Thủy → Mộc → Hỏa → Thổ → Kim → Thủy */
export const SINH: Record<Element, Element> = { thuy: 'moc', moc: 'hoa', hoa: 'tho', tho: 'kim', kim: 'thuy' };
/** Tương Khắc (+25% sát thương & phá Giáp Nguyên Tố): Kim → Mộc → Thổ → Thủy → Hỏa → Kim */
export const KHAC: Record<Element, Element> = { kim: 'moc', moc: 'tho', tho: 'thuy', thuy: 'hoa', hoa: 'kim' };
export const KHAC_BONUS = 0.25;
export const isSinh = (a: Element, b: Element) => SINH[a] === b;
export const isKhac = (a: Element, b: Element) => KHAC[a] === b;

export function sinhBetween(a: Element[], b: Element[]): { from: Element; to: Element } | null {
  for (const x of a) for (const y of b) {
    if (isSinh(x, y)) return { from: x, to: y };
    if (isSinh(y, x)) return { from: y, to: x };
  }
  return null;
}
export function sinhDirected(a: Element[], b: Element[]): boolean {
  return a.some((x) => b.some((y) => isSinh(x, y)));
}
export function elementMultiplier(atk: Element[], def: Element[]): { mult: number; advantage: boolean } {
  for (const a of atk) for (const d of def) if (isKhac(a, d)) return { mult: 1 + KHAC_BONUS, advantage: true };
  return { mult: 1, advantage: false };
}

// ------------------------------------------------------------------ 6 bậc phân cấp (GDD 3.2)
export type Tier = 'basic' | 'elite' | 'rare' | 'ancient' | 'epic' | 'legendary';
export const TIERS: Tier[] = ['basic', 'elite', 'rare', 'ancient', 'epic', 'legendary'];

export interface TierInfo {
  id: Tier; name: string; en: string; color: string; order: number;
  breedable: boolean; unique: boolean;
  /** Thời gian tích nộ cơ bản (giây) để đạt 100 nộ trong Đấu Trường */
  chargeSeconds: number;
  essenceMult: number;
  source: string;
}
export const TIER_INFO: Record<Tier, TierInfo> = {
  basic: { id: 'basic', name: 'Cơ Bản', en: 'Basic', color: '#9a8c70', order: 0, breedable: true, unique: false, chargeSeconds: 4.5, essenceMult: 1, source: 'Lai tạo' },
  elite: { id: 'elite', name: 'Tinh Anh', en: 'Elite', color: '#2fa355', order: 1, breedable: true, unique: false, chargeSeconds: 5.5, essenceMult: 1.3, source: 'Lai tạo' },
  rare: { id: 'rare', name: 'Quý Hiếm', en: 'Rare', color: '#2f8fd8', order: 2, breedable: true, unique: false, chargeSeconds: 7.5, essenceMult: 2.0, source: 'Lai tạo' },
  ancient: { id: 'ancient', name: 'Cổ Đại', en: 'Ancient', color: '#c9782a', order: 3, breedable: false, unique: false, chargeSeconds: 11, essenceMult: 3.0, source: 'Đền Phong Ấn' },
  epic: { id: 'epic', name: 'Sử Thi', en: 'Epic', color: '#9b4fd1', order: 4, breedable: false, unique: false, chargeSeconds: 14, essenceMult: 3.8, source: 'Đền Phong Ấn' },
  legendary: { id: 'legendary', name: 'Huyền Thoại', en: 'Legendary', color: '#e8a800', order: 5, breedable: false, unique: true, chargeSeconds: 17, essenceMult: 5.5, source: 'Đền Phong Ấn (Độc bản 1/1)' },
};
export const tierOrder = (t: Tier) => TIER_INFO[t].order;

// ------------------------------------------------------------------ Loài rồng (28 loài, 2 hình thái Baby & Adult)
export type TailTip = 'flame' | 'leaf' | 'crystal' | 'wave' | 'rock' | 'ice';
export type AttackStyle = 'slash' | 'vine' | 'frost' | 'fireball' | 'slam' | 'ice_slash';
export type MovementType = 'ground' | 'air';
export type GrowthStage = 'baby' | 'adult';

export interface AttackCfg { style: AttackStyle; range: number; rate: number; speed: number; aoe?: number }
export interface DivineDomain { name: string; amplifies: Element; desc: string }
export interface SpritePaths { adult: string; baby: string }

export interface DragonSpecies {
  id: string; name: string; title: string; elements: Element[]; tier: Tier;
  movementType: MovementType;
  colors: { body: number; belly: number; accent: number; horn: number; eye: number; armor?: number };
  tailTip: TailTip; armor?: boolean; hornGlow?: boolean; aura?: number;
  domain?: DivineDomain;
  sprites?: SpritePaths;
  size: number;
  attack: AttackCfg;
  stats: { hp: number; atk: number; def: number };
  lore: string;
}

const ATK_BY_EL: Record<Element, AttackCfg> = {
  kim: { style: 'slash', range: 76, rate: 0.95, speed: 64 },
  moc: { style: 'vine', range: 180, rate: 0.82, speed: 60 },
  thuy: { style: 'frost', range: 188, rate: 0.86, speed: 62 },
  hoa: { style: 'fireball', range: 198, rate: 0.78, speed: 58, aoe: 72 },
  tho: { style: 'slam', range: 76, rate: 0.72, speed: 50 },
};
const TIER_BASE: Record<Tier, { hp: number; atk: number; def: number; size: number }> = {
  basic: { hp: 220, atk: 24, def: 18, size: 1 },
  elite: { hp: 280, atk: 30, def: 22, size: 1.06 },
  rare: { hp: 360, atk: 38, def: 28, size: 1.12 },
  ancient: { hp: 540, atk: 50, def: 36, size: 1.28 },
  epic: { hp: 720, atk: 62, def: 44, size: 1.32 },
  legendary: { hp: 1120, atk: 84, def: 56, size: 1.52 },
};
const EL_MOD: Record<Element, [number, number, number]> = {
  kim: [1.05, 0.95, 1.22], moc: [0.92, 1, 0.9], thuy: [0.96, 1, 1], hoa: [0.88, 1.25, 0.85], tho: [1.28, 0.95, 1.18],
};

interface SpecDef {
  id: string; name: string; title: string; el: Element[]; tier: Tier;
  move?: MovementType;
  c: [number, number, number, number, number];
  tip: TailTip; lore: string;
  armor?: number; glow?: boolean; aura?: number; domain?: DivineDomain; sprites?: SpritePaths;
  attack?: AttackStyle; size?: number;
}

function build(d: SpecDef): DragonSpecies {
  const tb = TIER_BASE[d.tier];
  const mods = d.el.map((e) => EL_MOD[e]);
  const avg = (i: number) => mods.reduce((s, m) => s + m[i], 0) / mods.length;
  let atk: AttackCfg = { ...ATK_BY_EL[d.el[0]] };
  if (d.attack === 'ice_slash') atk = { style: 'ice_slash', range: 145, rate: 0.92, speed: 65 };
  const o = TIER_INFO[d.tier].order;
  atk.range = Math.round(atk.range * (1 + 0.04 * o));
  const movementType: MovementType = d.move ?? (d.el[0] === 'kim' || d.el[0] === 'tho' ? 'ground' : 'air');
  return {
    id: d.id, name: d.name, title: d.title, elements: d.el, tier: d.tier, movementType,
    colors: { body: d.c[0], belly: d.c[1], accent: d.c[2], horn: d.c[3], eye: d.c[4], armor: d.armor },
    tailTip: d.tip, armor: !!d.armor, hornGlow: d.glow, aura: d.aura, domain: d.domain, sprites: d.sprites,
    size: d.size ?? tb.size, attack: atk,
    stats: { hp: Math.round(tb.hp * avg(0)), atk: Math.round(tb.atk * avg(1)), def: Math.round(tb.def * avg(2)) },
    lore: d.lore,
  };
}

const DEFS: SpecDef[] = [
  // ---- Bậc 1: Cơ Bản (5 loài — trọn bộ 10 sprite Adult & Baby trong adult/ và baby/)
  {
    id: 'kim_co_ban', name: 'Kim Long', title: 'Rồng Hệ Kim Cơ Bản', el: ['kim'], tier: 'basic', move: 'ground',
    c: [0xaab4c0, 0xe6ebf0, 0x7f8c9a, 0xf3d77a, 0xffd23f], tip: 'crystal',
    sprites: { adult: '/assets/dragons/adult/metal_basic.png', baby: '/assets/dragons/baby/metal_basic_baby.png' },
    lore: 'Vảy kim loại đúc từ quặng cổ.',
  },
  {
    id: 'moc_co_ban', name: 'Mộc Long', title: 'Rồng Hệ Mộc Cơ Bản', el: ['moc'], tier: 'basic', move: 'ground',
    c: [0x62b85c, 0xd9efb0, 0x3f8f4a, 0x8a5a2b, 0xfff07a], tip: 'leaf',
    sprites: { adult: '/assets/dragons/adult/wood_basic.png', baby: '/assets/dragons/baby/wood_basic_baby.png' },
    lore: 'Trên sống lưng luôn mọc lá non.',
  },
  {
    id: 'thuy_co_ban', name: 'Thủy Long', title: 'Rồng Hệ Thủy Cơ Bản', el: ['thuy'], tier: 'basic', move: 'air',
    c: [0x3f9ee0, 0xcdeeff, 0x2878b8, 0xbfe9ff, 0xffffff], tip: 'wave',
    sprites: { adult: '/assets/dragons/adult/water_basic.png', baby: '/assets/dragons/baby/water_basic_baby.png' },
    lore: 'Mỗi hơi thở mang theo sương lạnh.',
  },
  {
    id: 'hoa_co_ban', name: 'Hỏa Long', title: 'Rồng Hệ Hỏa Cơ Bản', el: ['hoa'], tier: 'basic', move: 'ground',
    c: [0xe8542c, 0xffd37a, 0xb9341a, 0x3a2a24, 0xfff1a8], tip: 'flame',
    sprites: { adult: '/assets/dragons/adult/fire_basic.png', baby: '/assets/dragons/baby/fire_basic_baby.png' },
    lore: 'Đuôi là ngọn đuốc không bao giờ tắt.',
  },
  {
    id: 'tho_co_ban', name: 'Thổ Long', title: 'Rồng Hệ Thổ Cơ Bản', el: ['tho'], tier: 'basic', move: 'ground',
    c: [0xc89a46, 0xf0dca0, 0x8c6a2c, 0x5c4426, 0xfff2c0], tip: 'rock',
    sprites: { adult: '/assets/dragons/adult/earth_basic.png', baby: '/assets/dragons/baby/earth_basic_baby.png' },
    lore: 'Mỗi bước chân làm rung chuyển đảo.',
  },

  // ---- Bậc 2: Tinh Anh (5 loài)
  { id: 'kim_tinh_anh', name: 'Ngân Kiếm Long', title: 'Kiếm Sĩ Bạc', el: ['kim'], tier: 'elite', move: 'ground', c: [0xc6d0dc, 0xffffff, 0x8fa0b4, 0xffe08a, 0xff9f1c], tip: 'crystal', armor: 0xdfe8f2, lore: 'Cánh sắc như lưỡi kiếm bạc.' },
  { id: 'moc_tinh_anh', name: 'Tử Đằng Long', title: 'Vũ Công Dây Leo', el: ['moc'], tier: 'elite', move: 'air', c: [0x3fa86a, 0xc8f5c0, 0x7a4fb8, 0xb48cff, 0xfff07a], tip: 'leaf', lore: 'Hoa tím nở dọc sống lưng.' },
  { id: 'thuy_tinh_anh', name: 'Băng Lam Long', title: 'Hộ Pháp Sương Giá', el: ['thuy'], tier: 'elite', move: 'air', c: [0x2f7fd8, 0xe6f6ff, 0x6fd0ff, 0xe6faff, 0xffffff], tip: 'wave', lore: 'Vảy lóng lánh như băng mỏng.' },
  { id: 'hoa_tinh_anh', name: 'Liệt Diễm Long', title: 'Chiến Binh Lửa', el: ['hoa'], tier: 'elite', move: 'air', c: [0xd8341c, 0xffc060, 0xff7a1f, 0x2a1a18, 0xffe08a], tip: 'flame', lore: 'Nhịp tim phát ra hơi nóng rực.' },
  { id: 'tho_tinh_anh', name: 'Nham Thạch Long', title: 'Pháo Đài Sống', el: ['tho'], tier: 'elite', move: 'ground', c: [0xa8793a, 0xe6c987, 0x6c4a24, 0x4a3420, 0xffe8a0], tip: 'rock', armor: 0xcaa266, lore: 'Giáp đá dày như vách núi.' },

  // ---- Bậc 3: Quý Hiếm (5 loài)
  { id: 'kim_quy_hiem', name: 'Kim Cương Long', title: 'Thánh Thú Pha Lê', el: ['kim'], tier: 'rare', move: 'ground', c: [0xdfe6ee, 0xffffff, 0x7ad7ff, 0x7ad7ff, 0x7ad7ff], tip: 'crystal', armor: 0xf4fbff, glow: true, lore: 'Thân thể là một khối kim cương sống.' },
  { id: 'moc_quy_hiem', name: 'Cổ Thụ Long', title: 'Rừng Già Di Động', el: ['moc'], tier: 'rare', move: 'air', c: [0x2f8a4f, 0xb6e89a, 0x1f6a3a, 0xd8a85a, 0xc8ff7a], tip: 'leaf', glow: true, lore: 'Rễ cây cổ thụ mọc quanh bốn chân.' },
  { id: 'thuy_quy_hiem', name: 'Hải Triều Long', title: 'Sứ Giả Biển Cả', el: ['thuy'], tier: 'rare', move: 'air', c: [0x1f6fc8, 0xbfe8ff, 0x1b4fa0, 0x7fe0ff, 0xffffff], tip: 'wave', glow: true, lore: 'Gọi thủy triều theo từng nhịp cánh.' },
  { id: 'hoa_quy_hiem', name: 'Dung Nham Long', title: 'Núi Lửa Biết Bay', el: ['hoa'], tier: 'rare', move: 'air', c: [0x9a2a14, 0xff9a3a, 0xff5a1a, 0xffb84a, 0xffe28a], tip: 'flame', glow: true, lore: 'Máu nó là dung nham nóng chảy.' },
  { id: 'tho_quy_hiem', name: 'Sơn Nhạc Long', title: 'Đỉnh Núi Sống', el: ['tho'], tier: 'rare', move: 'ground', c: [0x9a7a3a, 0xe8cf94, 0x5a4220, 0xffd86a, 0xfff0b0], tip: 'rock', armor: 0xe0bf6a, lore: 'Đứng yên 100 năm vẫn không mỏi.' },

  // ---- Bậc 4: Cổ Đại (5 loài - GDD 3.3)
  { id: 'kim_co_dai', name: 'Thái Cổ Kim Long', title: 'Di Sản Thời Khai Thiên', el: ['kim'], tier: 'ancient', move: 'ground', c: [0x8c8f99, 0xc9c3a8, 0x5e606a, 0xcfa14a, 0xffb84a], tip: 'crystal', armor: 0xbfae7a, lore: 'Ngủ trong lòng núi từ kỷ nguyên đầu.' },
  { id: 'moc_co_dai', name: 'Cổ Thụ Linh Long', title: 'Cổ Thụ Hóa Rồng', el: ['moc'], tier: 'ancient', move: 'air', c: [0x3a5a2a, 0x9cb86a, 0x5a3a1a, 0x7a5a2a, 0xd8ff6a], tip: 'leaf', lore: 'Cành của nó chạm tới tầng mây.' },
  { id: 'thuy_co_dai', name: 'Uyên Hải Băng Long', title: 'Hồn Biển Nguyên Thủy', el: ['thuy'], tier: 'ancient', move: 'air', c: [0x1a4a7a, 0x8cc0d8, 0x0f2f55, 0xa8d8e8, 0x9ff0ff], tip: 'wave', lore: 'Tiếng gầm vang như sóng thần.' },
  { id: 'hoa_co_dai', name: 'Địa Tâm Viêm Long', title: 'Tro Tàn Thiên Cổ', el: ['hoa'], tier: 'ancient', move: 'air', c: [0x6a1a10, 0xc8501c, 0x3a0e08, 0xff6a1f, 0xff9a3a], tip: 'flame', lore: 'Từng đốt cháy cả một chân trời.' },
  { id: 'tho_co_dai', name: 'Nham Thạch Cự Long', title: 'Địa Mạch Sống', el: ['tho'], tier: 'ancient', move: 'ground', c: [0x6a5a3a, 0xb09a6a, 0x3e3220, 0x8a7a5a, 0xffd66a], tip: 'rock', armor: 0x9a8a60, size: 1.38, lore: 'Bóng nó phủ kín cả thung lũng.' },

  // ---- Bậc 5: Sử Thi (3 loài - GDD 3.3)
  { id: 'hac_long_bang_tinh', name: 'Hắc Long Băng Tinh', title: 'Vương Giả Đêm Giá', el: ['thuy', 'kim'], tier: 'epic', move: 'air', c: [0x16161f, 0x2c3348, 0x23304a, 0x5ff2ff, 0x7ff6ff], tip: 'ice', armor: 0xcfd8e3, glow: true, attack: 'ice_slash', lore: 'Song hệ Thủy - Kim, vảy đen giáp bạc, sừng băng cyan phát sáng.' },
  { id: 'bich_tuyen_long', name: 'Phượng Hoàng Lửa Tinh Tú', title: 'Ngọn Lửa Rừng Sao', el: ['hoa', 'moc'], tier: 'epic', move: 'air', c: [0xd84226, 0xffcf7a, 0x45c468, 0xffe48a, 0xffffff], tip: 'flame', glow: true, lore: 'Song hệ Hỏa - Mộc, sải cánh rải bụi sao tái sinh rừng già.' },
  { id: 'dung_viem_long_vuong', name: 'Lôi Đình Trọng Giáp Long', title: 'Chiến Thần Thiết Giáp', el: ['kim', 'tho'], tier: 'epic', move: 'ground', c: [0x5e6678, 0xd8c49a, 0xcfa14a, 0x9eeeff, 0xffe28a], tip: 'rock', armor: 0xd8dde6, glow: true, lore: 'Song hệ Kim - Thổ, thân giáp nặng nề chấn động địa mạch.' },

  // ---- Bậc 6: Ngũ Đại Long Thần Độc Bản 1/1 (GDD 3.3 + sprite thật public/assets/dragons/)
  {
    id: 'hac_de_huyen_thuy_long', name: 'Hắc Đế Huyền Thủy Long', title: 'Thần Không Gian & Hư Không', el: ['thuy'], tier: 'legendary', move: 'air',
    c: [0x0f1a3a, 0x2a4a8a, 0x1a3a7a, 0x5ab8ff, 0x7ad0ff], tip: 'wave', glow: true, aura: 0x3a8aff, armor: 0x6a9ad8,
    sprites: { adult: '/assets/dragons/adult/water_sovereign.png', baby: '/assets/dragons/baby/water_sovereign_baby.png' },
    domain: { name: 'Thần Vực Hư Không', amplifies: 'moc', desc: 'Khuếch đại sát thương, trói rễ & tích nộ cho hệ Mộc.' },
    lore: 'Thần Long phương Đông dáng rắn uốn lượn, sừng pha lê băng lam, cai quản không gian & hư không.',
  },
  {
    id: 'thanh_de_moc_linh_long', name: 'Thanh Đế Mộc Linh Long', title: 'Thần Sinh Mệnh & Thời Gian', el: ['moc'], tier: 'legendary', move: 'air',
    c: [0x4fd07a, 0xd8ffc0, 0x2a8a4a, 0xb8ff8a, 0xeaffa0], tip: 'leaf', glow: true, aura: 0x7aff9a,
    sprites: { adult: '/assets/dragons/adult/wood_sovereign.png', baby: '/assets/dragons/baby/wood_sovereign_baby.png' },
    domain: { name: 'Thần Vực Sinh Mệnh', amplifies: 'hoa', desc: 'Khuếch đại sát thương, thiêu đốt & tích nộ cho hệ Hỏa.' },
    lore: 'Linh hươu cổ thụ (Kirin-Drake), cặp gạc đại thụ nở hoa linh lan hồng treo lồng đèn linh khí.',
  },
  {
    id: 'xich_de_viem_hoang_long', name: 'Xích Đế Viêm Hoàng Long', title: 'Thần Khởi Nguyên & Tái Sinh', el: ['hoa'], tier: 'legendary', move: 'air',
    c: [0xd8281a, 0xffb040, 0xff6a10, 0xffd24a, 0xfff0a0], tip: 'flame', glow: true, aura: 0xff7a2a, armor: 0xffc060,
    sprites: { adult: '/assets/dragons/adult/fire_sovereign.png', baby: '/assets/dragons/baby/fire_sovereign_baby.png' },
    domain: { name: 'Thần Vực Khởi Nguyên', amplifies: 'tho', desc: 'Khuếch đại sát thương, choáng/đẩy lùi & tích nộ cho hệ Thổ.' },
    lore: 'Long Phượng thân đen than phối đỏ chu sa, sải rộng đôi cánh lửa mặt trời tái sinh vạn vật.',
  },
  {
    id: 'hoang_de_con_luan_long', name: 'Hoàng Đế Côn Luân Long', title: 'Thần Thực Tại & Trọng Lực', el: ['tho'], tier: 'legendary', move: 'ground',
    c: [0xd8a82a, 0xfff0b0, 0x9a6a14, 0xfff0a0, 0xffffd0], tip: 'rock', glow: true, aura: 0xffd24a, armor: 0xe8c060,
    sprites: { adult: '/assets/dragons/adult/earth_sovereign.png', baby: '/assets/dragons/baby/earth_sovereign_baby.png' },
    domain: { name: 'Thần Vực Thực Tại', amplifies: 'kim', desc: 'Khuếch đại sát thương, phản đòn & tích nộ cho hệ Kim.' },
    lore: 'Cự Long Địa Mạch thân hình núi đá sa thạch, bụng ngọc lục bảo, lưng mọc cụm tinh thể hổ phách.',
  },
  {
    id: 'bach_de_kim_hoang_long', name: 'Bạch Đế Kim Hoàng Long', title: 'Thần Trật Tự & Phán Xét', el: ['kim'], tier: 'legendary', move: 'ground',
    c: [0xf4f1e6, 0xfff6d8, 0xd8b04a, 0xffe08a, 0xffd24a], tip: 'crystal', glow: true, aura: 0xffe9a0, armor: 0xf2d48a,
    sprites: { adult: '/assets/dragons/adult/metal_sovereign.png', baby: '/assets/dragons/baby/metal_sovereign_baby.png' },
    domain: { name: 'Thần Vực Phán Xét', amplifies: 'thuy', desc: 'Khuếch đại sát thương, đóng băng & tích nộ cho hệ Thủy.' },
    lore: 'Thánh Long phương Tây uy nghi, giáp bạch kim viền vàng ròng đính ngọc xanh lơ, đôi cánh kiếm phiến.',
  },
];

export const SPECIES: Record<string, DragonSpecies> = Object.fromEntries(DEFS.map((d) => [d.id, build(d)]));
export const ALL_SPECIES = DEFS.map((d) => SPECIES[d.id]);

/** 5 Long Thần theo đúng vòng Tương Sinh: Thủy → Mộc → Hỏa → Thổ → Kim */
export const LORD_IDS = [
  'hac_de_huyen_thuy_long',
  'thanh_de_moc_linh_long',
  'xich_de_viem_hoang_long',
  'hoang_de_con_luan_long',
  'bach_de_kim_hoang_long',
];

export const BREED_TIERS: Tier[] = ['basic', 'elite', 'rare'];
export const BREED_TABLE: Record<Element, Record<string, string>> = Object.fromEntries(
  ELEMENTS.map((e) => [e, Object.fromEntries(
    ALL_SPECIES.filter((s) => s.elements.length === 1 && s.elements[0] === e && TIER_INFO[s.tier].breedable).map((s) => [s.tier, s.id]),
  )]),
) as Record<Element, Record<string, string>>;

export const speciesByTier = (t: Tier) => ALL_SPECIES.filter((s) => s.tier === t);

// ------------------------------------------------------------------ Cá thể rồng
export interface DragonInstance {
  uid: string;
  speciesId: string;
  name: string;
  level: number;
  xp: number;
  stage: GrowthStage;
}

let counter = 0;
export function newUid() {
  counter++;
  return `d${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}${counter}`;
}
export function makeDragon(speciesId: string, name?: string, level = 1, stage: GrowthStage = 'adult'): DragonInstance {
  return { uid: newUid(), speciesId, name: name ?? SPECIES[speciesId].name, level, xp: 0, stage };
}
export const tierOf = (d: DragonInstance) => SPECIES[d.speciesId].tier;

export function getStats(d: DragonInstance) {
  const s = SPECIES[d.speciesId].stats;
  const m = 1 + 0.08 * (d.level - 1);
  return { hp: Math.round(s.hp * m), atk: Math.round(s.atk * m), def: Math.round(s.def * m) };
}
export const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
