// Hệ thống linh kiện UI chuẩn Game 2.5D Cổ Phong — sử dụng trực tiếp bộ asset ngọc bích – vàng từ public/assets/ui/.
import type { ReactNode } from 'react';
import { ELEMENT_INFO, IMPRINT_INFO, TIER_INFO, type DragonInstance, type DragonSpecies } from '../data/dragons';
import { UI_ASSETS } from '../renderer/assetLoader';
import { ElementBadge } from './ElementBadge';

export type ButtonColor = 'jade' | 'gold' | 'blue' | 'red';
const RECT_BG: Record<ButtonColor, string> = {
  jade: UI_ASSETS.btnRectJade,
  gold: UI_ASSETS.btnRectGold,
  blue: UI_ASSETS.btnRectBlue,
  red: UI_ASSETS.btnRectRed,
};
const PILL_BG: Record<ButtonColor, string> = {
  jade: UI_ASSETS.btnPillJade,
  gold: UI_ASSETS.btnPillGold,
  blue: UI_ASSETS.btnPillBlue,
  red: UI_ASSETS.btnPillRed,
};

export function GameButton({
  children,
  color = 'jade',
  shape = 'rect',
  onClick,
  disabled,
  className = '',
  title,
}: {
  children: ReactNode;
  color?: ButtonColor;
  shape?: 'rect' | 'pill';
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  title?: string;
}) {
  const bg = shape === 'pill' ? PILL_BG[color] : RECT_BG[color];
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`game-btn relative inline-flex items-center justify-center font-display font-extrabold text-white tracking-wide select-none px-4 py-2 ${className}`}
      style={{
        backgroundImage: `url(${bg})`,
        backgroundSize: '100% 100%',
        backgroundRepeat: 'no-repeat',
      }}
    >
      <span className="game-text-shadow flex items-center justify-center gap-1.5 leading-none">{children}</span>
    </button>
  );
}

export function MedallionButton({
  icon,
  label,
  size = 'lg',
  featured = false,
  active = false,
  badge = false,
  onClick,
  title,
}: {
  icon: string;
  label: string;
  size?: 'md' | 'lg';
  featured?: boolean;
  active?: boolean;
  badge?: boolean;
  onClick: () => void;
  title?: string;
}) {
  const dim = featured
    ? 'w-[76px] h-[76px] sm:w-[84px] sm:h-[84px]'
    : size === 'lg'
      ? 'w-16 h-16 sm:w-[70px] sm:h-[70px]'
      : 'w-12 h-12 sm:w-14 sm:h-14';
  return (
    <button
      type="button"
      onClick={onClick}
      title={title ?? label}
      className={`game-medallion group relative flex flex-col items-center justify-center cursor-pointer select-none ${active ? 'scale-105' : ''}`}
    >
      <div className={`relative ${dim} flex items-center justify-center`}>
        <img
          src={icon}
          alt={label}
          draggable={false}
          className={`w-full h-full object-contain drop-shadow-[0_5px_8px_rgba(12,18,30,0.5)] transition-all ${active ? 'brightness-115 drop-shadow-[0_0_12px_rgba(255,215,90,0.95)]' : ''}`}
        />
        {badge && (
          <span className="badge-pulse absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-red-500 border-2 border-amber-200 shadow-[0_0_8px_rgba(255,60,60,0.95)]" />
        )}
      </div>
      <span
        className={`game-text-shadow -mt-1.5 px-2.5 py-0.5 rounded-full font-display font-extrabold text-amber-100 whitespace-nowrap leading-none ${featured ? 'text-xs' : 'text-[11px]'}`}
        style={{
          background: featured
            ? 'linear-gradient(180deg, #9c5b12, #633308)'
            : 'linear-gradient(180deg, #1b5246, #11352d)',
          border: `1.5px solid ${featured ? '#ffd86b' : '#d4a64a'}`,
          boxShadow: '0 2px 5px rgba(0,0,0,0.35)',
        }}
      >
        {label}
      </span>
    </button>
  );
}

/** Thanh thông báo cổ phong ngọc bích viền vàng (chữ đậm có text-shadow rõ nét trên mọi nền) */
export function AntiqueBanner({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`game-text-shadow px-4 py-1.5 rounded-full font-display text-xs sm:text-sm font-extrabold text-amber-100 text-center ${className}`}
      style={{
        background: 'linear-gradient(180deg, #1b5447 0%, #11352d 100%)',
        border: '2px solid #d4a64a',
        boxShadow: '0 4px 14px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,240,190,0.3)',
      }}
    >
      {children}
    </div>
  );
}

