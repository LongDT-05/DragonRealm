import { useMemo, useState } from 'react';
import { Sparkles, X, Hammer, Lock } from 'lucide-react';
import { useGame, WEATHER_INFO, STONE_CRAFT_COST } from '../store/gameStore';
import { canBreed, previewBreed, rollBreed } from '../core/Breeding';
import { ELEMENTS, ELEMENT_INFO, SPECIES, TIER_INFO, TIERS, type DragonInstance } from '../data/dragons';
import { ElementBadge } from './ElementBadge';
import { DragonChip } from './DragonChip';
import { TierBadge, tierFrame } from './Tier';

const pct = (v: number) => `${(v * 100).toFixed(v < 0.1 ? 1 : 0)}%`;

export function AlchemyModal() {
  const { dragons, weather, stones, resources } = useGame();
  const setMode = useGame((s) => s.setMode);
  const [a, setA] = useState<string | null>(null);
  const [b, setB] = useState<string | null>(null);
  const [result, setResult] = useState<DragonInstance | null>(null);
  const [msg, setMsg] = useState('');

  const da = dragons.find((d) => d.uid === a);
  const db = dragons.find((d) => d.uid === b);
  const preview = useMemo(() => (da && db ? previewBreed(da, db, weather) : null), [da, db, weather]);
  const canCraft = ELEMENTS.every((e) => resources[e] >= STONE_CRAFT_COST);
  const sorted = useMemo(
    () => [...dragons].sort((x, y) => Number(canBreed(y)) - Number(canBreed(x)) || TIER_INFO[SPECIES[y.speciesId].tier].order - TIER_INFO[SPECIES[x.speciesId].tier].order),
    [dragons],
  );

  const pick = (d: DragonInstance) => {
    if (!canBreed(d)) return;
    setResult(null); setMsg('');
    if (a === d.uid) return setA(null);
    if (b === d.uid) return setB(null);
    if (!a) return setA(d.uid);
    if (!b) return setB(d.uid);
    setB(d.uid);
  };

  const breed = () => {
    const st = useGame.getState();
    if (!da || !db) return;
    if (!st.consumeStone()) return setMsg('Hết Đá Khắc Ấn!');
    const child = rollBreed(da, db, st.weather);
    st.addDragon(child);
    setResult(child);
    setMsg('');
  };

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/35 p-4 pt-24">
      <div className="notebook w-full max-w-5xl max-h-full overflow-auto p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-extrabold text-leather flex items-center gap-2"><Sparkles /> Đài Khắc Ấn Lai Tạo</h2>
          <button className="btn-ink !px-2" onClick={() => setMode('island')}><X size={18} /></button>
        </div>
        <div className="text-sm mt-1 flex flex-wrap gap-x-4 gap-y-1">
          <span>Thời tiết: <b>{WEATHER_INFO[weather].name}</b> — <i className="text-ink-soft">{WEATHER_INFO[weather].desc}</i></span>
          <span>Đá Khắc Ấn: <b>{stones}</b></span>
          <span>Rồng sở hữu: <b>{dragons.length}</b> (không giới hạn)</span>
        </div>

        <div className="mt-2 rounded-xl border-2 border-amber-600/50 bg-amber-50/80 p-2 text-xs flex items-start gap-2">
          <Lock size={16} className="shrink-0 mt-0.5 text-amber-700" />
          <div>
            Đài chỉ lai tạo ra rồng bậc <b>Cơ Bản → Tinh Anh → Quý Hiếm</b>. Rồng <TierBadge tier="ancient" small /> <TierBadge tier="epic" small />{' '}
            <TierBadge tier="legendary" small /> <b>không thể lai tạo</b> — chỉ nhận qua <b>Đền Phong Ấn Sự Kiện</b> hoặc Thám hiểm
            (Huyền Thoại là độc bản).
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-4 mt-3">
          <div>
            <div className="font-display font-bold">Chọn 2 rồng bố mẹ</div>
            <div className="grid grid-cols-2 gap-2 mt-1 max-h-72 overflow-auto pr-1">
              {sorted.map((d) => {
                const sp = SPECIES[d.speciesId];
                const ok = canBreed(d);
                const sel = a === d.uid || b === d.uid;
                const fr = tierFrame(sp.tier);
                return (
                  <button key={d.uid} onClick={() => pick(d)} disabled={!ok}
                    className={`${fr.className} text-left p-2 flex gap-2 items-center transition ${ok ? 'hover:brightness-105' : 'opacity-45 grayscale cursor-not-allowed'}`}
                    style={{ ...fr.style, outline: sel ? '3px solid #e8a016' : undefined, outlineOffset: 1 }}>
                    <DragonChip sp={sp} />
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm leading-tight truncate">{d.name}</div>
                      <div className="flex gap-1 flex-wrap mt-0.5">{sp.elements.map((e) => <ElementBadge key={e} el={e} size={10} />)}<TierBadge tier={sp.tier} small /></div>
                      <div className="text-[11px] mt-0.5 text-ink-soft">{ok ? `Cấp ${d.level}` : 'Không thể lai tạo'}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 rounded-xl bg-white/50 p-2 text-sm">
              <div className="font-display font-bold flex items-center gap-1"><Hammer size={15} /> Luyện Đá Khắc Ấn</div>
              <div className="text-xs text-ink-soft">Tốn {STONE_CRAFT_COST} Tinh Hoa mỗi hệ.</div>
              <div className="flex gap-2 mt-1 flex-wrap text-xs">
                {ELEMENTS.map((e) => <span key={e} style={{ color: ELEMENT_INFO[e].css }} className="font-bold">{ELEMENT_INFO[e].name} {Math.floor(resources[e])}</span>)}
              </div>
              <button className="btn-ink mt-2 text-sm" disabled={!canCraft} onClick={() => { if (useGame.getState().craftStone()) setMsg('Đã luyện 1 Đá Khắc Ấn!'); }}>Luyện 1 Đá</button>
            </div>
          </div>

          <div>
            <div className="font-display font-bold">Công thức gen & dự đoán</div>
            {!preview || !da || !db ? (
              <div className="text-sm text-ink-soft mt-2 p-4 border-2 border-dashed border-leather/40 rounded-xl">
                Chọn hai rồng (bậc Cơ Bản – Quý Hiếm) để xem tỷ lệ theo Ngũ Hành & thời tiết.
              </div>
            ) : (
              <div className="mt-1 space-y-2">
                <div className="rounded-xl bg-white/60 p-2.5 text-sm border border-leather/25">
                  <div className="flex items-center flex-wrap gap-1 text-xs font-bold">
                    <span className="px-2 py-0.5 rounded-lg bg-amber-100 border border-leather/30">{da.name}</span><span>+</span>
                    <span className="px-2 py-0.5 rounded-lg bg-amber-100 border border-leather/30">{db.name}</span><span>+</span>
                    <span className="px-2 py-0.5 rounded-lg bg-purple-100 text-purple-800 border border-purple-300">Đá Khắc Ấn</span><span>×</span>
                    <span className="px-2 py-0.5 rounded-lg bg-sky-100 text-sky-900 border border-sky-300">{WEATHER_INFO[weather].name}</span>
                  </div>
                  <div className="text-xs mt-1.5">Quan hệ: <b className={preview.relation === 'sinh' ? 'text-green-700' : preview.relation === 'khac' ? 'text-red-700' : ''}>{preview.relationText}</b></div>
                  {preview.notes.map((n, i) => <div key={i} className="text-xs text-ink-soft">• {n}</div>)}
                </div>

                <div className="rounded-xl bg-white/55 p-2">
                  <div className="text-xs font-bold mb-1">Hệ rồng con</div>
                  <div className="flex h-4 rounded-full overflow-hidden border border-black/20">
                    {preview.elementChances.map((e) => <div key={e.el} title={ELEMENT_INFO[e.el].name} style={{ width: `${e.chance * 100}%`, background: ELEMENT_INFO[e.el].css }} />)}
                  </div>
                  <div className="flex gap-2 flex-wrap text-[11px] mt-1">
                    {preview.elementChances.map((e) => <span key={e.el} style={{ color: ELEMENT_INFO[e.el].css }} className="font-bold">{ELEMENT_INFO[e.el].name} {pct(e.chance)}</span>)}
                  </div>
                </div>

                <div className="rounded-xl bg-white/55 p-2">
                  <div className="text-xs font-bold mb-1">Bậc rồng con</div>
                  <div className="grid grid-cols-3 gap-1 text-center text-xs">
                    {preview.tierChances.map((t) => (
                      <div key={t.tier} className="rounded-lg py-1 text-white font-bold" style={{ background: TIER_INFO[t.tier].color }}>
                        {TIER_INFO[t.tier].name}<div className="text-sm">{pct(t.chance)}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl bg-white/55 p-2 max-h-40 overflow-auto">
                  <div className="text-xs font-bold mb-1">Biến thể có thể ra</div>
                  {preview.outcomes.slice(0, 8).map((o) => {
                    const sp = SPECIES[o.speciesId];
                    return (
                      <div key={o.speciesId} className="flex items-center gap-2 text-xs mb-1">
                        <DragonChip sp={sp} small />
                        <span className="w-32 truncate font-bold">{sp.name}</span>
                        <div className="flex-1 h-2.5 bg-black/10 rounded-full overflow-hidden"><div className="h-full rounded-full" style={{ width: `${o.chance * 100 * 2.2}%`, maxWidth: '100%', background: TIER_INFO[sp.tier].color }} /></div>
                        <span className="w-10 text-right font-bold">{pct(o.chance)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <button className="btn-ink w-full mt-3 !py-2 text-lg" disabled={!da || !db || stones <= 0} onClick={breed}>✦ Khắc Ấn Lai Tạo (−1 Đá) ✦</button>
            {msg && <div className="text-sm font-bold text-green-800 mt-1">{msg}</div>}
            {result && (
              <div className={`${tierFrame(SPECIES[result.speciesId].tier).className} mt-2 p-2 flex items-center gap-2`} style={tierFrame(SPECIES[result.speciesId].tier).style}>
                <DragonChip sp={SPECIES[result.speciesId]} />
                <div>
                  <div className="font-display font-extrabold">Chào đời: {result.name}!</div>
                  <TierBadge tier={SPECIES[result.speciesId].tier} />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export { TIERS };
