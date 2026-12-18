// Dữ liệu tiến trình Long Giới — Master Production GDD v5.3:
// Chính Truyện (5 Ải & 3 Boss MVP), 4 Phụ Bản Tài Nguyên × 6 Tầng (24 ải), Boss Đợt 3 khung giờ,
// Mở rộng lãnh thổ, Quà Tân Thủ 7 Ngày, Điểm Danh 7 Ngày, Nhiệm Vụ Hằng Ngày & Sự Kiện Tổng 14 Ngày.
import type { Element } from './dragons';

export interface PveStage {
  id: number;
  name: string;
  element: Element;
  desc: string;
  bossName?: string;
  chapterCap: number;
  rewardEssence: number;
  rewardFruit: number;
  rewardRunes: number;
}

export const PVE_STAGES: PveStage[] = [
  { id: 1, name: 'Ải I — Bờ Mây Khởi Nguyên', element: 'thuy', desc: 'Luyện vẽ chuỗi Thủy → Mộc và nhặt Linh Cầu.', chapterCap: 8, rewardEssence: 120, rewardFruit: 6, rewardRunes: 5 },
  { id: 2, name: 'Ải II — Vách Đá Thạch Giáp (Boss)', element: 'tho', bossName: 'Thạch Giáp', desc: 'Boss Thạch Giáp lên giáp mỗi 20s & đánh lan. Dùng chuỗi Kim phá giáp!', chapterCap: 16, rewardEssence: 220, rewardFruit: 10, rewardRunes: 15 },
  { id: 3, name: 'Ải III — Đỉnh Gió Lôi Ưng (Boss)', element: 'hoa', bossName: 'Lôi Ưng', desc: 'Boss Lôi Ưng gọi chim non trước khi gồng tối thượng. Cân bằng Hỏa & Thủy!', chapterCap: 25, rewardEssence: 340, rewardFruit: 14, rewardRunes: 20 },
  { id: 4, name: 'Ải IV — Điện Gương Kính Yêu (Boss)', element: 'kim', bossName: 'Kính Yêu', desc: 'Boss Kính Yêu luân phiên phản chuỗi dài / ngắn. Đổi nhịp liên tục!', chapterCap: 30, rewardEssence: 480, rewardFruit: 18, rewardRunes: 25 },
  { id: 5, name: 'Ải V — Thiên Vẫn Khởi Nguyên', element: 'moc', bossName: 'Hỗn Mang Chi Ảnh', desc: 'Trận chiến tối hậu thử thách đội hình Ngũ Đại Long Đế.', chapterCap: 30, rewardEssence: 650, rewardFruit: 24, rewardRunes: 35 },
];

export function dragonLevelCapForFloor(pveFloor: number): number {
  if (pveFloor >= 5) return 30;
  if (pveFloor >= 4) return 25;
  if (pveFloor >= 3) return 16;
  return 8;
}

// ------------------------------------------------------------------ 4 Phụ Bản Tài Nguyên × 6 Tầng = 24 Ải MVP (GDD v5.3 Mục 5.2)
export type DungeonId = 'linh_tuyen' | 'vuon_qua' | 'hem_nui' | 'mach_ngu_hanh';

export interface DungeonDef {
  id: DungeonId;
  name: string;
  element: Element;
  priorityTip: string;
  ruleDesc: string;
  rewardSummary: string;
  floors: {
    floor: number;
    reqLordLv: number;
    essence: number;
    fruit: number;
    lordXp: number;
    gemsChance?: number;
    firstClearGems: number;
  }[];
}

const FLOOR_LVS = [4, 8, 12, 16, 22, 28];

