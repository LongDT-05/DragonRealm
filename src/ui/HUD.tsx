import { useRef, useState } from 'react';
import {
  Sun, CloudLightning, Home, FlaskConical, Compass, Swords, Download, Upload, RotateCcw, Diamond,
  ScrollText, BookOpen, Scroll, Apple, Sparkles, Trophy, Zap, Star,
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
const NAV: { mode: Mode; label: string; icon: typeof Home }[] = [
  { mode: 'island', label: 'Đảo Mây', icon: Home },
  { mode: 'alchemy', label: 'Đài Lai Tạo', icon: FlaskConical },
  { mode: 'sanctum', label: 'Sự Kiện Phong Ấn', icon: ScrollText },
  { mode: 'pve', label: 'Đấu Trường PvE', icon: Compass },
  { mode: 'pvp', label: 'Đấu Trường PvP', icon: Swords },
  { mode: 'chronicle', label: 'Biên Niên Sử Ngũ Long', icon: BookOpen },
];

export function HUD() {
  const { dragons, resources, stones, glyphs, food, genesisCrystals, pvpPoints, weather, cosmicWeather, mode, setMode, cycleWeather, cycleCosmicWeather } = useGame();
  const rank = rankForPoints(pvpPoints);
  const isAstral = ownsAllLords(dragons);
  const fileRef = useRef<HTMLInputElement>(null);
  const [toast, setToast] = useState('');
  const WIcon = isAstral ? COSMIC_ICON[cosmicWeather] : WEATHER_ICON[weather];
  const weatherLabel = isAstral ? COSMIC_WEATHER_INFO[cosmicWeather].name : WEATHER_INFO[weather].name;
  const weatherDesc = isAstral ? COSMIC_WEATHER_INFO[cosmicWeather].desc : WEATHER_INFO[weather].desc;
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(''), 3000); };

  const doExport = () => {
    const blob = new Blob([useGame.getState().exportSave()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `long-gioi-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    say('Đã xuất file save JSON.');
  };
  const doImport = async (f?: File) => {
    if (!f) return;
    const res = useGame.getState().importSave(await f.text());
    say(res.ok ? 'Nhập save thành công!' : `Lỗi: ${res.error}`);
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="absolute top-0 inset-x-0 z-40 p-2 pointer-events-none">
      <div className="notebook flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 pointer-events-auto">
        <div className="font-display font-extrabold text-lg leading-none text-leather whitespace-nowrap">
          🐉 Long Giới <span className="text-[11px] font-bold text-ink-soft">Dragon Realm</span>
        </div>

        <nav className="flex gap-1 flex-wrap">
          {NAV.map((n) => (
            <button key={n.mode} className="btn-ink flex items-center gap-1 text-[13px] !px-2" data-active={mode === n.mode} onClick={() => setMode(n.mode)}>
              <n.icon size={14} /> {n.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 flex-wrap ml-auto">
          {ELEMENTS.map((e) => {
            const Icon = ELEMENT_ICON[e];
            return (
              <div key={e} className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-white/60 border border-leather/40" title={`Tinh Hoa ${ELEMENT_INFO[e].name}`}>
                <Icon size={13} color={ELEMENT_INFO[e].css} strokeWidth={2.6} />
                <span className="text-xs font-extrabold tabular-nums" style={{ color: ELEMENT_INFO[e].css }}>{Math.floor(resources[e])}</span>
              </div>
            );
          })}
          <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-white/60 border border-leather/40" title="Đá Khắc Ấn">
            <Diamond size={13} color="#9b4fd1" strokeWidth={2.6} /><span className="text-xs font-extrabold">{stones}</span>
          </div>
          <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-white/60 border border-leather/40" title="Mảnh Cổ Ngữ">
            <Scroll size={13} color="#b8760a" strokeWidth={2.6} /><span className="text-xs font-extrabold">{glyphs}</span>
          </div>
          <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-white/60 border border-leather/40" title="Thức Ăn Linh Khí">
            <Apple size={13} color="#d9483b" strokeWidth={2.6} /><span className="text-xs font-extrabold">{food}</span>
          </div>
          {genesisCrystals > 0 && (
            <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-indigo-100 border border-indigo-400/50" title="Tinh Thể Sáng Thế">
              <Sparkles size={13} color="#6b4fd1" strokeWidth={2.6} /><span className="text-xs font-extrabold text-indigo-800">{genesisCrystals}</span>
            </div>
          )}
          <div className="hidden xl:flex items-center gap-1 px-2 py-0.5 rounded-full text-white text-[11px] font-bold" style={{ background: rank.color }} title={`PvP Rank: ${rank.name} (${pvpPoints} điểm)`}>
            <Trophy size={11} /> {rank.en}
          </div>
          <button
            className="btn-ink flex items-center gap-1 text-xs !px-2"
            onClick={isAstral ? cycleCosmicWeather : cycleWeather}
            title={weatherDesc}
            style={isAstral ? { background: 'linear-gradient(#382278,#241554)', color: '#fff0b8', borderColor: '#b48cff' } : undefined}
          >
            <WIcon size={14} /> {weatherLabel}
          </button>
          <button className="btn-ink !px-2" title="Xuất Save JSON" onClick={doExport}><Download size={14} /></button>
          <button className="btn-ink !px-2" title="Nhập Save JSON" onClick={() => fileRef.current?.click()}><Upload size={14} /></button>
          <button className="btn-ink !px-2" title="Đặt lại tiến trình" onClick={() => { if (confirm('Xóa toàn bộ tiến trình và bắt đầu lại?')) { useGame.getState().resetSave(); say('Đã đặt lại.'); } }}><RotateCcw size={14} /></button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => doImport(e.target.files?.[0])} />
        </div>
      </div>
      {toast && <div className="notebook mx-auto mt-2 w-fit px-4 py-1 text-sm font-bold pointer-events-none">{toast}</div>}
    </div>
  );
}
