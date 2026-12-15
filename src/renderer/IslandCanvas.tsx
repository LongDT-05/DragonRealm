import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Heart, Sparkles } from 'lucide-react';
import { IslandEngine, type LinkInfo } from '../core/IslandEngine';
import { FEED_COST, ownsAllLords, useGame } from '../store/gameStore';
import { ELEMENT_INFO, SPECIES, TIER_INFO, getStats, type DragonInstance } from '../data/dragons';
import { ElementBadge } from '../ui/ElementBadge';
import { DragonChip } from '../ui/DragonChip';
import { TierBadge } from '../ui/Tier';
import type { CameraEventAction } from '../ui/HUD';

const STATE_TEXT: Record<string, string> = {
  idle: 'Thở', walk: 'Đi dạo', run: 'Chạy', fly: 'Bay', eat: 'Ăn', sleep: 'Ngủ',
};
export const ISLAND_VISIBLE_MAX = 24;

export function pickVisible(list: DragonInstance[]) {
  return [...list]
    .sort((a, b) => TIER_INFO[SPECIES[b.speciesId].tier].order - TIER_INFO[SPECIES[a.speciesId].tier].order)
    .slice(0, ISLAND_VISIBLE_MAX);
}

export function IslandCanvas() {
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<IslandEngine | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [following, setFollowing] = useState(false);
  const [links, setLinks] = useState<LinkInfo[]>([]);
  const [synergyOpen, setSynergyOpen] = useState(false);
  const [synergyPinned, setSynergyPinned] = useState(false);
  const [stateText, setStateText] = useState('');
  const [initError, setInitError] = useState<string | null>(null);

  const dragons = useGame((s) => s.dragons);
  const food = useGame((s) => s.food);
  const weather = useGame((s) => s.weather);
  const cosmicWeather = useGame((s) => s.cosmicWeather);
  const setMode = useGame((s) => s.setMode);
  const toggleDragonStage = useGame((s) => s.toggleDragonStage);
  const feedDragon = useGame((s) => s.feedDragon);

  const visible = useMemo(() => pickVisible(dragons), [dragons]);
  const genesis = ownsAllLords(visible);

  useEffect(() => {
    const host = hostRef.current!;
    const engine = new IslandEngine({
      onEssence: (el, n) => useGame.getState().addEssence(el, n),
      onSelect: (uid) => { setSelected(uid); setFollowing(Boolean(uid)); },
      onLinks: setLinks,
      onPortal: () => { sessionStorage.setItem('portal', '1'); useGame.getState().setMode('pve'); },
    });
    engineRef.current = engine;
    engine.setWeather(useGame.getState().weather, true);
    engine.setCosmicWeather(useGame.getState().cosmicWeather);
    engine.setGenesis(ownsAllLords(pickVisible(useGame.getState().dragons)));
    engine.syncDragons(pickVisible(useGame.getState().dragons));
    engine.init(host).catch((err) => {
      setInitError(err instanceof Error ? err.message : String(err));
    });
    return () => { engine.destroy(); engineRef.current = null; };
  }, []);

  useEffect(() => { engineRef.current?.syncDragons(visible); }, [visible]);
  useEffect(() => { engineRef.current?.setGenesis(genesis); }, [genesis]);
  useEffect(() => { engineRef.current?.setWeather(weather); }, [weather]);
  useEffect(() => { engineRef.current?.setCosmicWeather(cosmicWeather); }, [cosmicWeather]);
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
  const name = (uid: string) => dragons.find((x) => x.uid === uid)?.name ?? '?';

  const onFeed = () => {
    if (!d) return;
    if (feedDragon(d.uid)) engineRef.current?.triggerFeed(d.uid);
  };

  return (
    <div className="absolute inset-0">
      <div ref={hostRef} className="absolute inset-0" style={{ transition: 'background 1.5s' }} />

      {initError && (
        <div className="notebook absolute top-24 left-1/2 -translate-x-1/2 z-30 max-w-md p-3 text-xs text-red-800">
          <b>Lỗi khởi tạo PixiJS Đảo Mây:</b> {initError}
        </div>
      )}

      {genesis && (
        <div
          className="notebook absolute top-20 left-1/2 -translate-x-1/2 px-4 py-1.5 text-center pointer-events-auto z-10"
          style={{ background: 'linear-gradient(135deg,#2a1560,#4a2a96)', borderColor: '#ffd24a' }}
        >
          <div className="font-display font-extrabold text-amber-200 text-sm">✦ Nghi Thức Sáng Thế đã hoàn tất ✦</div>
          <div className="text-[11px] text-violet-100">
            Tinh Hoa ×2 ·{' '}
            <button className="underline font-bold" onClick={() => { sessionStorage.setItem('portal', '1'); setMode('pve'); }}>
              Bước vào Cổng Thế Giới Rồng
            </button>
          </div>
        </div>
      )}

      {/* Huy hiệu Tương Sinh thu gọn ở góc dưới bên trái (chỉ mở rộng khi bấm hoặc rê chuột qua) */}
      <div
        className="absolute bottom-3 left-3 z-20 pointer-events-auto"
        onMouseEnter={() => setSynergyOpen(true)}
        onMouseLeave={() => { if (!synergyPinned) setSynergyOpen(false); }}
      >
        {(synergyOpen || synergyPinned) && (
          <div className="panel-pop-in notebook mb-2 w-68 p-3 text-sm">
            <div className="flex items-center justify-between">
              <div className="font-display text-base font-extrabold text-leather">✦ Tương Sinh ({links.length})</div>
              <span className="text-[11px] font-bold text-ink-soft">Trên đảo: {visible.length}/{dragons.length}</span>
            </div>
            {links.length === 0 ? (
              <div className="text-ink-soft text-xs mt-1">
                Rồng <b>Quý Hiếm</b> trở lên đặt gần nhau theo vòng Thủy→Mộc→Hỏa→Thổ→Kim→Thủy sẽ nối tia Tương Sinh. Bấm vào rồng để bật <b>Follow Cam</b> hoặc đổi <b>Baby/Adult</b>!
              </div>
            ) : (
              <ul className="mt-1.5 space-y-0.5">
                {links.slice(0, 6).map((l, i) => (
                  <li key={i} className="text-xs">
                    <b>{name(l.a)}</b> ⇄ <b>{name(l.b)}</b>
                    <span style={{ color: ELEMENT_INFO[l.from].css }}> {ELEMENT_INFO[l.from].name}</span> sinh
                    <span style={{ color: ELEMENT_INFO[l.to].css }}> {ELEMENT_INFO[l.to].name}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <button
          className="hud-pill flex items-center gap-1.5 px-3 py-1.5 font-display text-sm font-extrabold text-leather cursor-pointer transition-transform hover:scale-105 active:scale-95"
          onClick={() => {
            const next = !synergyPinned;
            setSynergyPinned(next);
            setSynergyOpen(next);
          }}
          title="Xem chi tiết các cặp rồng Tương Sinh"
        >
          <span>✦ Tương Sinh ({links.length})</span>
          <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-white/70 border border-leather/30 text-ink-soft">
            {visible.length}/{dragons.length}
          </span>
        </button>
      </div>

      {d && sp && st && (
        <div key={d.uid} className="panel-pop-in notebook absolute bottom-[88px] right-3 w-80 p-3 z-20">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <DragonChip sp={sp} stage={d.stage} />
              <div className="min-w-0">
                <div className="font-display text-lg font-extrabold leading-tight truncate">{d.name}</div>
                <div className="text-xs text-ink-soft truncate">{sp.name} · {sp.title}</div>
              </div>
            </div>
            <button className="btn-ink !px-2 !py-0 text-sm shrink-0" onClick={() => { setSelected(null); setFollowing(false); }}>✕</button>
          </div>

          <div className="flex items-center gap-1 mt-1.5 flex-wrap">
            {sp.elements.map((e) => <ElementBadge key={e} el={e} />)}
            <TierBadge tier={sp.tier} />
            <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-white/70 border border-leather/30">
              {sp.movementType === 'ground' ? 'Tiền Tuyến' : 'Không Trung'}
            </span>
            <span className="text-xs font-bold">Cấp {d.level}</span>
          </div>

          <div className="grid grid-cols-3 gap-1 text-center text-xs mt-2">
            <div className="bg-white/50 rounded-lg py-1">HP <b>{st.hp}</b></div>
            <div className="bg-white/50 rounded-lg py-1">ATK <b>{st.atk}</b></div>
            <div className="bg-white/50 rounded-lg py-1">DEF <b>{st.def}</b></div>
          </div>

          {sp.domain && (
            <div className="text-[11px] mt-1.5 bg-amber-100/80 text-amber-950 rounded-lg px-2 py-1">
              <b>✦ {sp.domain.name}:</b> {sp.domain.desc}
            </div>
          )}

          <div className="text-xs mt-1.5">
            Trạng thái: <b>{stateText}</b> · Hình thái: <b>{d.stage === 'baby' ? 'Sơ Sinh (Baby)' : 'Trưởng Thành (Adult)'}</b>
          </div>

          {/* Tương tác Đảo Mây (GDD 4.1): Đổi Baby/Adult, Follow Cam, Cho ăn */}
          <div className="grid grid-cols-3 gap-1.5 mt-2">
            <button className="btn-ink text-xs flex items-center justify-center gap-1 !px-1.5" onClick={() => toggleDragonStage(d.uid)}>
              <Sparkles size={12} /> {d.stage === 'baby' ? 'Lớn lên' : 'Thu nhỏ'}
            </button>
            <button
              className="btn-ink text-xs flex items-center justify-center gap-1 !px-1.5"
              data-active={following}
              onClick={() => setFollowing((f) => !f)}
            >
              <Camera size={12} /> {following ? 'Đang theo' : 'Follow'}
            </button>
            <button
              className="btn-ink text-xs flex items-center justify-center gap-1 !px-1.5"
              disabled={food < FEED_COST}
              onClick={onFeed}
              title={`Tốn ${FEED_COST} Thức Ăn Linh Khí để tăng XP`}
            >
              <Heart size={12} /> Cho ăn ({FEED_COST})
            </button>
          </div>

          <div className="text-[11px] italic text-ink-soft mt-1.5">{sp.lore}</div>
        </div>
      )}
    </div>
  );
}
