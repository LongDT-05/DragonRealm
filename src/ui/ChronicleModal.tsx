import { useGame } from '../store/gameStore';
import { CHAPTERS, EPILOGUE, PROLOGUE, TIER_STORY } from '../data/chronicle';
import { ELEMENT_INFO, SPECIES, TIERS, TIER_INFO } from '../data/dragons';
import { DragonCard, GameModal } from './GameUI';

export function ChronicleModal() {
  const { dragons, setMode } = useGame();
  const owned = (id: string) => dragons.some((d) => d.speciesId === id);
  const count = CHAPTERS.filter((c) => owned(c.speciesId)).length;

  return (
    <GameModal
      title="Biên Niên Sử Ngũ Long — Thiên Vẫn Ký"
      subtitle={`Đã quy phục ${count}/5 Ngũ Đại Long Đế · ${count === 5 ? 'Đã khai mở Ngân Hà!' : 'Hoàn tất 5 chương để đánh thức Sáng Thế Thiên Địa'}`}
      onClose={() => setMode('island')}
    >
      <p className="text-sm italic bg-white/60 p-3 rounded-xl border border-leather/25">{PROLOGUE}</p>

      <div className="mt-4 space-y-3">
        {CHAPTERS.map((c) => {
          const has = owned(c.speciesId);
          const sp = SPECIES[c.speciesId];
          return (
            <div key={c.speciesId} className={`p-3 rounded-xl bg-white/75 border-2 border-[#c89b44] flex flex-col sm:flex-row gap-3 items-center ${has ? '' : 'opacity-75'}`}>
              <div className="shrink-0">
                <DragonCard species={sp} revealStage={has ? 2 : 1} />
              </div>
              <div className="flex-1">
                <div className="font-display text-base font-extrabold" style={{ color: ELEMENT_INFO[c.element].css }}>
                  {c.epithet}
                </div>
                <div className="text-xs text-ink-soft font-bold">{sp.name} · {sp.title}</div>
                <p className="text-xs mt-1.5 leading-relaxed">{c.story}</p>
                {sp.domain && (
                  <div className="text-xs mt-1.5 font-bold text-amber-900 bg-amber-100/80 px-2.5 py-1 rounded-lg inline-block">
                    ✦ {sp.domain.name}: {sp.domain.desc}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 p-3 rounded-xl bg-amber-50/90 border-2 border-[#c89b44] text-[#3d230e] shadow-sm">
        <div className="font-display font-extrabold text-amber-900 mb-1.5">3 Phẩm Cấp Huyết Mạch (GDD v5.3)</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          {TIERS.map((t) => (
            <div key={t} className="p-2 rounded-lg bg-white/80 border border-[#c89b44]/60">
              <div className="font-bold text-amber-900">{TIER_INFO[t].name}</div>
              <p className="text-[11px] text-[#5c3d20] mt-0.5">{TIER_STORY[t]}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 p-3 rounded-xl bg-amber-100/85 border-2 border-[#c89b44] text-[#3d230e] text-xs shadow-sm">
        <div className="font-display font-extrabold text-amber-900">✦ Chương Kết — Nghi Thức Sáng Thế ({count}/5 Long Đế)</div>
        <p className="mt-1 text-[#4a2e14]">{EPILOGUE}</p>
      </div>
    </GameModal>
  );
}
