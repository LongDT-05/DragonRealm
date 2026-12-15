// Quy luật lai tạo Khắc Ấn: chỉ tạo rồng bậc Cơ Bản → Quý Hiếm.
import {
  BREED_TABLE, BREED_TIERS, ELEMENTS, KHAC, SINH, SPECIES, TIER_INFO, isKhac, isSinh, makeDragon,
  type DragonInstance, type Element, type Tier,
} from '../data/dragons';
import type { Weather } from '../store/gameStore';

export type Relation = 'sinh' | 'khac' | 'same' | 'neutral';
export interface BreedOutcome { speciesId: string; chance: number }
export interface BreedPreview {
  relation: Relation;
  relationText: string;
  elementChances: { el: Element; chance: number }[];
  tierChances: { tier: Tier; chance: number }[];
  outcomes: BreedOutcome[];
  notes: string[];
}

const NAME: Record<Element, string> = { kim: 'Kim', moc: 'Mộc', thuy: 'Thủy', hoa: 'Hỏa', tho: 'Thổ' };

const EL_WEATHER: Record<Weather, Record<Element, number>> = {
  sunny: { kim: 0.9, moc: 1.4, thuy: 0.9, hoa: 1.4, tho: 1.1 },
  moon: { kim: 1.4, moc: 0.9, thuy: 1.4, hoa: 0.8, tho: 0.9 },
  storm: { kim: 1.2, moc: 0.9, thuy: 1.3, hoa: 0.6, tho: 1.0 },
};
const TIER_BASE = [62, 28, 10];
const TIER_WEATHER: Record<Weather, number[]> = { sunny: [-4, 4, 0], moon: [-6, 2, 4], storm: [-10, -2, 12] };
const TIER_REL: Record<Relation, number[]> = { sinh: [-8, 4, 4], khac: [8, -4, -4], same: [-2, 2, 0], neutral: [0, 0, 0] };

export const canBreed = (d: DragonInstance) => TIER_INFO[SPECIES[d.speciesId].tier].breedable;

export function relationOf(a: DragonInstance, b: DragonInstance) {
  const ea = SPECIES[a.speciesId].elements[0], eb = SPECIES[b.speciesId].elements[0];
  if (isSinh(ea, eb)) return { relation: 'sinh' as Relation, text: `${NAME[ea]} sinh ${NAME[eb]} (Tương Sinh)`, bonus: SINH[eb] };
  if (isSinh(eb, ea)) return { relation: 'sinh' as Relation, text: `${NAME[eb]} sinh ${NAME[ea]} (Tương Sinh)`, bonus: SINH[ea] };
  if (isKhac(ea, eb)) return { relation: 'khac' as Relation, text: `${NAME[ea]} khắc ${NAME[eb]} (Tương Khắc)`, bonus: KHAC[eb] };
  if (isKhac(eb, ea)) return { relation: 'khac' as Relation, text: `${NAME[eb]} khắc ${NAME[ea]} (Tương Khắc)`, bonus: KHAC[ea] };
  return { relation: 'same' as Relation, text: 'Đồng hệ (Bình Hòa)', bonus: SINH[ea] };
}

export function previewBreed(a: DragonInstance, b: DragonInstance, weather: Weather): BreedPreview {
  const rel = relationOf(a, b);
  const ea = SPECIES[a.speciesId].elements[0], eb = SPECIES[b.speciesId].elements[0];
  const notes: string[] = [];
  const ew: Record<Element, number> = { kim: 0, moc: 0, thuy: 0, hoa: 0, tho: 0 };
  ew[ea] += 40; ew[eb] += 40; ew[rel.bonus] += 20;
  for (const e of ELEMENTS) ew[e] *= EL_WEATHER[weather][e];
  const et = ELEMENTS.reduce((s, e) => s + ew[e], 0);
  const elementChances = ELEMENTS.map((el) => ({ el, chance: ew[el] / et })).filter((x) => x.chance > 0).sort((x, y) => y.chance - x.chance);
  notes.push(`Hệ "${NAME[rel.bonus]}" xuất hiện nhờ ${rel.relation === 'khac' ? 'phản khắc' : 'sinh hóa'}.`);

  const avg = (TIER_INFO[SPECIES[a.speciesId].tier].order + TIER_INFO[SPECIES[b.speciesId].tier].order) / 2;
  const tw = TIER_BASE.map((v, i) => Math.max(1, v + TIER_REL[rel.relation][i] + TIER_WEATHER[weather][i] + [-10, 6, 4][i] * avg));
  const tt = tw.reduce((s, v) => s + v, 0);
  const tierChances = BREED_TIERS.map((tier, i) => ({ tier, chance: tw[i] / tt }));
  if (avg > 0) notes.push('Bố mẹ bậc cao làm tăng tỷ lệ ra bậc Tinh Anh / Quý Hiếm.');

  const outcomes: BreedOutcome[] = [];
  for (const e of elementChances) for (const t of tierChances) {
    outcomes.push({ speciesId: BREED_TABLE[e.el][t.tier], chance: e.chance * t.chance });
  }
  outcomes.sort((x, y) => y.chance - x.chance);
  return { relation: rel.relation, relationText: rel.text, elementChances, tierChances, outcomes, notes };
}

export function rollBreed(a: DragonInstance, b: DragonInstance, weather: Weather): DragonInstance {
  const p = previewBreed(a, b, weather);
  let r = Math.random();
  for (const o of p.outcomes) { r -= o.chance; if (r <= 0) return makeDragon(o.speciesId, `${SPECIES[o.speciesId].name} con`, 1, 'baby'); }
  const o = p.outcomes[0];
  return makeDragon(o.speciesId, `${SPECIES[o.speciesId].name} con`, 1, 'baby');
}
