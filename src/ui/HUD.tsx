import { useEffect, useRef, useState } from 'react';
import {
  Sun, CloudLightning, Home, FlaskConical, Compass, Swords, Download, Upload, RotateCcw, Diamond,
  ScrollText, BookOpen, Scroll, Apple, Sparkles, Trophy, Zap, Star, Settings, ZoomIn, ZoomOut, Maximize2,
} from 'lucide-react';
import {
  COSMIC_WEATHER_INFO, WEATHER_INFO, ownsAllLords, useGame,
  type CosmicWeather, type Mode, type Weather,
} from '../store/gameStore';
import { ELEMENTS, ELEMENT_INFO } from '../data/dragons';
import { rankForPoints } from '../data/progression';
import { ELEMENT_ICON } from './ElementBadge';

const WEATHER_ICON: Record<Weather, typeof Sun> = { sunny: Sun, moon: Sparkles, storm: CloudLightning };
const COSMIC_ICON: Record<CosmicWeather, typeof Sparkles> = { nebula: Sparkles, meteor: Star, solar_storm: Zap };

const DOCK_ACTIONS: { mode: Mode; label: string; title: string; icon: typeof FlaskConical; accent: string }[] = [
  { mode: 'alchemy', label: 'Lai Tạo', title: 'Đài Lai Tạo', icon: FlaskConical, accent: '#2b9377' },
  { mode: 'sanctum', label: 'Phong Ấn', title: 'Sự Kiện Phong Ấn', icon: ScrollText, accent: '#9b4fd1' },
  { mode: 'pve', label: 'PvE', title: 'Đấu Trường PvE', icon: Compass, accent: '#d96b27' },
  { mode: 'pvp', label: 'PvP', title: 'Đấu Trường PvP', icon: Swords, accent: '#c93838' },
  { mode: 'chronicle', label: 'Sử Ký', title: 'Biên Niên Sử Ngũ Long', icon: BookOpen, accent: '#b8760a' },
];

export type CameraEventAction = 'in' | 'out' | 'reset';
export function emitCameraAction(action: CameraEventAction) {
  window.dispatchEvent(new CustomEvent<CameraEventAction>('dragonrealm:camera', { detail: action }));
}

