// Đài Lai Tạo Khắc Ấn (GDD v5.3 Mục 3.2 — Không Gacha, kết quả chắc chắn 100%):
// Chọn 2 Nguyên Long Adult khác hệ: 1 Mẫu (quyết định loài & hệ con non) + 1 Ấn (truyền Khắc Ấn).
// Bố mẹ không bị mất; tạo ra 5 × 4 = 20 biến thể chiến thuật!
import {
  ELEMENT_INFO, IMPRINT_INFO, SPECIES, TIER_INFO, makeDragon,
  type DragonInstance, type Element,
} from '../data/dragons';

export const BREED_ESSENCE_COST = 80;

export const canBreed = (d: DragonInstance) =>
  TIER_INFO[SPECIES[d.speciesId].tier].breedable && d.stage === 'adult';

export interface ImprintBreedPreview {
  valid: boolean;
  reason?: string;
  resultSpeciesId?: string;
  resultImprint?: Element;
  summary: string;
}

export function previewImprintBreed(template: DragonInstance, imprintParent: DragonInstance): ImprintBreedPreview {
  if (!canBreed(template) || !canBreed(imprintParent)) {
    return { valid: false, reason: 'Chỉ có thể lai 2 Nguyên Long trưởng thành (Adult).', summary: '' };
  }
  const elA = SPECIES[template.speciesId].elements[0];
  const elB = SPECIES[imprintParent.speciesId].elements[0];
  if (elA === elB) {
    return { valid: false, reason: 'Cần chọn 2 Nguyên Long khác hệ để khắc ấn.', summary: '' };
  }
  const spA = SPECIES[template.speciesId];
  const imp = IMPRINT_INFO[elB];
  return {
    valid: true,
    resultSpeciesId: template.speciesId,
    resultImprint: elB,
    summary: `100% nhận ${spA.name} Baby mang ${imp.name} (${ELEMENT_INFO[elB].name}): ${imp.shortDesc}.`,
  };
}

export function createImprintDragon(template: DragonInstance, imprintParent: DragonInstance): DragonInstance {
  const elB = SPECIES[imprintParent.speciesId].elements[0];
  const spA = SPECIES[template.speciesId];
  return makeDragon(spA.id, `${spA.name} · ${IMPRINT_INFO[elB].name}`, 1, 'baby', elB, true);
}