export const DUNGEONS: DungeonDef[] = [
  {
    id: 'linh_tuyen',
    name: 'Linh Tuyền Diệm Hỏa',
    element: 'hoa',
    priorityTip: 'Ưu tiên chuỗi Hỏa (diện rộng)',
    ruleDesc: 'Dọn Sóng (3 đợt quái đông trong 90s). Quét sạch càng nhanh càng dễ đạt 3★.',
    rewardSummary: 'Tinh Hoa lượng lớn',
    floors: FLOOR_LVS.map((reqLordLv, idx) => ({
      floor: idx + 1, reqLordLv,
      essence: 180 + idx * 110, fruit: 2 + idx, lordXp: 50 + idx * 25, firstClearGems: 15,
    })),
  },
  {
    id: 'vuon_qua',
    name: 'Vườn Quả Bàn Thạch',
    element: 'kim',
    priorityTip: 'Ưu tiên chuỗi Kim (phá 100% giáp)',
    ruleDesc: 'Phá Giáp Cổ Thụ: quái hộ vệ giáp dày, chạy trốn sau 75s nếu không kết liễu kịp.',
    rewardSummary: 'Linh Quả lượng lớn',
    floors: FLOOR_LVS.map((reqLordLv, idx) => ({
      floor: idx + 1, reqLordLv,
      essence: 60 + idx * 35, fruit: 8 + idx * 4, lordXp: 50 + idx * 25, firstClearGems: 15,
    })),
  },
  {
    id: 'hem_nui',
    name: 'Hẻm Núi Bão Tố',
    element: 'tho',
    priorityTip: 'Ưu tiên Thổ + Mộc + Thủy',
    ruleDesc: 'Trụ Vững 60s trước quái tinh anh liên tục gồng đánh lan mạnh.',
    rewardSummary: 'XP Long Chủ + Tinh Hoa + tỷ lệ Long Ngọc',
    floors: FLOOR_LVS.map((reqLordLv, idx) => ({
      floor: idx + 1, reqLordLv,
      essence: 110 + idx * 70, fruit: 4 + idx * 2, lordXp: 110 + idx * 55, gemsChance: 0.45, firstClearGems: 15,
    })),
  },
  {
    id: 'mach_ngu_hanh',
    name: 'Mạch Ngũ Hành',
    element: 'moc',
    priorityTip: 'Xoay vòng hệ theo thứ (+25% chỉ số)',
    ruleDesc: 'Thứ 2–6 mở từng hệ Ngũ Hành; Thứ 7 & CN mở tự do cả 5 hệ.',
    rewardSummary: 'Tinh Hoa + Linh Quả + Điểm Nâng Trụ',
    floors: FLOOR_LVS.map((reqLordLv, idx) => ({
      floor: idx + 1, reqLordLv,
      essence: 130 + idx * 80, fruit: 6 + idx * 3, lordXp: 75 + idx * 35, firstClearGems: 15,
    })),
  },
];

export const DUNGEON_FREE_DAILY = 2;
export const MAX_DUNGEON_KEYS = 20;

// ------------------------------------------------------------------ Boss Đợt Hằng Ngày (3 Khung Giờ — GDD v5.3 Mục 5.3)
export interface WorldBossSlot {
  id: 'noon' | 'afternoon' | 'evening';
  label: string;
  timeRange: string;
  startHour: number;
  endHour: number;
  bossName: string;
  element: Element;
  desc: string;
}

export const WORLD_BOSS_SLOTS: WorldBossSlot[] = [
  { id: 'noon', label: 'Đợt Trưa', timeRange: '11:30 – 13:30', startHour: 11.5, endHour: 13.5, bossName: 'Thạch Giáp Hỗn Mang', element: 'tho', desc: 'Hóa thân Thổ giáp dày — ưu tiên chuỗi Kim phá giáp.' },
  { id: 'afternoon', label: 'Đợt Chiều', timeRange: '17:30 – 19:30', startHour: 17.5, endHour: 19.5, bossName: 'Lôi Ưng Bão Tố', element: 'hoa', desc: 'Hóa thân Bão Tố gọi quái & gồng tối thượng — ưu tiên Thủy & Hỏa.' },
  { id: 'evening', label: 'Đợt Tối', timeRange: '20:30 – 22:30', startHour: 20.5, endHour: 22.5, bossName: 'Kính Yêu Huyễn Ảnh', element: 'kim', desc: 'Hóa thân Kính Yêu đổi gương phản chuỗi dài/ngắn.' },
];

