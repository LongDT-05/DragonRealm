import { Gem, Leaf, Droplets, Flame, Mountain } from 'lucide-react';
import { ELEMENT_INFO, type Element } from '../data/dragons';

export const ELEMENT_ICON: Record<Element, typeof Gem> = {
  kim: Gem, moc: Leaf, thuy: Droplets, hoa: Flame, tho: Mountain,
};

export function ElementBadge({ el, size = 12 }: { el: Element; size?: number }) {
  const Icon = ELEMENT_ICON[el];
  const info = ELEMENT_INFO[el];
  return (
    <span
      className="inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full text-white"
      style={{ background: info.css, textShadow: '0 1px 1px rgba(0,0,0,.35)' }}
    >
      <Icon size={size} /> {info.name}
    </span>
  );
}
