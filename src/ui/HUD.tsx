import { useEffect, useRef, useState } from 'react';
import {
  BookOpen, CloudLightning, Download, Home, Lock, Maximize2, Move, RotateCcw,
  Sparkles, Sun, Upload, Users, ZoomIn, ZoomOut,
} from 'lucide-react';
import {
  ISLAND_META, WEATHER_INFO, lordXpForNext, ownsAllLords, useGame,
  type IslandId, type Mode, type Weather,
} from '../store/gameStore';
import { DAILY_CHESTS, DAILY_QUESTS, MAX_DUNGEON_KEYS, NEWBIE_7DAYS } from '../data/progression';
import { UI_ASSETS } from '../renderer/assetLoader';

export type CameraEventAction = 'in' | 'out' | 'reset';
export function emitCameraAction(action: CameraEventAction) {
  window.dispatchEvent(new CustomEvent<CameraEventAction>('dragonrealm:camera', { detail: action }));
}

const WEATHER_ICON: Record<Weather, typeof Sun> = { sunny: Sun, moon: Sparkles, storm: CloudLightning };
const ISLAND_ORDER: IslandId[] = ['main', 'meadow', 'sanctuary'];

export function HUD() {
  const {
    playerName, lordLevel, lordXp, essence, fruit, gems, dungeonKeys,
    dragons, weather, mode, setMode, cycleWeather,
    activeIslandId, setActiveIsland,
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

  // Phím tắt chuẩn Game Web PC: 1–5 mở tính năng dock, Space vào Xuất Trận, Esc đóng modal về Đảo
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Escape') {
        if (settingsOpen) { setSettingsOpen(false); return; }
        if (mode !== 'island') setMode('island');
        return;
      }
      if (mode === 'pve' || mode === 'pvp') return;
      if (e.key === '1') setMode(mode === 'storage' ? 'island' : 'storage');
      else if (e.key === '2') setMode(mode === 'alchemy' ? 'island' : 'alchemy');
      else if (e.key === '3') setMode(mode === 'sanctum' ? 'island' : 'sanctum');
      else if (e.key === '4') setMode(mode === 'expand' ? 'island' : 'expand');
      else if (e.key === '5') setMode(mode === 'dungeon' ? 'island' : 'dungeon');
      else if (e.code === 'Space' && mode === 'island') {
        e.preventDefault();
        setMode('pve');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, settingsOpen, setMode]);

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
    { icon: UI_ASSETS.resFruit, value: fruit.toLocaleString(), tip: 'Linh Quả — Cho rồng ăn & tiến hóa Baby → Adult', onPlus: () => setMode('dungeon') },
    { icon: UI_ASSETS.resGem, value: gems.toLocaleString(), tip: 'Long Ngọc — Giftcode, Daily, First-Clear Phụ Bản', onPlus: () => setMode('mail') },
    { icon: UI_ASSETS.resKey, value: `${dungeonKeys}/${MAX_DUNGEON_KEYS}`, tip: 'Chìa Khóa Bí Cảnh — Mở thêm lượt Phụ Bản / Càn Quét', onPlus: () => setMode('dungeon') },
  ];

  const dockItems: { icon: string; label: string; hotkey: string; target: Mode; badge?: boolean; tip: string }[] = [
    { icon: UI_ASSETS.btnStorage, label: 'Long Quật', hotkey: '1', target: 'storage', tip: 'Long Quật — Kho Rồng [1]' },
    { icon: UI_ASSETS.btnBreeding, label: 'Lai Tạo', hotkey: '2', target: 'alchemy', tip: 'Đài Lai Tạo Khắc Ấn [2]' },
    { icon: UI_ASSETS.btnSanctuary, label: 'Thánh Điện', hotkey: '3', target: 'sanctum', tip: 'Thánh Điện Phong Ấn & Đền Sự Kiện [3]' },
    { icon: UI_ASSETS.btnExpand, label: 'Mở Rộng', hotkey: '4', target: 'expand', badge: hasExpandBadge, tip: 'Mở Rộng Lãnh Thổ 3 Đảo [4]' },
    { icon: UI_ASSETS.btnDungeon, label: 'Phụ Bản', hotkey: '5', target: 'dungeon', tip: '4 Phụ Bản (24 Tầng) & Boss Đợt [5]' },
  ];

  return (
    <div className="fixed inset-0 z-40 pointer-events-none select-none">
      {/* 1. TOP BAR MẢNH — 1 HÀNG NGANG DUY NHẤT (~54px, thoáng hai bên, không che Đảo Vệ Tinh) */}
      <div className="absolute top-2 inset-x-3 flex items-center justify-between gap-2 pointer-events-none">
        {/* Góc trên-trái: Avatar Long Chủ thu gọn (-15%) + Thẻ Tên Đảo & 3 chấm chuyển đảo + nút Xếp Rồng */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={() => setMode('island')}
            title="Hồ sơ Long Chủ — Bấm về Đảo Mây"
            className="game-btn flex items-center gap-2 h-[50px] pl-1.5 pr-3 rounded-full"
            style={{
              background: 'linear-gradient(180deg, rgba(22,68,58,0.92), rgba(14,42,36,0.95))',
              border: '2px solid #d4a64a',
              boxShadow: '0 4px 12px rgba(8,20,16,0.45), inset 0 1px 0 rgba(255,240,190,0.3)',
            }}
          >
            <div className="relative w-10 h-10 rounded-full overflow-hidden border-2 border-[#e3b95c] shrink-0" style={{ background: 'radial-gradient(circle at 50% 42%, #3a7c68, #102e29)' }}>
              <img src="/assets/dragons/adult/metal_sovereign.png" alt="Avatar" className="w-[115%] h-[115%] object-contain translate-y-0.5" draggable={false} />
              <span className="game-text-shadow absolute -bottom-0.5 right-0 px-1 rounded bg-[#143c33] border border-[#e3b95c] font-display text-[9px] font-extrabold text-amber-200 leading-tight">
                {lordLevel}
              </span>
            </div>
            <div className="text-left min-w-[82px]">
              <div className="game-text-shadow font-display text-xs font-extrabold text-amber-100 leading-tight truncate max-w-[96px]">
                {playerName}
              </div>
              <div className="mt-1 w-20 h-1.5 rounded-full bg-[#0a1d19] border border-[#c89b44]/60 overflow-hidden">
                <div className="h-full rounded-full transition-all duration-300" style={{ width: `${xpPct}%`, background: 'linear-gradient(90deg, #32d670, #a8ff6a)' }} />
              </div>
            </div>
          </button>

          {/* Thẻ Tên Đảo đang đứng + 3 chấm chuyển nhanh giữa 3 đảo + nút Xếp Rồng */}
          {onIsland && (
            <div
              className="hidden sm:flex items-center gap-2 h-[44px] px-3 rounded-full"
              style={{
                background: 'linear-gradient(180deg, rgba(251,240,212,0.95), rgba(235,216,174,0.95))',
                border: '2px solid #c89b44',
                boxShadow: '0 4px 10px rgba(20,16,8,0.28)',
              }}
            >
              <span className="font-display text-xs font-extrabold text-[#3b2410] whitespace-nowrap">
                ✦ {ISLAND_META[activeIslandId].name}
              </span>
              <div className="flex items-center gap-1">
                {ISLAND_ORDER.map((id) => {
                  const unlocked = id === 'main' || unlockedTerritories[id];
                  const active = activeIslandId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      title={unlocked ? `Chuyển sang ${ISLAND_META[id].name}` : `${ISLAND_META[id].name} (Chưa mở khóa — bấm để xem điều kiện)`}
                      onClick={() => (unlocked ? setActiveIsland(id) : setMode('expand'))}
                      className={`w-4 h-4 rounded-full flex items-center justify-center transition-all cursor-pointer border ${
                        active
                          ? 'bg-amber-500 border-amber-800 scale-115 shadow-sm'
                          : unlocked
                            ? 'bg-emerald-700/80 border-amber-700/60 hover:scale-110'
                            : 'bg-stone-400/70 border-stone-600/60'
                      }`}
                    >
                      {!unlocked && <Lock size={8} className="text-stone-800" />}
                    </button>
                  );
                })}
              </div>
              <div className="w-[1px] h-4 bg-[#c89b44]/60" />
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('dragonrealm:assign-dragons'))}
                title="Xếp rồng lên đảo đang đứng"
                className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#1a5245] hover:bg-[#226858] text-amber-100 font-display text-[11px] font-extrabold cursor-pointer transition-transform active:scale-95"
              >
                <Users size={11} /> Xếp Rồng
              </button>
            </div>
          )}
        </div>

        {/* Giữa-trên: Cụm 4 tài nguyên xếp thành thanh mảnh sắc nét */}
        <div className="hidden lg:flex items-center gap-1.5 pointer-events-auto">
          {resItems.map((item, idx) => (
            <div
              key={idx}
              title={item.tip}
              className="relative flex items-center h-[38px] min-w-[116px] pl-9 pr-7"
              style={{
                backgroundImage: `url(${UI_ASSETS.hudResBar})`,
                backgroundSize: '100% 100%',
                backgroundRepeat: 'no-repeat',
              }}
            >
              <img src={item.icon} alt="" draggable={false} className="absolute -left-1 top-1/2 -translate-y-1/2 w-9 h-9 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]" />
              <span className="game-text-shadow font-display text-xs font-extrabold text-amber-50 tabular-nums mx-auto">
                {item.value}
              </span>
              <button
                type="button"
                onClick={item.onPlus}
                title={`Xem nguồn kiếm — ${item.tip}`}
                className="game-btn absolute right-1 top-1/2 -translate-y-1/2 w-5 h-5"
              >
                <img src={UI_ASSETS.iconPlus} alt="+" className="w-full h-full object-contain" draggable={false} />
              </button>
            </div>
          ))}
        </div>

        {/* Góc trên-phải: Gộp nút Thời Tiết (ngọc-vàng cổ phong) + 4 nút tiện ích trên ĐÚNG 1 HÀNG NGANG */}
        <div className="flex items-center gap-1.5 pointer-events-auto">
          {onIsland && (
            <button
              type="button"
              onClick={cycleWeather}
              title={`${WEATHER_INFO[weather].name}: ${WEATHER_INFO[weather].desc}`}
              className="game-btn flex items-center gap-1.5 h-[40px] px-3 rounded-full font-display text-xs font-extrabold text-[#3b2410]"
              style={{
                background: 'linear-gradient(180deg, #fbf0d4, #e7cfa0)',
                border: '2px solid #c89b44',
                boxShadow: '0 4px 10px rgba(20,16,8,0.28)',
              }}
            >
              <WIcon size={14} className="text-amber-700" />
              <span className="hidden sm:inline">{isAstral ? 'Ngân Hà' : WEATHER_INFO[weather].name}</span>
            </button>
          )}

          {[
            { icon: UI_ASSETS.btnDaily, title: 'Nhiệm Vụ & Điểm Danh', target: 'daily' as Mode, badge: hasDailyBadge },
            { icon: UI_ASSETS.btnEvent, title: 'Sự Kiện Tổng 14 Ngày', target: 'event' as Mode, badge: hasEventBadge },
            { icon: UI_ASSETS.btnMail, title: 'Hộp Thư & Giftcode', target: 'mail' as Mode, badge: false },
          ].map((b) => (
            <button
              key={b.target}
              type="button"
              title={b.title}
              onClick={() => toggleMode(b.target)}
              className={`game-btn relative w-11 h-11 rounded-full transition-all ${mode === b.target ? 'ring-2 ring-amber-300 scale-105' : ''}`}
            >
              <img src={b.icon} alt={b.title} className="w-full h-full object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.45)]" draggable={false} />
              {b.badge && <span className="badge-pulse absolute top-0.5 right-0.5 w-3 h-3 rounded-full bg-red-500 border-2 border-amber-100" />}
            </button>
          ))}

          <div ref={settingsRef} className="relative">
            <button
              type="button"
              title="Cài Đặt, Camera & Lưu Trữ"
              onClick={() => setSettingsOpen((o) => !o)}
              className={`game-btn relative w-11 h-11 rounded-full ${settingsOpen ? 'ring-2 ring-amber-300 scale-105' : ''}`}
            >
              <img src={UI_ASSETS.btnSettings} alt="Cài Đặt" className="w-full h-full object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.45)]" draggable={false} />
            </button>
            {settingsOpen && (
              <div className="panel-pop-in notebook absolute right-0 mt-2 w-56 p-2.5 space-y-1.5 z-50">
                <div className="font-display text-xs font-extrabold text-leather px-1">Cài Đặt & Camera</div>
                {onIsland && (
                  <div className="grid grid-cols-3 gap-1 pb-1 border-b border-leather/20">
                    <button className="btn-ink text-xs !py-1 flex items-center justify-center gap-1" onClick={() => emitCameraAction('in')} title="Phóng to"><ZoomIn size={13} /> +</button>
                    <button className="btn-ink text-xs !py-1 flex items-center justify-center gap-1" onClick={() => emitCameraAction('out')} title="Thu nhỏ"><ZoomOut size={13} /> -</button>
                    <button className="btn-ink text-xs !py-1 flex items-center justify-center gap-1" onClick={() => emitCameraAction('reset')} title="Đặt lại"><Maximize2 size={13} /> 1:1</button>
                  </div>
                )}
                <button className="btn-ink w-full flex items-center gap-2 text-xs !py-1.5" onClick={() => { setSettingsOpen(false); window.dispatchEvent(new CustomEvent('dragonrealm:layout-editor')); }}>
                  <Move size={14} /> Căn Chỉnh Hitbox (Phím L)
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
      </div>

      {/* 2. BOTTOM-CENTER WEB DOCK (Thanh chức năng đáy giữa chuẩn Game Web PC — giải phóng 100% hai góc đáy) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 pointer-events-auto">
        <div
          className="flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-2xl"
          style={{
            background: 'linear-gradient(180deg, rgba(19,61,52,0.86), rgba(11,36,31,0.92))',
            border: '2px solid rgba(212,166,74,0.88)',
            boxShadow: '0 8px 24px rgba(6,18,14,0.52), inset 0 1px 0 rgba(255,240,190,0.28)',
            backdropFilter: 'blur(6px)',
          }}
        >
          {!onIsland && (
            <button
              type="button"
              onClick={() => setMode('island')}
              title="Quay về Đảo Mây [Esc]"
              className="game-btn flex flex-col items-center justify-center w-14 h-14 rounded-xl bg-[#1a5447] border border-amber-400/80 text-amber-100"
            >
              <Home size={20} />
              <span className="game-text-shadow font-display text-[10px] font-extrabold mt-0.5">Đảo Mây</span>
            </button>
          )}

          {dockItems.map((it) => {
            const active = mode === it.target;
            return (
              <button
                key={it.target}
                type="button"
                title={it.tip}
                onClick={() => toggleMode(it.target)}
                className={`game-btn relative flex flex-col items-center justify-center px-2 py-1 rounded-xl transition-all ${
                  active ? 'bg-amber-400/20 ring-2 ring-amber-300/90' : 'hover:bg-white/10'
                }`}
              >
                <div className="relative w-11 h-11">
                  <img src={it.icon} alt={it.label} className="w-full h-full object-contain drop-shadow-[0_3px_5px_rgba(0,0,0,0.45)]" draggable={false} />
                  {it.badge && <span className="badge-pulse absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-red-500 border-2 border-amber-100" />}
                  <span className="absolute -bottom-0.5 -right-1 px-1 rounded bg-[#0c2620]/90 border border-amber-400/60 font-mono text-[9px] font-bold text-amber-200 leading-tight">
                    {it.hotkey}
                  </span>
                </div>
                <span className="game-text-shadow font-display text-[11px] font-extrabold text-amber-50 leading-none mt-1 whitespace-nowrap">
                  {it.label}
                </span>
              </button>
            );
          })}

          <div className="w-[1px] h-11 bg-amber-400/45 mx-0.5" />

          {/* Nút Xuất Trận [Space] nổi bật lớn hơn ~15% ở đầu phải dock */}
          <button
            type="button"
            title="Chính Truyện PvE & Đấu Trường PvP [Space]"
            onClick={() => setMode(mode === 'pve' ? 'pvp' : 'pve')}
            className={`game-btn relative flex flex-col items-center justify-center px-2.5 py-1 rounded-xl -my-2 ${
              mode === 'pve' || mode === 'pvp' ? 'ring-2 ring-amber-300' : ''
            }`}
          >
            <div className="relative w-14 h-14">
              <img src={UI_ASSETS.btnBattle} alt="Xuất Trận" className="w-full h-full object-contain drop-shadow-[0_5px_10px_rgba(245,176,40,0.55)]" draggable={false} />
              <span className="absolute -bottom-0.5 right-0 px-1.5 rounded bg-amber-950/90 border border-amber-300/80 font-mono text-[9px] font-bold text-amber-200 leading-tight">
                Space
              </span>
            </div>
            <span className="game-text-shadow font-display text-xs font-extrabold text-amber-200 leading-none mt-1 whitespace-nowrap">
              Xuất Trận
            </span>
          </button>
        </div>
      </div>

      {/* Toast cổ phong */}
      {toast && (
        <div
          className="panel-pop-in absolute top-16 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full font-display text-xs font-extrabold text-amber-100 game-text-shadow pointer-events-none"
          style={{
            background: 'linear-gradient(180deg, #1b5447, #11352d)',
            border: '2px solid #d4a64a',
            boxShadow: '0 6px 16px rgba(10, 22, 18, 0.5)',
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
