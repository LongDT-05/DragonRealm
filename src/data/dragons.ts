// Long Giới — Dragon Realm (Master Production GDD v5.3):
// 3 Phẩm Cấp Huyết Mạch (Nguyên Long, Dị Long, Long Đế), Ngũ Hành Tương Sinh/Tương Khắc, Khắc Ấn (20 biến thể) & Thần Vực.

export type Element = 'kim' | 'moc' | 'thuy' | 'hoa' | 'tho';
export const ELEMENTS: Element[] = ['kim', 'moc', 'thuy', 'hoa', 'tho'];

export interface ElementInfo { id: Element; name: string; zone: string; color: number; css: string; desc: string }
export const ELEMENT_INFO: Record<Element, ElementInfo> = {
  kim: { id: 'kim', name: 'Kim', zone: 'Kỳ Quan Kim Khí', color: 0xc9d3dd, css: '#7e90a6', desc: 'Phá 100% giáp đơn mục tiêu trong 6s' },
  moc: { id: 'moc', name: 'Mộc', zone: 'Kỳ Quan Cổ Mộc', color: 0x5fc25a, css: '#3ca840', desc: 'Hồi 25% máu toàn đội (tái kích hoạt 70%)' },
  thuy: { id: 'thuy', name: 'Thủy', zone: 'Kỳ Quan Huyền Thủy', color: 0x3fa7e8, css: '#2596de', desc: 'Ngắt chiêu tối thượng & đóng băng 2s' },
  hoa: { id: 'hoa', name: 'Hỏa', zone: 'Kỳ Quan Hỏa Diệm', color: 0xf0642d, css: '#e65120', desc: 'Sát thương diện rộng & thiêu đốt 4s' },
  tho: { id: 'tho', name: 'Thổ', zone: 'Kỳ Quan Hoàng Thổ', color: 0xd7a53f, css: '#bf8518', desc: 'Tạo khiên 25% máu cả đội 6s & khiêu khích' },
};

/** Tương Sinh: Thủy → Mộc → Hỏa → Thổ → Kim → Thủy */
export const SINH: Record<Element, Element> = { thuy: 'moc', moc: 'hoa', hoa: 'tho', tho: 'kim', kim: 'thuy' };
/** Tương Khắc (+25% sát thương, bị khắc ×0.8): Kim → Mộc → Thổ → Thủy → Hỏa → Kim */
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
  for (const a of atk) for (const d of def) {
    if (isKhac(a, d)) return { mult: 1 + KHAC_BONUS, advantage: true };
    if (isKhac(d, a)) return { mult: 0.8, advantage: false };
  }
  return { mult: 1, advantage: false };
}

// ------------------------------------------------------------------ 3 Phẩm Cấp Huyết Mạch (GDD v5.3 Mục 3)
export type Tier = 'origin' | 'variant' | 'emperor';
export const TIERS: Tier[] = ['origin', 'variant', 'emperor'];

export interface TierInfo {
  id: Tier;
  name: string;
  en: string;
  color: string;
  order: number;
  statBudget: number;
  breedable: boolean;
  unique: boolean;
  cardFrame: string;
  chargeSeconds: number;
  essenceMult: number;
  source: string;
}

export const TIER_INFO: Record<Tier, TierInfo> = {
  origin: {
    id: 'origin', name: 'Nguyên Long', en: 'Origin', color: '#9c7853', order: 0,
    statBudget: 1.0, breedable: true, unique: false, cardFrame: '/assets/ui/card_origin.png',
    chargeSeconds: 12, essenceMult: 1.0, source: 'Cốt truyện & Đài Lai Tạo Khắc Ấn',
  },
  variant: {
    id: 'variant', name: 'Dị Long', en: 'Variant', color: '#39a3a8', order: 1,
    statBudget: 1.25, breedable: false, unique: false, cardFrame: '/assets/ui/card_variant.png',
    chargeSeconds: 12.5, essenceMult: 1.5, source: 'Đền Sự Kiện (100 Mảnh Sự Kiện)',
  },
  emperor: {
    id: 'emperor', name: 'Long Đế', en: 'Emperor', color: '#e8a800', order: 2,
    statBudget: 1.4, breedable: false, unique: true, cardFrame: '/assets/ui/card_emperor.png',
    chargeSeconds: 13.5, essenceMult: 2.2, source: 'Đền Phong Ấn (Độc bản 1/1)',
  },
};
export const tierOrder = (t: Tier) => TIER_INFO[t].order;