/** Cửa sổ Popup dùng trực tiếp khung public/assets/ui/panel_modal.png với dải băng tiêu đề & nút đóng ruby */
export function GameModal({
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-5xl',
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: string;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[3px] p-2 sm:p-4 modal-overlay-in"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className={`modal-overshoot-in relative w-full ${maxWidth} h-[min(86vh,700px)] flex flex-col`}
        style={{
          backgroundImage: `url(${UI_ASSETS.panelModal})`,
          backgroundSize: '100% 100%',
          backgroundRepeat: 'no-repeat',
          filter: 'drop-shadow(0 18px 42px rgba(0,0,0,0.62))',
        }}
      >
        {/* Tiêu đề nằm gọn trên dải băng cuộn vàng ở đỉnh panel_modal.png */}
        <div className="absolute top-[11%] left-1/2 -translate-x-1/2 w-[56%] text-center pointer-events-none select-none z-20">
          <h2 className="font-display text-sm sm:text-xl font-extrabold text-[#4a280b] truncate leading-tight drop-shadow-[0_1px_0_rgba(255,248,220,0.85)]">
            {title}
          </h2>
        </div>

        {/* Nút đóng ruby đặt khớp góc trên-phải của panel_modal.png */}
        <button
          type="button"
          onClick={onClose}
          title="Đóng"
          className="game-btn absolute top-[9%] right-[2.5%] z-30 w-10 h-10 sm:w-12 sm:h-12 p-0 cursor-pointer"
        >
          <img src={UI_ASSETS.iconClose} alt="Đóng" className="w-full h-full object-contain drop-shadow" draggable={false} />
        </button>

        {/* Vùng nội dung nằm lọt trong lòng giấy cổ của panel_modal.png */}
        <div className="flex-1 flex flex-col overflow-hidden pt-[19%] sm:pt-[17.5%] pb-[7%] px-[7.5%] sm:px-[7%]">
          {subtitle && (
            <div className="text-[11px] sm:text-xs font-bold text-[#6e4924] text-center mb-2.5 shrink-0">
              {subtitle}
            </div>
          )}
          <div className="flex-1 overflow-y-auto pr-1">{children}</div>
        </div>
      </div>
    </div>
  );
}

/** Thẻ rồng cổ phong dùng trực tiếp 3 khung thật: card_origin, card_variant, card_emperor (KHÔNG dùng hộp đen phẳng) */
export function DragonCard({
  species,
  dragon,
  selected,
  revealStage = 2,
  onClick,
  footer,
}: {
  species: DragonSpecies;
  dragon?: DragonInstance;
  selected?: boolean;
  revealStage?: 0 | 1 | 2;
  onClick?: () => void;
  footer?: ReactNode;
}) {
  const tier = TIER_INFO[species.tier];
  const imgUrl = species.sprites
    ? (dragon?.stage === 'baby' ? species.sprites.baby : species.sprites.adult)
    : undefined;
  const imgFilter = revealStage === 0
    ? 'brightness(0) drop-shadow(0 0 8px rgba(90,210,255,0.85))'
    : revealStage === 1
      ? 'brightness(0.45) contrast(1.25) drop-shadow(0 0 6px rgba(255,210,90,0.65))'
      : 'drop-shadow(0 4px 6px rgba(45,25,5,0.32))';

  return (
    <div
      onClick={onClick}
      className={`relative flex flex-col items-center p-2.5 rounded-xl border-2 transition-transform duration-150 ${onClick ? 'cursor-pointer hover:scale-[1.03] active:scale-[0.97]' : ''} ${selected ? 'border-amber-500 ring-2 ring-amber-400 shadow-[0_0_16px_rgba(255,200,60,0.75)]' : 'border-[#c89b44]/65'}`}
      style={{
        background: 'linear-gradient(180deg, rgba(252,244,222,0.92), rgba(238,218,174,0.88))',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.7), 0 3px 8px rgba(72,42,10,0.16)',
      }}
    >
      <div className="relative w-28 h-36 flex items-center justify-center">
        <div
          className="absolute inset-2 rounded-lg"
          style={{
            background: `radial-gradient(circle at 50% 45%, ${ELEMENT_INFO[species.elements[0]].css}45, #f5e6c2 82%)`,
          }}
        />
        {imgUrl ? (
          <img
            src={imgUrl}
            alt={species.name}
            draggable={false}
            className="relative z-10 w-24 h-24 object-contain"
            style={{ filter: imgFilter }}
          />
        ) : (
          <div
            className="relative z-10 w-16 h-16 rounded-full flex items-center justify-center font-display text-2xl font-extrabold text-white"
            style={{
              background: `radial-gradient(circle, ${ELEMENT_INFO[species.elements[0]].css}, #284b44)`,
              filter: imgFilter,
            }}
          >
            🐉
          </div>
        )}
        <img
          src={tier.cardFrame}
          alt={tier.name}
          draggable={false}
          className="pointer-events-none absolute inset-0 z-20 w-full h-full object-fill"
        />
        {dragon && (
          <span
            className="game-text-shadow absolute top-1.5 left-2 z-30 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold text-amber-100"
            style={{ background: '#1a4f43', border: '1px solid #d4a64a' }}
          >
            Lv.{dragon.level}
          </span>
        )}
        {dragon?.imprint && (
          <span
            className="game-text-shadow absolute bottom-1 left-1/2 -translate-x-1/2 z-30 px-1.5 py-0.5 rounded-full text-[9px] font-extrabold text-white border border-amber-200 whitespace-nowrap"
            style={{ background: ELEMENT_INFO[dragon.imprint].css }}
          >
            {IMPRINT_INFO[dragon.imprint].name}
          </span>
        )}
      </div>

      <div className="mt-1.5 text-center w-full">
        <div className="font-display text-xs font-extrabold text-[#3d230e] truncate">
          {dragon ? dragon.name : species.name}
        </div>
        <div className="flex items-center justify-center gap-1 mt-0.5 flex-wrap">
          {species.elements.map((e) => <ElementBadge key={e} el={e} />)}
          <span className="game-text-shadow text-[10px] font-bold px-1.5 py-0.5 rounded-full text-white" style={{ background: tier.color }}>
            {tier.name}
          </span>
        </div>
      </div>
      {footer && <div className="w-full mt-1.5 text-[#3d230e]">{footer}</div>}
    </div>
  );
}
