// Đền Phong Ấn (Thức tỉnh 5 Long Đế bằng Mảnh Cổ Ngữ) & Đền Sự Kiện (Đổi Dị Long bằng 100 Mảnh Sự Kiện — lộ diện 0 -> 35 -> 70 -> 100).
import { LORD_IDS, SPECIES, type DragonSpecies } from '../data/dragons';

export interface EmperorAwakenReq {
  runes: number;
  essence: number;
  reqPveFloor: number;
  milestoneLabel: string;
}

const EMPEROR_REQS: Record<string, EmperorAwakenReq> = {
  hoang_de_con_luan_long: { runes: 20, essence: 300, reqPveFloor: 3, milestoneLabel: 'Hạ Boss Thạch Giáp (Ải II)' },
  hac_de_huyen_thuy_long: { runes: 30, essence: 450, reqPveFloor: 4, milestoneLabel: 'Hạ Boss Lôi Ưng (Ải III)' },
  thanh_de_moc_linh_long: { runes: 35, essence: 550, reqPveFloor: 4, milestoneLabel: 'Vượt Ải III & Đạt Lv Long Chủ 8' },
  xich_de_viem_hoang_long: { runes: 45, essence: 700, reqPveFloor: 5, milestoneLabel: 'Hạ Boss Kính Yêu (Ải IV)' },
  bach_de_kim_hoang_long: { runes: 60, essence: 900, reqPveFloor: 5, milestoneLabel: 'Hạ Boss Kính Yêu & Sẵn sàng Sáng Thế' },
};

export function emperorRequirement(speciesId: string): EmperorAwakenReq | null {
  if (!LORD_IDS.includes(speciesId)) return null;
  return EMPEROR_REQS[speciesId] ?? { runes: 40, essence: 500, reqPveFloor: 3, milestoneLabel: 'Vượt thử thách Chính Truyện' };
}

export const VARIANT_SHARD_COST = 100;

/** GDD v5.3 Mục 7.1 — Silhouette Reveal: 0 (<35 bóng đen), 1 (35..69 lộ mắt & màu), 2 (>=70 lộ toàn thân) */
export function variantRevealStage(shards: number): 0 | 1 | 2 {
  if (shards >= 70) return 2;
  if (shards >= 35) return 1;
  return 0;
}

export function canRedeemVariant(sp: DragonSpecies, eventShards: number): boolean {
  return sp.tier === 'variant' && eventShards >= VARIANT_SHARD_COST;
}