// ------------------------------------------------------------------ Khắc Ấn (GDD v5.3 Mục 3.2 — 20 biến thể Nguyên Long)
export interface ImprintInfo {
  el: Element;
  name: string;
  shortDesc: string;
  desc: string;
}
export const IMPRINT_INFO: Record<Element, ImprintInfo> = {
  kim: { el: 'kim', name: 'Ấn Kim', shortDesc: 'Xuyên 30% giáp', desc: 'Khi làm mắt cuối chuỗi: đòn kết bỏ qua 30% giáp mục tiêu.' },
  moc: { el: 'moc', name: 'Ấn Mộc', shortDesc: 'Hồi 10% HP', desc: 'Khi làm mắt cuối chuỗi: hồi 10% máu cho đồng đội yếu nhất.' },
  thuy: { el: 'thuy', name: 'Ấn Thủy', shortDesc: 'Làm chậm 3s', desc: 'Khi làm mắt cuối chuỗi: làm chậm mục tiêu 3 giây.' },
  hoa: { el: 'hoa', name: 'Ấn Hỏa', shortDesc: 'Thiêu đốt 4s', desc: 'Khi làm mắt cuối chuỗi: thiêu đốt mục tiêu trong 4 giây.' },
  tho: { el: 'tho', name: 'Ấn Thổ', shortDesc: 'Khiên 15% HP', desc: 'Khi làm mắt cuối chuỗi: tạo khiên 15% máu cho tuyến trước.' },
};

// ------------------------------------------------------------------ Định nghĩa Loài Rồng
export type TailTip = 'flame' | 'leaf' | 'crystal' | 'wave' | 'rock' | 'ice';
export type AttackStyle = 'slash' | 'vine' | 'frost' | 'fireball' | 'slam' | 'ice_slash';
export type MovementType = 'ground' | 'air';
export type GrowthStage = 'baby' | 'adult';

export interface AttackCfg { style: AttackStyle; range: number; rate: number; speed: number; aoe?: number }
export interface DivineDomain { name: string; amplifies: Element; desc: string }
export interface PassiveSkill { name: string; desc: string }
export interface SpritePaths { adult: string; baby: string }

export interface DragonSpecies {
  id: string;
  name: string;
  title: string;
  elements: Element[];
  tier: Tier;
  movementType: MovementType;
  colors: { body: number; belly: number; accent: number; horn: number; eye: number; armor?: number };
  tailTip: TailTip;
  armor?: boolean;
  hornGlow?: boolean;
  aura?: number;
  domain?: DivineDomain;
  passive?: PassiveSkill;
  sprites?: SpritePaths;
  size: number;
  attack: AttackCfg;
  chargeSeconds: number;
  stats: { hp: number; atk: number; def: number };
  lore: string;
}

const ORIGIN_BASELINE: Record<Element, { hp: number; atk: number; def: number; rate: number; charge: number; style: AttackStyle; range: number; speed: number; aoe?: number }> = {
  kim: { hp: 900, atk: 48, def: 30, rate: 1 / 1.7, charge: 13, style: 'slash', range: 82, speed: 64 },
  moc: { hp: 1000, atk: 34, def: 25, rate: 1 / 1.6, charge: 11, style: 'vine', range: 175, speed: 60 },
  thuy: { hp: 750, atk: 40, def: 15, rate: 1 / 1.5, charge: 11, style: 'frost', range: 188, speed: 62 },
  hoa: { hp: 800, atk: 46, def: 20, rate: 1 / 1.6, charge: 12, style: 'fireball', range: 192, speed: 58, aoe: 76 },
  tho: { hp: 1250, atk: 32, def: 45, rate: 1 / 1.9, charge: 13, style: 'slam', range: 80, speed: 52 },
};

