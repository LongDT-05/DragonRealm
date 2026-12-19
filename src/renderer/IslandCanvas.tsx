import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpCircle, Camera, Copy, Heart, RotateCcw, Sparkles } from 'lucide-react';
import { IslandEngine, type LinkInfo, type SelectedLayoutItem } from '../core/IslandEngine';
import {
  FEED_FRUIT_COST, ISLAND_META, maxIslandSlots, ownsAllLords, useGame,
  type IslandId,
} from '../store/gameStore';
import { ELEMENT_INFO, IMPRINT_INFO, SPECIES, TIER_INFO, getStats, type DragonInstance } from '../data/dragons';
import { dragonLevelCapForFloor } from '../data/progression';
import { ElementBadge } from '../ui/ElementBadge';
import { DragonChip } from '../ui/DragonChip';
import { TierBadge } from '../ui/Tier';
import { AntiqueBanner, GameButton, GameModal } from '../ui/GameUI';
import type { CameraEventAction } from '../ui/HUD';

const STATE_TEXT: Record<string, string> = {
  idle: 'Thư giãn', walk: 'Đi dạo', run: 'Chạy nhảy', fly: 'Bay lượn', eat: 'Ăn Linh Quả', sleep: 'Ngủ',
};

export function pickVisible(list: DragonInstance[], maxSlots: number) {
  return [...list]
    .filter((d) => d.deployed !== false)
    .sort((a, b) => TIER_INFO[SPECIES[b.speciesId].tier].order - TIER_INFO[SPECIES[a.speciesId].tier].order)
    .slice(0, maxSlots);
}

