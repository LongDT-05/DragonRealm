// Đền Phong Ấn Sự Kiện — yêu cầu triệu hồi rồng Cổ Đại / Sử Thi / Huyền Thoại.
import { ELEMENTS, LORD_IDS, SPECIES, TIER_INFO, type Element } from '../data/dragons';

export interface SummonReq {
  glyphs: number;
  essence: Partial<Record<Element, number>>;
  /** số tầng Bão Tố phải vượt qua (thử thách) */
  trialFloors: number;
}

export function summonRequirement(speciesId: string): SummonReq | null {
  const sp = SPECIES[speciesId];
  if (!sp || TIER_INFO[sp.tier].breedable) return null;
  const essence: Partial<Record<Element, number>> = {};
  let glyphs = 12, per = 60, trial = 0;
  if (sp.tier === 'epic') { glyphs = 25; per = 80; trial = 3; }
  if (sp.tier === 'legendary') { glyphs = 40; per = 150; trial = 2 + LORD_IDS.indexOf(speciesId); }
  for (const e of sp.elements) essence[e] = per;
  return { glyphs, essence, trialFloors: trial };
}

export const ESSENCE_KEYS = ELEMENTS;
