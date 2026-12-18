import { useEffect, useRef, useState } from 'react';
import { Download, RotateCcw, Upload, Sun, Sparkles, CloudLightning, ZoomIn, ZoomOut, Maximize2, Home, BookOpen, Move } from 'lucide-react';
import {
  WEATHER_INFO, lordXpForNext, ownsAllLords, useGame,
  type Mode, type Weather,
} from '../store/gameStore';
import { DAILY_CHESTS, DAILY_QUESTS, MAX_DUNGEON_KEYS, NEWBIE_7DAYS } from '../data/progression';
import { UI_ASSETS } from '../renderer/assetLoader';
import { MedallionButton } from './GameUI';

export type CameraEventAction = 'in' | 'out' | 'reset';
export function emitCameraAction(action: CameraEventAction) {
  window.dispatchEvent(new CustomEvent<CameraEventAction>('dragonrealm:camera', { detail: action }));
}

const WEATHER_ICON: Record<Weather, typeof Sun> = { sunny: Sun, moon: Sparkles, storm: CloudLightning };

export function HUD() {
  const {
    playerName, lordLevel, lordXp, essence, fruit, gems, dungeonKeys,
    dragons, weather, mode, setMode, cycleWeather,
    weeklyCheckedToday, newbieClaimedDays, dailyProgress, dailyChestsClaimed,
    unlockedTerritories, eventCoins,
  } = useGame();

  const onIsland = mode !== 'pve' && mode !== 'pvp';
  const isAstral = ownsAllLords(dragons);
  const xpNeed = lordXpForNext(lordLevel);
  const xpPct = Math.min(100, Math.round((lordXp / Math.max(1, xpNeed)) * 100));

  const fileRef = useRef<HTMLInputElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState('');
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2800); };

  // Chấm đỏ thông báo khi có quà chưa nhận
  const dailyPts = DAILY_QUESTS.reduce((sum, q) => sum + ((dailyProgress[q.id] ?? 0) >= q.target ? q.points : 0), 0);
  const hasDailyChest = DAILY_CHESTS.some((c) => dailyPts >= c.points && !dailyChestsClaimed.includes(c.points));
  const hasDailyBadge = !weeklyCheckedToday || newbieClaimedDays.length < NEWBIE_7DAYS.length || hasDailyChest;
  const hasEventBadge = eventCoins >= 20;
  const hasExpandBadge = !unlockedTerritories.sanctuary || !unlockedTerritories.meadow;

  useEffect(() => {
    if (!settingsOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) setSettingsOpen(false);
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [settingsOpen]);

  const doExport = () => {
    const blob = new Blob([useGame.getState().exportSave()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `long-gioi-save-v53-${new Date().toISOString().slice(0, 10)}.json`;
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

  const toggleMode = (target: Mode) => setMode(mode === target ? 'island' : target);
  const WIcon = WEATHER_ICON[weather];

  const resItems = [
    { icon: UI_ASSETS.resEssence, value: Math.floor(essence).toLocaleString(), tip: 'Tinh Hoa — Nhận từ Đảo Mây, Phụ Bản Linh Tuyền & Chiến Đấu', onPlus: () => setMode('dungeon') },
    { icon: UI_ASSETS.resFruit, value: fruit.toLocaleString(), tip: 'Linh Quả — Cho rồng ăn & tiến hóa Baby → Adult (Vườn Quả Bàn Thạch)', onPlus: () => setMode('dungeon') },
    { icon: UI_ASSETS.resGem, value: gems.toLocaleString(), tip: 'Long Ngọc — Nhận từ Giftcode, Daily, First-Clear Phụ Bản & Mốc Lv', onPlus: () => setMode('mail') },
    { icon: UI_ASSETS.resKey, value: `${dungeonKeys}/${MAX_DUNGEON_KEYS}`, tip: 'Chìa Khóa Bí Cảnh — Mở thêm lượt Phụ Bản / Càn Quét (tối đa 20)', onPlus: () => setMode('dungeon') },
  ];

  return (
    <div className="fixed inset-0 z-40 pointer-events-none p-2 sm:p-3">
      {/* 1. GÓC TRÊN-TRÁI: Khung Avatar Rồng Vàng, Huy hiệu Lv Long Chủ, Tên & Thanh XP */}
      <div className="absolute top-2.5 left-2.5 pointer-events-auto select-none">
        <button
          type="button"
          onClick={() => setMode('island')}
          title="Hồ sơ Long Chủ — Bấm để về Đảo Mây"
          className="relative w-[228px] sm:w-[258px] h-[106px] sm:h-[118px] cursor-pointer text-left transition-transform hover:scale-[1.02] active:scale-[0.98]"
        >
          {/* Ảnh chân dung rồng vàng sắc nét đặt chuẩn trong vòng tròn avatar */}
          <div
            className="absolute left-[8%] top-[16%] w-[31%] h-[63%] rounded-full overflow-hidden flex items-center justify-center"
            style={{ background: 'radial-gradient(circle at 50% 42%, #3a7c68 0%, #102e29 78%)' }}
          >
            <img
              src="/assets/dragons/adult/metal_sovereign.png"
              alt="Long Chủ Avatar"
              className="w-[115%] h-[115%] object-contain translate-y-1 drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]"
              draggable={false}
            />
          </div>
          {/* Thanh XP tiến độ xanh ngọc */}
          <div className="absolute left-[38%] bottom-[22%] w-[46%] h-[9px] rounded-full bg-[#0e2620] border border-[#c89b44]/60 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${xpPct}%`, background: 'linear-gradient(90deg, #32d670, #a8ff6a)' }}
            />
          </div>
          {/* Khung hud_avatar_frame.png phủ trên */}
          <img src={UI_ASSETS.hudAvatarFrame} alt="Avatar Frame" className="relative z-10 w-full h-full object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]" draggable={false} />
          {/* Tên Long Chủ */}
          <div className="game-text-shadow absolute left-[41%] top-[33%] z-20 font-display text-sm sm:text-base font-extrabold text-amber-100 leading-none truncate max-w-[46%]">
            {playerName}
          </div>
          <div className="game-text-shadow absolute left-[41%] top-[53%] z-20 text-[10px] font-bold text-emerald-200 leading-none">
            XP {lordXp}/{xpNeed}
          </div>
          {/* Huy hiệu Lv Long Chủ trong ô thoi dưới avatar */}
          <div className="game-text-shadow absolute left-[20%] bottom-[10%] z-20 w-7 text-center font-display text-xs font-extrabold text-amber-200 leading-none">
            {lordLevel}
          </div>
        </button>
      </div>

      {/* 2. TRÊN-GIỮA: Thanh Tài Nguyên (Tinh Hoa, Linh Quả, Long Ngọc, Chìa Khóa Bí Cảnh) */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 pointer-events-auto hidden md:flex items-center gap-2">
        {resItems.map((item, idx) => (
          <div
            key={idx}
            title={item.tip}
            className="relative flex items-center h-10 min-w-[128px] pl-10 pr-8"
            style={{
              backgroundImage: `url(${UI_ASSETS.hudResBar})`,
              backgroundSize: '100% 100%',
              backgroundRepeat: 'no-repeat',
            }}
          >
            <img
              src={item.icon}
              alt=""
              draggable={false}
              className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-10 h-10 object-contain drop-shadow-[0_3px_5px_rgba(0,0,0,0.5)]"
            />
            <span className="game-text-shadow font-display text-sm font-extrabold text-amber-50 tabular-nums mx-auto">
              {item.value}
            </span>
            <button
              type="button"
              onClick={item.onPlus}
              title={`Xem nguồn kiếm — ${item.tip}`}
              className="game-btn absolute right-1 top-1/2 -translate-y-1/2 w-6 h-6"
            >
              <img src={UI_ASSETS.iconPlus} alt="+" className="w-full h-full object-contain" draggable={false} />
            </button>
          </div>
        ))}
      </div>

      {/* 3. GÓC TRÊN-PHẢI: Cụm nút tròn (Nhiệm Vụ, Sự Kiện, Thư/Giftcode, Cài Đặt) + Thời Tiết / Camera */}
      <div className="absolute top-2.5 right-2.5 pointer-events-auto flex flex-col items-end gap-2">
        <div className="flex items-start gap-1.5 sm:gap-2">
          <MedallionButton icon={UI_ASSETS.btnDaily} label="Nhiệm Vụ" size="md" active={mode === 'daily'} badge={hasDailyBadge} onClick={() => toggleMode('daily')} />
          <MedallionButton icon={UI_ASSETS.btnEvent} label="Sự Kiện" size="md" active={mode === 'event'} badge={hasEventBadge} onClick={() => toggleMode('event')} />
          <MedallionButton icon={UI_ASSETS.btnMail} label="Thư" size="md" active={mode === 'mail'} onClick={() => toggleMode('mail')} title="Hộp Thư & Nhập Giftcode" />
          <div ref={settingsRef} className="relative">
            <MedallionButton icon={UI_ASSETS.btnSettings} label="Cài Đặt" size="md" active={settingsOpen} onClick={() => setSettingsOpen((o) => !o)} />
            {settingsOpen && (
              <div className="panel-pop-in notebook absolute right-0 mt-2 w-52 p-2.5 space-y-1.5 z-50">
                <div className="font-display text-xs font-extrabold text-leather px-1">Cài Đặt & Lưu Trữ</div>
                <button className="btn-ink w-full flex items-center gap-2 text-xs !py-1.5" onClick={() => { setSettingsOpen(false); window.dispatchEvent(new CustomEvent('dragonrealm:layout-editor')); }}>
                  <Move size={14} /> Căn Chỉnh Bố Cục (Phím L)
                </button>
                <button className="btn-ink w-full flex items-center gap-2 text-xs !py-1.5" onClick={() => { setSettingsOpen(false); setMode('chronicle'); }}>
                  <BookOpen size={14} /> Biên Niên Sử Ngũ Long
                </button>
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

        {/* Thanh thời tiết & điều khiển Camera phong cách ngọc bích – viền vàng cổ phong (không hộp đen mờ) */}
        {onIsland && (
          <div
            className="flex items-center gap-1 rounded-full px-2.5 py-1 text-amber-100"
            style={{
              background: 'linear-gradient(180deg, #1b5447, #11352d)',
              border: '2px solid #d4a64a',
              boxShadow: '0 4px 12px rgba(10, 22, 18, 0.42), inset 0 1px 0 rgba(255, 240, 190, 0.3)',
            }}
          >
            <button
              type="button"
              onClick={cycleWeather}
              title={WEATHER_INFO[weather].desc}
              className="game-text-shadow flex items-center gap-1 px-2 py-0.5 rounded-full hover:bg-amber-300/15 text-[11px] font-display font-extrabold cursor-pointer"
            >
              <WIcon size={13} className="text-amber-300" />
              <span>{isAstral ? 'Ngân Hà' : WEATHER_INFO[weather].name}</span>
            </button>
            <div className="w-[1px] h-3.5 bg-amber-400/45" />
            <button type="button" onClick={() => emitCameraAction('in')} title="Phóng to" className="p-1 hover:bg-amber-300/15 rounded-full cursor-pointer text-amber-200"><ZoomIn size={13} /></button>
            <button type="button" onClick={() => emitCameraAction('out')} title="Thu nhỏ" className="p-1 hover:bg-amber-300/15 rounded-full cursor-pointer text-amber-200"><ZoomOut size={13} /></button>
            <button type="button" onClick={() => emitCameraAction('reset')} title="Đặt lại góc nhìn" className="p-1 hover:bg-amber-300/15 rounded-full cursor-pointer text-amber-200"><Maximize2 size={13} /></button>
          </div>
        )}
      </div>

      {/* 4. GÓC DƯỚI-TRÁI: Nâng lên 12px (bottom-6) để nhãn chữ không sát mép dưới trình duyệt */}
      <div className="absolute bottom-6 left-3 pointer-events-auto flex items-end gap-2.5">
        <MedallionButton icon={UI_ASSETS.btnExpand} label="Mở Rộng" size="lg" active={mode === 'expand'} badge={hasExpandBadge} onClick={() => toggleMode('expand')} title="Mở Rộng Lãnh Thổ (Đảo Thánh Điện & Đảo Bốn Mùa)" />
        <MedallionButton icon={UI_ASSETS.btnStorage} label="Long Quật" size="lg" active={mode === 'storage'} onClick={() => toggleMode('storage')} title="Long Quật — Kho Rồng & Quản Lý Đội Hình Đảo" />
      </div>

      {/* 5. GÓC DƯỚI-PHẢI: Phóng to nút Xuất Trận (btn_battle) 1.18x tạo điểm nhấn thị giác chuẩn game */}
      <div className="absolute bottom-4 right-3 pointer-events-auto flex items-end gap-2 sm:gap-2.5">
        {!onIsland && (
          <button
            type="button"
            onClick={() => setMode('island')}
            className="game-btn flex flex-col items-center justify-center w-16 h-16 rounded-2xl bg-[#16493e] border-2 border-amber-400 text-amber-100 shadow-lg"
          >
            <Home size={24} />
            <span className="game-text-shadow font-display text-[11px] font-extrabold">Đảo Mây</span>
          </button>
        )}
        <MedallionButton icon={UI_ASSETS.btnSanctuary} label="Thánh Điện" size="lg" active={mode === 'sanctum'} onClick={() => toggleMode('sanctum')} title="Thánh Điện Phong Ấn & Đền Sự Kiện" />
        <MedallionButton icon={UI_ASSETS.btnBreeding} label="Lai Tạo" size="lg" active={mode === 'alchemy'} onClick={() => toggleMode('alchemy')} title="Đài Lai Tạo Khắc Ấn (20 Biến Thể)" />
        <MedallionButton icon={UI_ASSETS.btnDungeon} label="Phụ Bản" size="lg" active={mode === 'dungeon'} onClick={() => toggleMode('dungeon')} title="4 Phụ Bản Tài Nguyên (24 Tầng) & Boss Đợt" />
        <MedallionButton icon={UI_ASSETS.btnBattle} label="Xuất Trận" size="lg" featured active={mode === 'pve' || mode === 'pvp'} onClick={() => setMode(mode === 'pve' ? 'pvp' : 'pve')} title="Chính Truyện PvE & Thách Đấu Bóng PvP" />
      </div>

      {toast && (
        <div className="panel-pop-in mx-auto mt-16 w-fit pointer-events-none">
          <div
            className="game-text-shadow px-4 py-1.5 rounded-full font-display text-sm font-extrabold text-amber-100"
            style={{
              background: 'linear-gradient(180deg, #1b5447 0%, #11352d 100%)',
              border: '2px solid #d4a64a',
              boxShadow: '0 4px 14px rgba(0,0,0,0.45)',
            }}
          >
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}