export function IslandCanvas() {
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<IslandEngine | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [following, setFollowing] = useState(false);
  const [links, setLinks] = useState<LinkInfo[]>([]);
  const [stateText, setStateText] = useState('');
  const [initError, setInitError] = useState<string | null>(null);
  const [layoutEdit, setLayoutEdit] = useState(false);
  const [maskDebug, setMaskDebug] = useState(false);
  const [selectedLayout, setSelectedLayout] = useState<SelectedLayoutItem | null>(null);
  const [copyMsg, setCopyMsg] = useState('');
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignMsg, setAssignMsg] = useState('');

  const dragons = useGame((s) => s.dragons);
  const fruit = useGame((s) => s.fruit);
  const essence = useGame((s) => s.essence);
  const pveFloor = useGame((s) => s.pveFloor);
  const weather = useGame((s) => s.weather);
  const cosmicWeather = useGame((s) => s.cosmicWeather);
  const unlockedTerritories = useGame((s) => s.unlockedTerritories);
  const activeIslandId = useGame((s) => s.activeIslandId);
  const dragonIslandMap = useGame((s) => s.dragonIslandMap);
  const setMode = useGame((s) => s.setMode);
  const setActiveIsland = useGame((s) => s.setActiveIsland);
  const assignDragonToIsland = useGame((s) => s.assignDragonToIsland);
  const toggleDragonStage = useGame((s) => s.toggleDragonStage);
  const feedDragon = useGame((s) => s.feedDragon);
  const levelUpDragon = useGame((s) => s.levelUpDragon);

  const slotCap = maxIslandSlots(unlockedTerritories);
  const visible = useMemo(() => pickVisible(dragons, slotCap), [dragons, slotCap]);
  const genesis = ownsAllLords(dragons);

  useEffect(() => {
    const host = hostRef.current!;
    const st0 = useGame.getState();
    const engine = new IslandEngine({
      onEssence: (n) => useGame.getState().addEssence(n),
      onSelect: (uid) => { setSelected(uid); setFollowing(Boolean(uid)); },
      onLinks: setLinks,
      onPortal: () => { sessionStorage.setItem('portal', '1'); useGame.getState().setMode('pve'); },
      onBreedingAltar: () => useGame.getState().setMode('alchemy'),
      onTerritoryLock: () => useGame.getState().setMode('expand'),
      onFocusIsland: (id) => useGame.getState().setActiveIsland(id),
      onLayoutSelect: setSelectedLayout,
    });
    engineRef.current = engine;
    engine.setWeather(st0.weather, true);
    engine.setCosmicWeather(st0.cosmicWeather);
    engine.setGenesis(ownsAllLords(st0.dragons));
    engine.setTerritories(st0.unlockedTerritories);
    engine.setDragonIslandMap(st0.dragonIslandMap);
    engine.setActiveIsland(st0.activeIslandId);
    engine.syncDragons(pickVisible(st0.dragons, maxIslandSlots(st0.unlockedTerritories)));
    engine.init(host).catch((err) => {
      setInitError(err instanceof Error ? err.message : String(err));
    });
    return () => { engine.destroy(); engineRef.current = null; };
  }, []);

  useEffect(() => { engineRef.current?.syncDragons(visible); }, [visible]);
  useEffect(() => { engineRef.current?.setGenesis(genesis); }, [genesis]);
  useEffect(() => { engineRef.current?.setWeather(weather); }, [weather]);
  useEffect(() => { engineRef.current?.setCosmicWeather(cosmicWeather); }, [cosmicWeather]);
  useEffect(() => { engineRef.current?.setTerritories(unlockedTerritories); }, [unlockedTerritories]);
  useEffect(() => { engineRef.current?.setDragonIslandMap(dragonIslandMap); }, [dragonIslandMap]);
  useEffect(() => { engineRef.current?.setActiveIsland(activeIslandId); }, [activeIslandId]);
  useEffect(() => { engineRef.current?.setSelected(selected); }, [selected]);
  useEffect(() => { engineRef.current?.setFollow(following && selected ? selected : null); }, [following, selected]);
  useEffect(() => { engineRef.current?.setLayoutEditMode(layoutEdit); }, [layoutEdit]);
  useEffect(() => { engineRef.current?.setMaskDebugMode(maskDebug); }, [maskDebug]);

  // Sự kiện mở bảng Xếp Rồng Lên Đảo Này từ HUD
  useEffect(() => {
    const onAssign = () => { setAssignMsg(''); setAssignOpen((v) => !v); };
    window.addEventListener('dragonrealm:assign-dragons', onAssign);
    return () => window.removeEventListener('dragonrealm:assign-dragons', onAssign);
  }, []);

  // Phím tắt L & sự kiện Cài Đặt bật/tắt Dev Layout Editor (+ / - scale, [ / ] zIndex, Esc đóng bảng)
  useEffect(() => {
    const onToggle = () => setLayoutEdit((v) => !v);
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Escape' && assignOpen) { setAssignOpen(false); return; }
      if (e.key === 'm' || e.key === 'M') { setMaskDebug((v) => !v); return; }
      if (e.key === 'l' || e.key === 'L') { setLayoutEdit((v) => !v); return; }
      if (!layoutEdit) return;
      if (e.key === '+' || e.key === '=') engineRef.current?.nudgeSelectedScale(0.05);
      else if (e.key === '-' || e.key === '_') engineRef.current?.nudgeSelectedScale(-0.05);
      else if (e.key === '[') engineRef.current?.nudgeSelectedZ(-10);
      else if (e.key === ']') engineRef.current?.nudgeSelectedZ(10);
    };
    window.addEventListener('dragonrealm:layout-editor', onToggle);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('dragonrealm:layout-editor', onToggle);
      window.removeEventListener('keydown', onKey);
    };
  }, [layoutEdit, assignOpen]);

  useEffect(() => {
    const onCam = (e: Event) => {
      const action = (e as CustomEvent<CameraEventAction>).detail;
      setFollowing(false);
      if (action === 'in') engineRef.current?.zoomBy(0.2);
      else if (action === 'out') engineRef.current?.zoomBy(-0.2);
      else if (action === 'reset') engineRef.current?.resetCamera();
    };
    window.addEventListener('dragonrealm:camera', onCam);
    return () => window.removeEventListener('dragonrealm:camera', onCam);
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      if (selected && engineRef.current) setStateText(STATE_TEXT[engineRef.current.getState(selected)] ?? '');
    }, 400);
    return () => clearInterval(id);
  }, [selected]);

  const d = dragons.find((x) => x.uid === selected);
  const sp = d ? SPECIES[d.speciesId] : null;
  const st = d ? getStats(d) : null;
  const lvCap = dragonLevelCapForFloor(pveFloor);

  const onFeed = () => {
    if (!d) return;
    if (feedDragon(d.uid).ok) engineRef.current?.triggerFeed(d.uid);
  };

  return (
    <div className="absolute inset-0">
      <div ref={hostRef} className="absolute inset-0" />

      {initError && (
        <div className="notebook absolute top-20 left-1/2 -translate-x-1/2 z-30 max-w-md p-3 text-xs text-red-800">
          <b>Lỗi khởi tạo PixiJS Đảo Mây:</b> {initError}
        </div>
      )}

      {genesis && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 pointer-events-auto z-10">
          <AntiqueBanner>
            ✦ Hội Tụ Ngũ Đại Long Đế — Ngân Hà Khai Mở ✦{' '}
            <button className="underline text-amber-300 ml-1 cursor-pointer" onClick={() => { sessionStorage.setItem('portal', '1'); setMode('pve'); }}>
              Vào Cổng Thế Giới
            </button>
          </AntiqueBanner>
        </div>
      )}

      {/* Bảng Xếp Rồng Lên Đảo Này (chuyển nhanh rồng giữa 3 Đảo) */}
      {assignOpen && (
        <GameModal
          title={`Xếp Rồng — ${ISLAND_META[activeIslandId].name}`}
          subtitle="Chọn đảo cho từng chú rồng của bạn. Chỉ rồng thuộc đảo trung tâm mới xuất hiện khi bạn ngắm đảo đó."
          onClose={() => setAssignOpen(false)}
          maxWidth="max-w-3xl"
        >
          <div className="flex flex-wrap items-center gap-2 mb-3">
            {(['main', 'meadow', 'sanctuary'] as IslandId[]).map((id) => {
              const unlocked = id === 'main' || unlockedTerritories[id];
              const count = dragons.filter((dr) => (dragonIslandMap[dr.uid] ?? 'main') === id).length;
              return (
                <GameButton
                  key={id}
                  color={activeIslandId === id ? 'gold' : 'blue'}
                  shape="pill"
                  className="text-xs !py-1.5"
                  disabled={!unlocked}
                  onClick={() => setActiveIsland(id)}
                >
                  {ISLAND_META[id].shortName} ({count}) {!unlocked ? '🔒' : ''}
                </GameButton>
              );
            })}
          </div>

          {assignMsg && (
            <div className="mb-3 p-2 rounded-xl bg-emerald-100 border border-emerald-400 text-xs font-extrabold text-emerald-950 text-center">
              {assignMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {dragons.map((dr) => {
              const rsp = SPECIES[dr.speciesId];
              const curIsland = dragonIslandMap[dr.uid] ?? 'main';
              const onThis = curIsland === activeIslandId;
              return (
                <div key={dr.uid} className="p-2.5 rounded-xl bg-white/85 border-2 border-[#c89b44] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <DragonChip sp={rsp} stage={dr.stage} small />
                    <div className="min-w-0">
                      <div className="font-display font-extrabold text-sm text-[#3b2410] truncate">{dr.name}</div>
                      <div className="text-[11px] font-bold text-amber-800">
                        Đang ở: {ISLAND_META[curIsland].shortName} · Lv.{dr.level}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {onThis ? (
                      activeIslandId !== 'main' ? (
                        <GameButton
                          color="blue"
                          shape="pill"
                          className="text-[11px] !py-1 !px-2.5"
                          onClick={() => {
                            const r = assignDragonToIsland(dr.uid, 'main');
                            if (r.ok) setAssignMsg(`Đã đưa ${dr.name} về Đảo Mây Khởi Nguyên.`);
                          }}
                        >
                          Về Đảo Chính
                        </GameButton>
                      ) : (
                        <span className="text-[11px] font-extrabold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full">
                          ✓ Trên đảo này
                        </span>
                      )
                    ) : (
                      <GameButton
                        color="jade"
                        shape="pill"
                        className="text-[11px] !py-1 !px-2.5"
                        onClick={() => {
                          const r = assignDragonToIsland(dr.uid, activeIslandId);
                          setAssignMsg(r.ok ? `✦ Đã đưa ${dr.name} lên ${ISLAND_META[activeIslandId].name}!` : (r.error ?? ''));
                        }}
                      >
                        Đưa lên đảo này
                      </GameButton>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </GameModal>
      )}

      {/* Thanh chú thích Debug Mask Shader (Phím M) */}
      {maskDebug && (
        <div className="panel-pop-in notebook absolute top-16 left-1/2 -translate-x-1/2 z-40 px-3.5 py-1.5 flex flex-wrap items-center gap-3 text-[11px] font-bold">
          <span className="font-display font-extrabold text-leather">🎨 Shader Mask Debug (M):</span>
          <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block" /> Suối</span>
          <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" /> Thác</span>
          <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Tán Cây / Rễ</span>
          <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-purple-500 inline-block" /> Cổng Xoáy</span>
          <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-orange-500 inline-block" /> Lửa & Nhiệt</span>
          <button className="btn-ink !px-2 !py-0 text-[10px]" onClick={() => setMaskDebug(false)}>Tắt</button>
        </div>
      )}

      {/* Thanh Dev Layout Editor cổ phong (phím tắt L) */}
      {layoutEdit && (
        <div className="panel-pop-in notebook absolute bottom-24 left-1/2 -translate-x-1/2 z-40 px-3.5 py-2 flex flex-wrap items-center gap-2 text-xs max-w-[92vw]">
          <span className="font-display font-extrabold text-leather">🛠 Layout Editor (L)</span>
          {selectedLayout ? (
            <>
              <span className="font-bold text-emerald-900 bg-emerald-100 px-2 py-0.5 rounded-full">
                {selectedLayout.entry.label} ({selectedLayout.entry.nx.toFixed(3)}, {selectedLayout.entry.ny.toFixed(3)}) · s:{selectedLayout.entry.scale.toFixed(2)}
              </span>
              <button className="btn-ink !px-2 !py-0.5" onClick={() => engineRef.current?.nudgeSelectedScale(-0.05)}>Scale -</button>
              <button className="btn-ink !px-2 !py-0.5" onClick={() => engineRef.current?.nudgeSelectedScale(0.05)}>Scale +</button>
            </>
          ) : (
            <span className="text-ink-soft font-semibold">Click chọn 1 trong 7 hitbox trên Đảo Chính rồi kéo thả</span>
          )}
          <button
            className="btn-ink !px-2.5 !py-0.5 flex items-center gap-1"
            onClick={() => {
              const json = engineRef.current?.exportLayoutJson() ?? '';
              navigator.clipboard?.writeText(json).then(() => {
                setCopyMsg('Đã copy JSON tọa độ!');
                setTimeout(() => setCopyMsg(''), 2200);
              });
            }}
          >
            <Copy size={12} /> Copy JSON Tọa Độ
          </button>
          <button
            className="btn-ink !px-2 !py-0.5 flex items-center gap-1 text-red-800"
            onClick={() => engineRef.current?.resetLayout()}
            title="Khôi phục bố cục mặc định"
          >
            <RotateCcw size={12} /> Reset
          </button>
          <button className="btn-ink !px-2 !py-0.5" onClick={() => setLayoutEdit(false)}>Đóng</button>
          {copyMsg && <span className="font-extrabold text-emerald-800">{copyMsg}</span>}
        </div>
      )}

      {/* Thẻ thông tin nhanh khi bấm vào rồng trên đảo */}
      {d && sp && st && (
        <div key={d.uid} className="panel-pop-in notebook absolute bottom-24 right-4 w-80 p-3 z-20">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <DragonChip sp={sp} stage={d.stage} />
              <div className="min-w-0">
                <div className="font-display text-base font-extrabold leading-tight truncate">{d.name}</div>
                <div className="text-[11px] text-ink-soft truncate">{sp.title}</div>
              </div>
            </div>
            <button className="btn-ink !px-2 !py-0 text-sm shrink-0" onClick={() => { setSelected(null); setFollowing(false); }}>✕</button>
          </div>

          <div className="flex items-center gap-1 mt-1.5 flex-wrap">
            {sp.elements.map((e) => <ElementBadge key={e} el={e} />)}
            <TierBadge tier={sp.tier} small />
            {d.imprint && (
              <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full text-white" style={{ background: ELEMENT_INFO[d.imprint].css }}>
                {IMPRINT_INFO[d.imprint].name}
              </span>
            )}
            <span className="text-xs font-extrabold ml-auto">Lv.{d.level}/{lvCap}</span>
          </div>

          <div className="grid grid-cols-3 gap-1 text-center text-xs mt-2">
            <div className="bg-white/60 rounded-lg py-1">HP <b>{st.hp}</b></div>
            <div className="bg-white/60 rounded-lg py-1">ATK <b>{st.atk}</b></div>
            <div className="bg-white/60 rounded-lg py-1">DEF <b>{st.def}</b></div>
          </div>

          <div className="text-[11px] mt-1.5 flex justify-between">
            <span>Trạng thái: <b>{stateText}</b></span>
            <span>Tương Sinh: <b>{links.filter((l) => l.a === d.uid || l.b === d.uid).length}</b></span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 mt-2">
            <GameButton color="jade" className="text-xs !py-1.5" disabled={fruit < FEED_FRUIT_COST} onClick={onFeed}>
              <Heart size={12} /> Cho ăn ({FEED_FRUIT_COST}🍑)
            </GameButton>
            <GameButton color="gold" className="text-xs !py-1.5" disabled={d.level >= lvCap || essence < 50 * d.level} onClick={() => levelUpDragon(d.uid)}>
              <ArrowUpCircle size={12} /> Lv+ ({50 * d.level})
            </GameButton>
            <button className="btn-ink text-xs flex items-center justify-center gap-1 !py-1" onClick={() => toggleDragonStage(d.uid)}>
              <Sparkles size={12} /> {d.stage === 'baby' ? 'Adult' : 'Baby'}
            </button>
            <button className="btn-ink text-xs flex items-center justify-center gap-1 !py-1" data-active={following} onClick={() => setFollowing((f) => !f)}>
              <Camera size={12} /> {following ? 'Đang theo' : 'Follow'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
