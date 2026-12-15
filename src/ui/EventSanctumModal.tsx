import { useEffect, useState } from 'react';
import { Lock, ScrollText, X, Check, Gift, FlaskConical } from 'lucide-react';
import { DAILY_COOLDOWN, ownedLords, useGame } from '../store/gameStore';
import { summonRequirement } from '../core/Sanctum';
import { ALL_SPECIES, ELEMENTS, ELEMENT_INFO, LORD_IDS, TIER_INFO, type DragonSpecies } from '../data/dragons';
import { ElementBadge } from './ElementBadge';
import { DragonChip } from './DragonChip';
import { TierBadge, tierFrame } from './Tier';

const GROUPS: { tier: 'ancient' | 'epic' | 'legendary'; title: string }[] = [
  { tier: 'ancient', title: 'Rồng Cổ Đại' },
  { tier: 'epic', title: 'Rồng Sử Thi' },
  { tier: 'legendary', title: '5 Long Thần Huyền Thoại (độc bản)' },
];

export function EventSanctumModal() {
  const { dragons, glyphs, resources, pveFloor, lastDaily } = useGame();
  const setMode = useGame((s) => s.setMode);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);

  const cleared = pveFloor - 1;
  const left = Math.max(0, lastDaily + DAILY_COOLDOWN - now);
  const lords = ownedLords(dragons);

  const reasonFor = (sp: DragonSpecies): string | null => {
    const req = summonRequirement(sp.id)!;
    if (TIER_INFO[sp.tier].unique && dragons.some((d) => d.speciesId === sp.id)) return 'Đã sở hữu (độc bản)';
    if (glyphs < req.glyphs) return `Thiếu Mảnh Cổ Ngữ (${glyphs}/${req.glyphs})`;
    for (const e of ELEMENTS) if ((req.essence[e] ?? 0) > resources[e]) return `Thiếu Tinh Hoa ${ELEMENT_INFO[e].name}`;
    if (cleared < req.trialFloors) return `Thử thách: vượt ${req.trialFloors} tầng Bão Tố (${cleared}/${req.trialFloors})`;
    return null;
  };

  const summon = (id: string) => {
    const r = useGame.getState().summon(id);
    setMsg(r.ok ? { ok: true, text: `Phong ấn vỡ! ${r.dragon!.name} đã thức tỉnh trên Đảo Mây.` } : { ok: false, text: r.error ?? 'Thất bại' });
  };

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/40 p-4 pt-24">
      <div className="notebook w-full max-w-5xl max-h-full overflow-auto p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-extrabold text-leather flex items-center gap-2"><ScrollText /> Đền Phong Ấn Sự Kiện</h2>
          <button className="btn-ink !px-2" onClick={() => setMode('island')}><X size={18} /></button>
        </div>
        <p className="text-sm text-ink-soft">
          Dùng <b>Mảnh Cổ Ngữ</b>, Tinh Hoa và vượt thử thách Bão Tố để đánh thức rồng không thể lai tạo.
          Long Thần Huyền Thoại chỉ có <b>1 bản duy nhất</b> — nút triệu hồi bị khóa nếu bạn đã sở hữu.
        </p>

        <div className="flex flex-wrap items-center gap-3 mt-2 text-sm">
          <span className="px-2 py-1 rounded-lg bg-white/60 border border-leather/30">📜 Mảnh Cổ Ngữ: <b>{glyphs}</b></span>
          <span className="px-2 py-1 rounded-lg bg-white/60 border border-leather/30">Tầng Bão Tố đã vượt: <b>{cleared}</b></span>
          <span className="px-2 py-1 rounded-lg bg-white/60 border border-leather/30">Long Thần: <b>{lords.length}/5</b></span>
          <button className="btn-ink flex items-center gap-1 text-sm" disabled={left > 0}
            onClick={() => { const r = useGame.getState().claimDaily(); setMsg(r.ok ? { ok: true, text: 'Nhận +10 Mảnh Cổ Ngữ từ sự kiện!' } : null); }}>
            <Gift size={14} /> {left > 0 ? `Sự kiện giờ: ${Math.ceil(left / 60000)} phút` : 'Sự kiện giờ: nhận +10 mảnh'}
          </button>
          <button className="btn-ink flex items-center gap-1 text-xs ml-auto" title="Gói tài nguyên để thử nghiệm nhanh"
            onClick={() => { useGame.getState().devPack(); setMsg({ ok: true, text: 'Đã nhận gói thử nghiệm (+120 mảnh, +300 Tinh Hoa mỗi hệ, mở tầng 8).' }); }}>
            <FlaskConical size={13} /> Gói thử nghiệm
          </button>
        </div>
        {msg && <div className={`mt-2 text-sm font-bold ${msg.ok ? 'text-green-800' : 'text-red-700'}`}>{msg.text}</div>}

        {GROUPS.map((g) => (
          <div key={g.tier} className="mt-4">
            <div className="font-display font-extrabold text-lg flex items-center gap-2"><TierBadge tier={g.tier} /> {g.title}</div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 mt-1">
              {ALL_SPECIES.filter((s) => s.tier === g.tier).sort((a, b) => (g.tier === 'legendary' ? LORD_IDS.indexOf(a.id) - LORD_IDS.indexOf(b.id) : 0)).map((sp) => {
                const req = summonRequirement(sp.id)!;
                const why = reasonFor(sp);
                const owned = TIER_INFO[sp.tier].unique && dragons.some((d) => d.speciesId === sp.id);
                const fr = tierFrame(sp.tier);
                return (
                  <div key={sp.id} className={`${fr.className} p-2`} style={fr.style}>
                    <div className="flex items-center gap-2">
                      <DragonChip sp={sp} />
                      <div className="min-w-0 flex-1">
                        <div className="font-display font-extrabold text-sm leading-tight">{sp.name}</div>
                        <div className="text-[11px] text-ink-soft truncate">{sp.title}</div>
                        <div className="flex gap-1 mt-0.5">{sp.elements.map((e) => <ElementBadge key={e} el={e} size={10} />)}</div>
                      </div>
                    </div>
                    {sp.domain && (
                      <div className="text-[11px] mt-1 text-amber-900 bg-amber-100/80 rounded-lg px-2 py-0.5">
                        <b>✦ {sp.domain.name}:</b> {sp.domain.desc}
                      </div>
                    )}
                    <div className="text-[11px] mt-1.5 text-ink-soft leading-snug">
                      Cần: 📜 {req.glyphs} · {ELEMENTS.filter((e) => req.essence[e]).map((e) => `${ELEMENT_INFO[e].name} ${req.essence[e]}`).join(', ')}
                      {req.trialFloors > 0 && <> · Vượt {req.trialFloors} tầng</>}
                    </div>
                    <button className="btn-ink w-full mt-1.5 text-sm flex items-center justify-center gap-1" disabled={!!why} onClick={() => summon(sp.id)}>
                      {owned ? <><Check size={14} /> Đã sở hữu</> : why ? <><Lock size={13} /> <span className="text-[11px] font-semibold">{why}</span></> : 'Đánh thức'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