interface SpecDef {
  id: string; name: string; title: string; el: Element[]; tier: Tier;
  move: MovementType;
  c: [number, number, number, number, number];
  tip: TailTip; lore: string;
  armor?: number; glow?: boolean; aura?: number;
  domain?: DivineDomain; passive?: PassiveSkill;
  sprites?: SpritePaths; size?: number;
}

function build(d: SpecDef): DragonSpecies {
  const base = ORIGIN_BASELINE[d.el[0]];
  const budget = TIER_INFO[d.tier].statBudget;
  return {
    id: d.id, name: d.name, title: d.title, elements: d.el, tier: d.tier, movementType: d.move,
    colors: { body: d.c[0], belly: d.c[1], accent: d.c[2], horn: d.c[3], eye: d.c[4], armor: d.armor },
    tailTip: d.tip, armor: !!d.armor, hornGlow: d.glow, aura: d.aura,
    domain: d.domain, passive: d.passive, sprites: d.sprites,
    size: d.size ?? (d.tier === 'emperor' ? 1.42 : d.tier === 'variant' ? 1.2 : 1.0),
    attack: { style: base.style, range: base.range, rate: base.rate, speed: base.speed, aoe: base.aoe },
    chargeSeconds: base.charge,
    stats: {
      hp: Math.round(base.hp * budget),
      atk: Math.round(base.atk * budget),
      def: Math.round(base.def * budget),
    },
    lore: d.lore,
  };
}