// ------------------------------------------------------------------ Mở Rộng Lãnh Thổ (GDD v5.3 Mục 4.3)
export type TerritoryId = 'sanctuary' | 'meadow';
export interface TerritoryDef {
  id: TerritoryId;
  name: string;
  subtitle: string;
  reqLordLv: number;
  reqPveFloor: number;
  reqBossName: string;
  costEssence: number;
  bonusSlots: number;
  desc: string;
}

export const TERRITORIES: Record<TerritoryId, TerritoryDef> = {
  sanctuary: {
    id: 'sanctuary',
    name: 'Đảo Thánh Điện',
    subtitle: 'Long Đỉnh Trang Nghiêm (Chếch Trên-Phải)',
    reqLordLv: 5,
    reqPveFloor: 3,
    reqBossName: 'Boss Thạch Giáp (Ải II)',
    costEssence: 500,
    bonusSlots: 10,
    desc: 'Xua tan mây phong ấn, mở cầu đá nối sang Đảo Thánh Điện chuyên trưng Ngũ Đại Long Đế & Dị Long (+10 ô thả rồng).',
  },
  meadow: {
    id: 'meadow',
    name: 'Đảo Bốn Mùa',
    subtitle: 'Thảo Nguyên Hoa Nở (Chếch Trên-Trái)',
    reqLordLv: 12,
    reqPveFloor: 4,
    reqBossName: 'Boss Lôi Ưng (Ải III)',
    costEssence: 1500,
    bonusSlots: 10,
    desc: 'Phá vỡ bia cổ ngữ, mở cầu đá nối sang Đảo Bốn Mùa rực rỡ hoa anh đào & linh thạch (+10 ô thả rồng).',
  },
};

// ------------------------------------------------------------------ Điểm danh 7 ngày, Quà Tân Thủ & Nhiệm Vụ Hằng Ngày (GDD v5.3 Mục 5.4)
export interface RewardBundle {
  label: string;
  essence?: number;
  fruit?: number;
  gems?: number;
  keys?: number;
  eventShards?: number;
  runes?: number;
  lordXp?: number;
}

export const WEEKLY_CHECKIN: RewardBundle[] = [
  { label: '150 Tinh Hoa', essence: 150 },
  { label: '8 Linh Quả + 2 Chìa', fruit: 8, keys: 2 },
  { label: '250 Tinh Hoa', essence: 250 },
  { label: '12 Linh Quả', fruit: 12 },
  { label: '40 Long Ngọc + 2 Chìa', gems: 40, keys: 2 },
  { label: '400 Tinh Hoa + 10 Quả', essence: 400, fruit: 10 },
  { label: '5 Mảnh SK + 60 Ngọc', eventShards: 5, gems: 60 },
];

export const NEWBIE_7DAYS: RewardBundle[] = [
  { label: '300 Tinh Hoa + 15 Quả', essence: 300, fruit: 15 },
  { label: '200 Tinh Hoa + 10 Quả', essence: 200, fruit: 10 },
  { label: '150 Long Ngọc', gems: 150 },
  { label: '500 Tinh Hoa + 25 Quả', essence: 500, fruit: 25 },
  { label: '300 Tinh Hoa + 2 Chìa', essence: 300, keys: 2 },
  { label: '15 Mảnh Sự Kiện', eventShards: 15 },
  { label: '300 Long Ngọc + Skin', gems: 300 },
];

export interface DailyQuestDef {
  id: 'harvest' | 'feed' | 'battle' | 'glyph' | 'upgrade';
  title: string;
  target: number;
  points: number;
}
export const DAILY_QUESTS: DailyQuestDef[] = [
  { id: 'harvest', title: 'Thu hoạch Tinh Hoa trên Đảo Mây', target: 1, points: 20 },
  { id: 'feed', title: 'Cho rồng ăn 3 Linh Quả', target: 3, points: 20 },
  { id: 'battle', title: 'Hoàn thành 2 trận bất kỳ', target: 2, points: 20 },
  { id: 'glyph', title: 'Tung thành công 3 chuỗi Glyph Link', target: 3, points: 20 },
  { id: 'upgrade', title: 'Nâng cấp rồng hoặc Lai tạo Khắc Ấn', target: 1, points: 20 },
];

