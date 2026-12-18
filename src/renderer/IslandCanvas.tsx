import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpCircle, Camera, Heart, Sparkles } from 'lucide-react';
import { IslandEngine, type LinkInfo } from '../core/IslandEngine';
import { FEED_FRUIT_COST, maxIslandSlots, ownsAllLords, useGame } from '../store/gameStore';
import { ELEMENT_INFO, IMPRINT_INFO, SPECIES, TIER_INFO, getStats, type DragonInstance } from '../data/dragons';
import { dragonLevelCapForFloor } from '../data/progression';
import { ElementBadge } from '../ui/ElementBadge';
import { DragonChip } from '../ui/DragonChip';
import { TierBadge } from '../ui/Tier';
import { GameButton } from '../ui/GameUI';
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

  const dragons = useGame((s) => s.dragons);
  const fruit = useGame((s) => s.fruit);
  const essence = useGame((s) => s.essence);
  const pveFloor = useGame((s) => s.pveFloor);
  const weather = useGame((s) => s.weather);
  const cosmicWeather = useGame((s) => s.cosmicWeather);
  const unlockedTerritories = useGame((s) => s.unlockedTerritories);
  const setMode = useGame((s) => s.setMode);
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
    });
    engineRef.current = engine;
    engine.setWeather(st0.weather, true);
    engine.setCosmicWeather(st0.cosmicWeather);
    engine.setGenesis(ownsAllLords(st0.dragons));
    engine.setTerritories(st0.unlockedTerritories);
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
  useEffect(() => { engineRef.current?.setSelected(selected); }, [selected]);
  useEffect(() => { engineRef.current?.setFollow(following && selected ? selected : null); }, [following, selected]);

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
        <div className="notebook absolute top-24 left-1/2 -translate-x-1/2 z-30 max-w-md p-3 text-xs text-red-800">
          <b>Lỗi khởi tạo PixiJS Đảo Mây:</b> {initError}
        </div>
      )}

      {genesis && (
        <div
          className="notebook absolute top-16 left-1/2 -translate-x-1/2 px-4 py-1 text-center pointer-events-auto z-10"
          style={{ background: 'linear-gradient(135deg,#2a1560,#4a2a96)', borderColor: '#ffd24a' }}
        >
          <div className="font-display font-extrabold text-amber-200 text-xs sm:text-sm">
            ✦ Hội Tụ Ngũ Đại Long Đế — Ngân Hà Khai Mở ✦{' '}
            <button className="underline ml-1 cursor-pointer" onClick={() => { sessionStorage.setItem('portal', '1'); setMode('pve'); }}>
              Vào Cổng Thế Giới
            </button>
          </div>
        </div>
      )}

      {/* Thẻ thông tin nhanh khi bấm vào rồng trên đảo */}
      {d && sp && st && (
        <div key={d.uid} className="panel-pop-in notebook absolute bottom-[102px] right-3 w-80 p-3 z-20">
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