const DEFS: SpecDef[] = [
  // ---- 1. NGUYÊN LONG (5 loài gốc — 100% ngân sách, mang Khắc Ấn -> 20 biến thể)
  {
    id: 'kim_co_ban', name: 'Kim Long', title: 'Nguyên Long Hệ Kim · Phá Giáp', el: ['kim'], tier: 'origin', move: 'ground',
    c: [0xaab4c0, 0xe6ebf0, 0x7f8c9a, 0xf3d77a, 0xffd23f], tip: 'crystal',
    sprites: { adult: '/assets/dragons/adult/metal_basic.png', baby: '/assets/dragons/baby/metal_basic_baby.png' },
    lore: 'Vảy kim loại đúc từ quặng cổ trên Đảo Mây, chuyên phá giáp kẻ địch.',
  },
  {
    id: 'moc_co_ban', name: 'Mộc Long', title: 'Nguyên Long Hệ Mộc · Hồi Phục', el: ['moc'], tier: 'origin', move: 'ground',
    c: [0x62b85c, 0xd9efb0, 0x3f8f4a, 0x8a5a2b, 0xfff07a], tip: 'leaf',
    sprites: { adult: '/assets/dragons/adult/wood_basic.png', baby: '/assets/dragons/baby/wood_basic_baby.png' },
    lore: 'Trên sống lưng luôn mọc lá non tỏa linh khí chữa lành đồng đội.',
  },
  {
    id: 'thuy_co_ban', name: 'Thủy Long', title: 'Nguyên Long Hệ Thủy · Khống Chế', el: ['thuy'], tier: 'origin', move: 'air',
    c: [0x3f9ee0, 0xcdeeff, 0x2878b8, 0xbfe9ff, 0xffffff], tip: 'wave',
    sprites: { adult: '/assets/dragons/adult/water_basic.png', baby: '/assets/dragons/baby/water_basic_baby.png' },
    lore: 'Mỗi hơi thở mang theo sương lạnh, khống chế và ngắt chiêu kẻ thù.',
  },
  {
    id: 'hoa_co_ban', name: 'Hỏa Long', title: 'Nguyên Long Hệ Hỏa · Diện Rộng', el: ['hoa'], tier: 'origin', move: 'ground',
    c: [0xe8542c, 0xffd37a, 0xb9341a, 0x3a2a24, 0xfff1a8], tip: 'flame',
    sprites: { adult: '/assets/dragons/adult/fire_basic.png', baby: '/assets/dragons/baby/fire_basic_baby.png' },
    lore: 'Đuôi là ngọn đuốc không bao giờ tắt, quét sạch bầy quái đông.',
  },
  {
    id: 'tho_co_ban', name: 'Thổ Long', title: 'Nguyên Long Hệ Thổ · Đỡ Đòn', el: ['tho'], tier: 'origin', move: 'ground',
    c: [0xc89a46, 0xf0dca0, 0x8c6a2c, 0x5c4426, 0xfff2c0], tip: 'rock',
    sprites: { adult: '/assets/dragons/adult/earth_basic.png', baby: '/assets/dragons/baby/earth_basic_baby.png' },
    lore: 'Mỗi bước chân làm rung chuyển địa mạch, che chắn toàn đội tuyến trước.',
  },

  // ---- 2. DỊ LONG SỰ KIỆN (125% ngân sách, tối đa 2/đội, đổi 100 Mảnh Sự Kiện — Lịch 8 Lễ Hội VN)
  {
    id: 'xuan_viem_long', name: 'Xuân Viêm Long', title: 'Dị Long Long Khai Xuân', el: ['hoa'], tier: 'variant', move: 'air',
    c: [0xe63626, 0xffe082, 0xff9b21, 0xffd24a, 0xfff4b8], tip: 'flame', glow: true, aura: 0xff6a2a,
    passive: { name: 'Pháo Hoa Khai Xuân', desc: 'Khi kết chuỗi Hỏa, nổ pháo hoa lan thêm +20% sát thương diện rộng.' },
    lore: 'Xuất hiện mỗi dịp Tết Nguyên Đán khi linh khí mùa xuân đánh thức biển mây.',
  },
  {
    id: 'mau_don_linh_long', name: 'Mẫu Đơn Linh Long', title: 'Dị Long Sắc Hoa Long Giới', el: ['moc'], tier: 'variant', move: 'air',
    c: [0x42b870, 0xffe0ec, 0xe85a9c, 0xffb8d4, 0xfff6b0], tip: 'leaf', glow: true, aura: 0xff8ec4,
    passive: { name: 'Hương Hoa Tái Sinh', desc: 'Lượng máu hồi thừa chuyển hóa thành Khiên bảo vệ trong 5s.' },
    lore: 'Đôi cánh kết từ vạn cánh mẫu đơn linh thiêng nở rộ giữa trời xuân.',
  },
  {
    id: 'lac_son_thach_long', name: 'Lạc Sơn Thạch Long', title: 'Dị Long Hào Khí Non Sông', el: ['tho'], tier: 'variant', move: 'ground',
    c: [0xb88632, 0xf2d99a, 0x6b4b1e, 0xffd24a, 0xfff3b8], tip: 'rock', armor: 0xd9b360, glow: true, aura: 0xd9a030,
    passive: { name: 'Giáp Trống Đồng', desc: 'Khi bật Khiên Thổ, phản lại 25% sát thương cận chiến.' },
    lore: 'Thân mang hoa văn trống đồng cổ, vững như đỉnh núi non sông.',
  },
  {
    id: 'bang_hai_long', name: 'Băng Hải Long', title: 'Dị Long Hải Triều Hạ Chí', el: ['thuy'], tier: 'variant', move: 'air',
    c: [0x1c7ed6, 0xd8f5ff, 0x56d4ff, 0xc2f5ff, 0xffffff], tip: 'ice', glow: true, aura: 0x56d4ff,
    passive: { name: 'Hàn Triều Áp Chế', desc: 'Đóng băng thành công giảm thêm 20% tiến độ gồng chiêu của Boss.' },
    lore: 'Mang luồng hàn lưu biển sâu xua tan nắng gắt ngày Hạ Chí.',
  },
  {
    id: 'kim_tinh_than_long', name: 'Kim Tinh Thần Long', title: 'Dị Long Kim Tinh Khải Hoàn', el: ['kim'], tier: 'variant', move: 'ground',
    c: [0xdde4ec, 0xfff8dc, 0xe8b028, 0xffe27a, 0xffd23f], tip: 'crystal', armor: 0xf4e3a8, glow: true, aura: 0xffe066,
    passive: { name: 'Tinh Quang Xuyên Giáp', desc: 'Đòn đánh thường tích tầng Xuyên Giáp tối đa +25% sát thương đơn.' },
    lore: 'Thân ánh bạch kim sao vàng, mũi kiếm sắc bén cắt đôi tầng mây.',
  },
  {
    id: 'nguyet_lan_long', name: 'Nguyệt Lân Long', title: 'Dị Long Đêm Trăng Long Lân', el: ['thuy', 'kim'], tier: 'variant', move: 'air',
    c: [0x2a4fa0, 0xe8f2ff, 0xffe48a, 0xfff0b8, 0xffffff], tip: 'wave', glow: true, aura: 0x8be2ff,
    passive: { name: 'Ánh Trăng Đổi Nhịp', desc: 'Chuỗi 2–3 mắt được cộng thêm +15% sát thương như chuỗi dài.' },
    lore: 'Xuất hiện dưới trăng rằm tháng Tám, dẫn lối các chuỗi trận pháp linh hoạt.',
  },

  // ---- 3. NGŨ ĐẠI LONG ĐẾ ĐỘC BẢN 1/1 (140% ngân sách + Thần Vực +15% tốc nộ hệ nó sinh ra)
  {
    id: 'hoang_de_con_luan_long', name: 'Hoàng Đế Côn Luân Long', title: 'Long Đế Hệ Thổ · Thần Thực Tại', el: ['tho'], tier: 'emperor', move: 'ground',
    c: [0xd8a82a, 0xfff0b0, 0x9a6a14, 0xfff0a0, 0xffffd0], tip: 'rock', glow: true, aura: 0xffd24a, armor: 0xe8c060,
    sprites: { adult: '/assets/dragons/adult/earth_sovereign.png', baby: '/assets/dragons/baby/earth_sovereign_baby.png' },
    domain: { name: 'Thần Vực Thực Tại', amplifies: 'kim', desc: '+15% tốc độ nạp nộ cho hệ Kim (Thổ sinh Kim).' },
    lore: 'Cự Long Địa Mạch thân hình núi đá sa thạch, lưng mọc cụm tinh thể hổ phách.',
  },
  {
    id: 'hac_de_huyen_thuy_long', name: 'Hắc Đế Huyền Thủy Long', title: 'Long Đế Hệ Thủy · Thần Hư Không', el: ['thuy'], tier: 'emperor', move: 'air',
    c: [0x0f1a3a, 0x2a4a8a, 0x1a3a7a, 0x5ab8ff, 0x7ad0ff], tip: 'wave', glow: true, aura: 0x3a8aff, armor: 0x6a9ad8,
    sprites: { adult: '/assets/dragons/adult/water_sovereign.png', baby: '/assets/dragons/baby/water_sovereign_baby.png' },
    domain: { name: 'Thần Vực Hư Không', amplifies: 'moc', desc: '+15% tốc độ nạp nộ cho hệ Mộc (Thủy sinh Mộc).' },
    lore: 'Thần Long phương Đông dáng rắn uốn lượn, sừng pha lê băng lam, cai quản hư không.',
  },
  {
    id: 'thanh_de_moc_linh_long', name: 'Thanh Đế Mộc Linh Long', title: 'Long Đế Hệ Mộc · Thần Sinh Mệnh', el: ['moc'], tier: 'emperor', move: 'air',
    c: [0x4fd07a, 0xd8ffc0, 0x2a8a4a, 0xb8ff8a, 0xeaffa0], tip: 'leaf', glow: true, aura: 0x7aff9a,
    sprites: { adult: '/assets/dragons/adult/wood_sovereign.png', baby: '/assets/dragons/baby/wood_sovereign_baby.png' },
    domain: { name: 'Thần Vực Sinh Mệnh', amplifies: 'hoa', desc: '+15% tốc độ nạp nộ cho hệ Hỏa (Mộc sinh Hỏa).' },
    lore: 'Linh hươu cổ thụ (Kirin-Drake), cặp gạc đại thụ nở hoa linh lan hồng treo lồng đèn linh khí.',
  },
  {
    id: 'xich_de_viem_hoang_long', name: 'Xích Đế Viêm Hoàng Long', title: 'Long Đế Hệ Hỏa · Thần Khởi Nguyên', el: ['hoa'], tier: 'emperor', move: 'air',
    c: [0xd8281a, 0xffb040, 0xff6a10, 0xffd24a, 0xfff0a0], tip: 'flame', glow: true, aura: 0xff7a2a, armor: 0xffc060,
    sprites: { adult: '/assets/dragons/adult/fire_sovereign.png', baby: '/assets/dragons/baby/fire_sovereign_baby.png' },
    domain: { name: 'Thần Vực Khởi Nguyên', amplifies: 'tho', desc: '+15% tốc độ nạp nộ cho hệ Thổ (Hỏa sinh Thổ).' },
    lore: 'Long Phượng thân đen than phối đỏ chu sa, sải rộng đôi cánh lửa mặt trời tái sinh vạn vật.',
  },
  {
    id: 'bach_de_kim_hoang_long', name: 'Bạch Đế Kim Hoàng Long', title: 'Long Đế Hệ Kim · Thần Trật Tự', el: ['kim'], tier: 'emperor', move: 'ground',
    c: [0xf4f1e6, 0xfff6d8, 0xd8b04a, 0xffe08a, 0xffd24a], tip: 'crystal', glow: true, aura: 0xffe9a0, armor: 0xf2d48a,
    sprites: { adult: '/assets/dragons/adult/metal_sovereign.png', baby: '/assets/dragons/baby/metal_sovereign_baby.png' },
    domain: { name: 'Thần Vực Phán Xét', amplifies: 'thuy', desc: '+15% tốc độ nạp nộ cho hệ Thủy (Kim sinh Thủy).' },
    lore: 'Thánh Long phương Tây uy nghi, giáp bạch kim viền vàng ròng đính ngọc xanh lơ.',
  },
];