export const DAILY_CHESTS: { points: number; reward: RewardBundle }[] = [
  { points: 40, reward: { label: '150 Tinh Hoa + 5 Quả + 1 Chìa + 100 XP', essence: 150, fruit: 5, keys: 1, lordXp: 100 } },
  { points: 70, reward: { label: '250 Tinh Hoa + 10 Quả + 1 Chìa + 150 XP', essence: 250, fruit: 10, keys: 1, lordXp: 150 } },
  { points: 100, reward: { label: '30 Long Ngọc + 2 Mảnh SK + 200 XP', gems: 30, eventShards: 2, lordXp: 200 } },
];

// ------------------------------------------------------------------ Sự Kiện Tổng 14 Ngày (GDD v5.3 Mục 7)
export const ACTIVE_EVENT = {
  id: 'tuyet_vu_long_gioi',
  name: 'Tuyết Vũ Long Giới (14 Ngày)',
  featuredVariantId: 'bang_hai_long',
  metaLaw: 'Thiên Thời Mùa: Đóng băng & Khiên Thổ tăng +25% hiệu lực trong Boss Sự Kiện và Tháp Khởi Nguyên.',
  coinName: 'Bông Tuyết',
  lore: 'Khi gió đông phủ trắng biển mây, Băng Hải Long thức giấc mang theo luồng hàn triều cổ đại...',
};

// ------------------------------------------------------------------ PvP Rank & Luật Tuần
export interface PvpRank { id: string; name: string; en: string; minPoints: number; color: string }
export const PVP_RANKS: PvpRank[] = [
  { id: 'bronze', name: 'Linh Hồn Khởi Nguyên', en: 'Đồng', minPoints: 0, color: '#b87333' },
  { id: 'silver', name: 'Người Dẫn Mạch', en: 'Bạc', minPoints: 120, color: '#8fa0b4' },
  { id: 'gold', name: 'Khắc Ấn Sư', en: 'Vàng', minPoints: 260, color: '#d89f18' },
  { id: 'platinum', name: 'Long Kỵ Sĩ', en: 'Bạch Kim', minPoints: 450, color: '#39a8b8' },
  { id: 'diamond', name: 'Thánh Long Sứ', en: 'Kim Cương', minPoints: 700, color: '#6b6eff' },
  { id: 'grandmaster', name: 'Chí Tôn Long Giới', en: 'Chí Tôn', minPoints: 1000, color: '#e84a90' },
];
export function rankForPoints(pts: number): PvpRank {
  let cur = PVP_RANKS[0];
  for (const r of PVP_RANKS) if (pts >= r.minPoints) cur = r;
  return cur;
}

export interface CelestialLaw {
  id: string; name: string; desc: string;
  chargeBoostElements?: Element[]; chargeBoostMult?: number;
  maxEmperor?: number;
}
export const CELESTIAL_LAWS: CelestialLaw[] = [
  { id: 'kim_thuy_surge', name: 'Tuần Hàn Kim Cộng Hưởng', desc: '+30% tốc độ nạp nộ cho hệ Kim & Thủy.', chargeBoostElements: ['kim', 'thuy'], chargeBoostMult: 1.3 },
  { id: 'moc_hoa_bloom', name: 'Tuần Rừng Lửa Sôi Động', desc: '+30% tốc độ nạp nộ cho hệ Mộc & Hỏa.', chargeBoostElements: ['moc', 'hoa'], chargeBoostMult: 1.3 },
  { id: 'balanced_emperors', name: 'Tuần Cân Bằng Long Đế', desc: 'Giới hạn tối đa 2 Long Đế trong đội hình Thách Đấu Bóng.', maxEmperor: 2 },
];
export function currentWeeklyLaw(): CelestialLaw {
  const weekIdx = Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000)) % CELESTIAL_LAWS.length;
  return CELESTIAL_LAWS[weekIdx];
}
