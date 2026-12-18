import { TIER_INFO, type Tier } from '../data/dragons';

export function TierBadge({ tier, small }: { tier: Tier; small?: boolean }) {
  const t = TIER_INFO[tier];
  return (
    <span
      className={`font-bold rounded-full text-white whitespace-nowrap ${small ? 'text-[10px] px-1.5' : 'text-xs px-2'} py-0.5`}
      style={{
        background: tier === 'emperor' ? 'linear-gradient(120deg,#e8a800,#ff7a1a)' : t.color,
        textShadow: '0 1px 2px rgba(0,0,0,.5)',
      }}
    >
      {t.name}
    </span>
  );
}

export function tierFrame(tier: Tier) {
  return {
    className: `tier-frame tier-${tier}`,
    style: { ['--tc' as string]: TIER_INFO[tier].color } as React.CSSProperties,
  };
}
