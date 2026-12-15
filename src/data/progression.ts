// Dữ liệu tiến trình PvE (5 Vùng Nguyên Tố + Boss Phong Ấn + Cổng Thế Giới Rồng) & PvP Xếp Hạng (6 Bậc Rank + Quy Luật Tuần).
import type { Element } from './dragons';

export interface PveStage {
  id: number;
  name: string;
  element: Element;
  desc: string;
  enemyTierMax: number;
  rewardEssence: number;
  rewardFood: number;
}

export const PVE_STAGES: PveStage[] = [
  { id: 1, name: 'Vùng I — Hồ Sương Mù (Thủy)', element: 'thuy', desc: 'Đàn Thủy Long hoang dã bảo vệ dòng suối cổ.', enemyTierMax: 1, rewardEssence: 28, rewardFood: 15 },
  { id: 2, name: 'Vùng II — Rừng Cổ Sinh (Mộc)', element: 'moc', desc: 'Mộc Long giăng dây leo trói chân kẻ xâm nhập.', enemyTierMax: 2, rewardEssence: 42, rewardFood: 22 },
  { id: 3, name: 'Vùng III — Đồi Nham Thạch (Hỏa)', element: 'hoa', desc: 'Cầu lửa dày đặc từ bầy Hỏa Long Tinh Anh & Quý Hiếm.', enemyTierMax: 2, rewardEssence: 58, rewardFood: 30 },
  { id: 4, name: 'Vùng IV — Cao Nguyên Hoàng Thổ (Thổ)', element: 'tho', desc: 'Địa mạch rung chuyển bởi rồng Cổ Đại tiền tuyến.', enemyTierMax: 3, rewardEssence: 76, rewardFood: 40 },
  { id: 5, name: 'Vùng V — Đỉnh Bão Kim Khí (Kim)', element: 'kim', desc: 'Thử thách đỉnh cao với Hắc Long Băng Tinh & Cổ Đại.', enemyTierMax: 4, rewardEssence: 100, rewardFood: 55 },
];

export interface PvpRank {
  id: string;
  name: string;
  en: string;
  minPoints: number;
  color: string;
}

export const PVP_RANKS: PvpRank[] = [
  { id: 'bronze', name: 'Linh Hồn Khởi Nguyên', en: 'Bronze', minPoints: 0, color: '#b87333' },
  { id: 'silver', name: 'Người Dẫn Mạch', en: 'Silver', minPoints: 120, color: '#8fa0b4' },
  { id: 'gold', name: 'Khắc Ấn Sư', en: 'Gold', minPoints: 260, color: '#d89f18' },
  { id: 'platinum', name: 'Long Kỵ Sĩ', en: 'Platinum', minPoints: 450, color: '#39a8b8' },
  { id: 'diamond', name: 'Thánh Long Sứ', en: 'Diamond', minPoints: 700, color: '#6b6eff' },
  { id: 'grandmaster', name: 'Chí Tôn Long Giới', en: 'Grandmaster', minPoints: 1000, color: '#e84a90' },
];

export function rankForPoints(pts: number): PvpRank {
  let cur = PVP_RANKS[0];
  for (const r of PVP_RANKS) if (pts >= r.minPoints) cur = r;
  return cur;
}

export interface CelestialLaw {
  id: string;
  name: string;
  desc: string;
  chargeBoostElements?: Element[];
  chargeBoostMult?: number;
  maxLegendary?: number;
  atkBonusElement?: Element;
}

export const CELESTIAL_LAWS: CelestialLaw[] = [
  {
    id: 'kim_thuy_surge',
    name: 'Tuần Hàn Kim Cộng Hưởng',
    desc: 'Tăng +30% tốc độ nạp nộ cho hệ Kim & Thủy.',
    chargeBoostElements: ['kim', 'thuy'],
    chargeBoostMult: 1.3,
  },
  {
    id: 'moc_hoa_bloom',
    name: 'Tuần Rừng Lửa Sôi Động',
    desc: 'Tăng +30% tốc độ nạp nộ cho hệ Mộc & Hỏa.',
    chargeBoostElements: ['moc', 'hoa'],
    chargeBoostMult: 1.3,
  },
  {
    id: 'balanced_lords',
    name: 'Tuần Cân Bằng Thiên Đỉnh',
    desc: 'Giới hạn tối đa 2 rồng Bậc 6 (Long Thần) trong đội hình PvP.',
    maxLegendary: 2,
  },
];

export function currentWeeklyLaw(): CelestialLaw {
  const weekIdx = Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000)) % CELESTIAL_LAWS.length;
  return CELESTIAL_LAWS[weekIdx];
}