export const SPECIES: Record<string, DragonSpecies> = Object.fromEntries(DEFS.map((d) => [d.id, build(d)]));
export const ALL_SPECIES = DEFS.map((d) => SPECIES[d.id]);

export const ORIGIN_IDS = ['kim_co_ban', 'moc_co_ban', 'thuy_co_ban', 'hoa_co_ban', 'tho_co_ban'];
export const VARIANT_IDS = ALL_SPECIES.filter((s) => s.tier === 'variant').map((s) => s.id);
/** 5 Long Đế theo thứ tự thức tỉnh trong GDD v5.3 Mục 4.2 */
export const LORD_IDS = [
  'hoang_de_con_luan_long',
  'hac_de_huyen_thuy_long',
  'thanh_de_moc_linh_long',
  'xich_de_viem_hoang_long',
  'bach_de_kim_hoang_long',
];

export const speciesByTier = (t: Tier) => ALL_SPECIES.filter((s) => s.tier === t);

// ------------------------------------------------------------------ Cá thể rồng
export interface DragonInstance {
  uid: string;
  speciesId: string;
  name: string;
  level: number;
  xp: number;
  stage: GrowthStage;
  /** Khắc Ấn (chỉ Nguyên Long mang được — tạo 20 biến thể chiến thuật) */
  imprint?: Element;
  /** Độ no 0..100 */
  satiety: number;
  /** Số Linh Quả đã ăn để tiến hóa Baby -> Adult */
  fedCount: number;
  /** true = đang thả trên Đảo Mây; false = cất trong Long Quật (vẫn đánh trận bình thường) */
  deployed: boolean;
}

let counter = 0;
export function newUid() {
  counter++;
  return `d${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}${counter}`;
}

export function makeDragon(
  speciesId: string,
  name?: string,
  level = 1,
  stage: GrowthStage = 'adult',
  imprint?: Element,
  deployed = true,
): DragonInstance {
  const sp = SPECIES[speciesId];
  const finalName = name ?? (imprint ? `${sp.name} (${IMPRINT_INFO[imprint].name})` : sp.name);
  return {
    uid: newUid(),
    speciesId,
    name: finalName,
    level,
    xp: 0,
    stage,
    imprint: sp.tier === 'origin' ? imprint : undefined,
    satiety: 100,
    fedCount: stage === 'adult' ? 12 : 0,
    deployed,
  };
}

export const tierOf = (d: DragonInstance) => SPECIES[d.speciesId].tier;

/** GDD v5.3 Mục 6.2: +4% Máu và ATK mỗi cấp (tối đa cấp 30) */
export function getStats(d: DragonInstance) {
  const s = SPECIES[d.speciesId].stats;
  const m = 1 + 0.04 * (d.level - 1);
  return { hp: Math.round(s.hp * m), atk: Math.round(s.atk * m), def: s.def };
}

export const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
