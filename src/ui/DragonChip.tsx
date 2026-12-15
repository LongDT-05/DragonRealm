import { ELEMENT_INFO, TIER_INFO, hex, type DragonSpecies, type GrowthStage } from '../data/dragons';
import { ELEMENT_ICON } from './ElementBadge';

export function DragonChip({ sp, small, stage = 'adult' }: { sp: DragonSpecies; small?: boolean; stage?: GrowthStage }) {
  const s = small ? 26 : 46;
  const imgUrl = sp.sprites ? (stage === 'baby' ? sp.sprites.baby : sp.sprites.adult) : null;
  const borderCol = sp.aura ? hex(sp.aura) : TIER_INFO[sp.tier].color;

  if (imgUrl) {
    return (
      <div
        className="rounded-full shrink-0 relative border-2 overflow-hidden bg-gradient-to-b from-amber-50/80 to-indigo-950/20 flex items-center justify-center"
        style={{
          width: s,
          height: s,
          borderColor: borderCol,
          boxShadow: sp.hornGlow ? `0 0 10px ${borderCol}` : undefined,
        }}
      >
        <img src={imgUrl} alt={sp.name} className="w-full h-full object-contain p-0.5" draggable={false} />
      </div>
    );
  }

  // Huy hiệu rồng tinh tế theo hệ cho các loài Bậc 2–5 chưa có file PNG riêng (không dùng hình tròn/tam giác placeholder)
  const mainEl = sp.elements[0];
  const Icon = ELEMENT_ICON[mainEl];
  const elColor = ELEMENT_INFO[mainEl].css;
  return (
    <div
      className="rounded-full shrink-0 relative border-2 flex items-center justify-center overflow-hidden"
      style={{
        width: s,
        height: s,
        background: `radial-gradient(circle at 30% 25%, ${hex(sp.colors.belly)}, ${hex(sp.colors.body)} 72%, ${hex(sp.colors.accent)} 100%)`,
        borderColor: borderCol,
        boxShadow: sp.hornGlow ? `0 0 10px ${elColor}` : 'inset 0 0 6px rgba(0,0,0,0.28)',
      }}
    >
      <Icon size={small ? 13 : 22} color="#ffffff" strokeWidth={2.4} style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.55))' }} />
      {sp.elements.length > 1 && (
        <span
          className="absolute bottom-0.5 right-0.5 rounded-full border border-white"
          style={{ width: small ? 7 : 10, height: small ? 7 : 10, background: ELEMENT_INFO[sp.elements[1]].css }}
        />
      )}
    </div>
  );
}