export function HUD() {
  const {
    dragons, resources, stones, glyphs, food, genesisCrystals, pvpPoints,
    weather, cosmicWeather, mode, setMode, cycleWeather, cycleCosmicWeather,
  } = useGame();
  const rank = rankForPoints(pvpPoints);
  const isAstral = ownsAllLords(dragons);
  const onIsland = mode === 'island' || mode === 'alchemy' || mode === 'sanctum' || mode === 'chronicle';
  const fileRef = useRef<HTMLInputElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState('');

  const WIcon = isAstral ? COSMIC_ICON[cosmicWeather] : WEATHER_ICON[weather];
  const weatherLabel = isAstral ? COSMIC_WEATHER_INFO[cosmicWeather].name : WEATHER_INFO[weather].name;
  const weatherDesc = isAstral ? COSMIC_WEATHER_INFO[cosmicWeather].desc : WEATHER_INFO[weather].desc;
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(''), 3000); };

  useEffect(() => {
    if (!settingsOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [settingsOpen]);

  const doExport = () => {
    const blob = new Blob([useGame.getState().exportSave()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `long-gioi-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    setSettingsOpen(false);
    say('Đã xuất file save JSON.');
  };

  const doImport = async (f?: File) => {
    if (!f) return;
    const res = useGame.getState().importSave(await f.text());
    setSettingsOpen(false);
    say(res.ok ? 'Nhập save thành công!' : `Lỗi: ${res.error}`);
    if (fileRef.current) fileRef.current.value = '';
  };

  const onDockClick = (target: Mode) => {
    if (mode === target && (target === 'alchemy' || target === 'sanctum' || target === 'chronicle')) {
      setMode('island');
      return;
    }
    setMode(target);
  };

  return (
    <div className="absolute inset-0 z-40 pointer-events-none p-3">
      {/* 1. Góc trên bên trái: Player & Resource Pill Bar */}
      <div className="absolute top-3 left-3 pointer-events-auto flex flex-col gap-1.5 max-w-[min(92vw,520px)]">
        <div className="hud-pill flex flex-wrap items-center gap-1.5 px-2.5 py-1.5">
          <button
            className="font-display font-extrabold text-[15px] leading-none text-leather whitespace-nowrap flex items-center gap-1 hover:brightness-110 cursor-pointer pr-1"
            onClick={() => setMode('island')}
            title="Quay về Đảo Mây"
          >
            <span>🐉 Long Giới</span>
          </button>

          <div
            className="flex items-center gap-1 px-2 py-0.5 rounded-full text-white text-[11px] font-extrabold shadow-xs"
            style={{ background: rank.color }}
            title={`Hạng PvP: ${rank.name} (${pvpPoints} điểm)`}
          >
            <Trophy size={11} /> {rank.en}
          </div>

          <div className="h-3.5 w-[1px] bg-leather/30 mx-0.5 hidden sm:block" />

          <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-white/75 border border-leather/35" title="Đá Khắc Ấn">
            <Diamond size={12} color="#9b4fd1" strokeWidth={2.6} />
            <span className="text-xs font-extrabold tabular-nums">{stones}</span>
          </div>
          <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-white/75 border border-leather/35" title="Mảnh Cổ Ngữ">
            <Scroll size={12} color="#b8760a" strokeWidth={2.6} />
            <span className="text-xs font-extrabold tabular-nums">{glyphs}</span>
          </div>
          <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-white/75 border border-leather/35" title="Thức Ăn Linh Khí">
            <Apple size={12} color="#d9483b" strokeWidth={2.6} />
            <span className="text-xs font-extrabold tabular-nums">{food}</span>
          </div>
          {genesisCrystals > 0 && (
            <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-indigo-100/90 border border-indigo-400/60" title="Tinh Thể Sáng Thế">
              <Sparkles size={12} color="#6b4fd1" strokeWidth={2.6} />
              <span className="text-xs font-extrabold tabular-nums text-indigo-800">{genesisCrystals}</span>
            </div>
          )}
        </div>

        {/* Thanh 5 Tinh Hoa Ngũ Hành nhỏ gọn */}
        <div className="hud-pill w-fit flex items-center gap-1 px-2 py-1">
          {ELEMENTS.map((e) => {
            const Icon = ELEMENT_ICON[e];
            return (
              <div
                key={e}
                className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-white/70 border border-leather/30"
                title={`Tinh Hoa ${ELEMENT_INFO[e].name}`}
              >
                <Icon size={12} color={ELEMENT_INFO[e].css} strokeWidth={2.6} />
                <span className="text-[11px] font-extrabold tabular-nums" style={{ color: ELEMENT_INFO[e].css }}>
                  {Math.floor(resources[e])}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Góc trên bên phải: Environment & System Controls */}
      <div className="absolute top-3 right-3 pointer-events-auto flex flex-col items-end gap-1.5">
        <div className="flex items-center gap-1.5">
          <button
            className="hud-pill flex items-center gap-1.5 px-3 py-1.5 text-xs font-display font-extrabold cursor-pointer transition-transform hover:scale-[1.03] active:scale-95"
            onClick={isAstral ? cycleCosmicWeather : cycleWeather}
            title={weatherDesc}
            style={isAstral ? { background: 'linear-gradient(135deg,rgba(56,34,120,0.92),rgba(30,16,74,0.92))', color: '#fff0b8', borderColor: '#b48cff' } : undefined}
          >
            <WIcon size={15} /> <span>{weatherLabel}</span>
          </button>

          {/* Nút Cài Đặt (Popover Xuất / Nhập / Reset Save) */}
          <div ref={settingsRef} className="relative">
            <button
              className="hud-pill p-1.5 flex items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95"
              title="Cài đặt & Quản lý Save"
              onClick={() => setSettingsOpen((o) => !o)}
              aria-expanded={settingsOpen}
            >
              <Settings size={17} className={`text-leather transition-transform duration-200 ${settingsOpen ? 'rotate-90' : ''}`} />
            </button>

            {settingsOpen && (
              <div className="panel-pop-in notebook absolute right-0 mt-2 w-48 p-2 space-y-1.5 z-50">
                <div className="font-display text-xs font-extrabold text-leather px-1">Cài Đặt & Dữ Liệu</div>
                <button className="btn-ink w-full flex items-center gap-2 text-xs !py-1.5" onClick={doExport}>
                  <Download size={14} /> Xuất Save JSON
                </button>
                <button className="btn-ink w-full flex items-center gap-2 text-xs !py-1.5" onClick={() => fileRef.current?.click()}>
                  <Upload size={14} /> Nhập Save JSON
                </button>
                <button
                  className="btn-ink w-full flex items-center gap-2 text-xs !py-1.5 text-red-800"
                  onClick={() => {
                    if (confirm('Xóa toàn bộ tiến trình và bắt đầu lại?')) {
                      useGame.getState().resetSave();
                      setSettingsOpen(false);
                      say('Đã đặt lại tiến trình.');
                    }
                  }}
                >
                  <RotateCcw size={14} /> Đặt lại tiến trình
                </button>
              </div>
            )}
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => doImport(e.target.files?.[0])} />
          </div>
        </div>

        {/* Cụm nút Zoom / Reset Camera gọn gàng ngay bên dưới góc trên phải khi ở Đảo Mây */}
        {onIsland && (
          <div className="hud-pill flex items-center gap-1 p-1">
            <button
              className="btn-ink !p-1.5 !shadow-none !border"
              title="Phóng to (Cuộn chuột lên)"
              onClick={() => emitCameraAction('in')}
            >
              <ZoomIn size={14} />
            </button>
            <button
              className="btn-ink !p-1.5 !shadow-none !border"
              title="Thu nhỏ (Cuộn chuột xuống)"
              onClick={() => emitCameraAction('out')}
            >
              <ZoomOut size={14} />
            </button>
            <button
              className="btn-ink !p-1.5 !shadow-none !border"
              title="Đặt lại góc nhìn Đảo Mây"
              onClick={() => emitCameraAction('reset')}
            >
              <Maximize2 size={14} />
            </button>
          </div>
        )}
      </div>

      {/* 3. Góc dưới bên phải: Floating Action Dock */}
      <div className="absolute bottom-3 right-3 pointer-events-auto flex items-end gap-2">
        {!onIsland && (
          <button
            className="dock-btn w-16 h-16 flex flex-col items-center justify-center gap-0.5 text-leather"
            title="Quay về Đảo Mây"
            onClick={() => setMode('island')}
          >
            <Home size={22} strokeWidth={2.4} />
            <span className="text-[11px] leading-tight">Đảo Mây</span>
          </button>
        )}
        {DOCK_ACTIONS.map((a) => {
          const Icon = a.icon;
          const active = mode === a.mode;
          return (
            <button
              key={a.mode}
              className="dock-btn w-16 h-16 flex flex-col items-center justify-center gap-0.5 text-ink"
              data-active={active}
              title={a.title}
              onClick={() => onDockClick(a.mode)}
            >
              <Icon size={22} strokeWidth={2.4} color={active ? '#4a2608' : a.accent} />
              <span className="text-[11px] leading-tight">{a.label}</span>
            </button>
          );
        })}
      </div>

      {toast && (
        <div className="panel-pop-in notebook mx-auto mt-16 w-fit px-4 py-1.5 text-sm font-bold pointer-events-none">
          {toast}
        </div>
      )}
    </div>
  );
}
