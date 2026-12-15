import { BookOpen, X } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { CHAPTERS, EPILOGUE, PROLOGUE, TIER_STORY } from '../data/chronicle';
import { ELEMENT_INFO, SPECIES, TIERS, TIER_INFO } from '../data/dragons';
import { DragonChip } from './DragonChip';
import { TierBadge, tierFrame } from './Tier';

export function ChronicleModal() {
  const dragons = useGame((s) => s.dragons);
  const setMode = useGame((s) => s.setMode);
  const owned = (id: string) => dragons.some((d) => d.speciesId === id);
  const count = CHAPTERS.filter((c) => owned(c.speciesId)).length;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/45 p-4 pt-24">
      <div className="notebook w-full max-w-4xl max-h-full overflow-auto p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-extrabold text-leather flex items-center gap-2"><BookOpen /> Biên Niên Sử Ngũ Long</h2>
          <button className="btn-ink !px-2" onClick={() => setMode('island')}><X size={18} /></button>
        </div>
        <p className="text-sm italic mt-2">{PROLOGUE}</p>

        <div className="mt-4 space-y-3">
          {CHAPTERS.map((c) => {
            const has = owned(c.speciesId);
            const sp = SPECIES[c.speciesId];
            const fr = tierFrame('legendary');
            return (
              <div key={c.speciesId} className={`${fr.className} p-3 ${has ? '' : 'grayscale opacity-70'}`} style={fr.style}>
                <div className="flex items-center gap-3">
                  <DragonChip sp={sp} />
                  <div>
                    <div className="font-display font-extrabold" style={{ color: ELEMENT_INFO[c.element].css }}>{c.epithet}</div>
                    <div className="text-xs text-ink-soft">{sp.name} · {sp.title}</div>
                  </div>
                  <span className="ml-auto text-xs font-bold">{has ? '✦ Đã thức tỉnh' : '🔒 Chưa thức tỉnh'}</span>
                </div>
                <p className={`text-sm mt-2 leading-relaxed ${has ? '' : 'blur-[3px] select-none'}`}>{c.story}</p>
                {!has && <div className="text-xs text-ink-soft mt-1">Đánh thức vị Long Thần này tại Đền Phong Ấn Sự Kiện để đọc trọn chương.</div>}
              </div>
            );
          })}
        </div>

        <div className="mt-4 rounded-xl bg-indigo-950/90 text-indigo-100 p-3">
          <div className="font-display font-extrabold text-amber-200">Chương Cuối — Nghi Thức Sáng Thế ({count}/5)</div>
          <p className={`text-sm mt-1 leading-relaxed ${count === 5 ? '' : 'blur-[3px] select-none'}`}>{EPILOGUE}</p>
        </div>

        <div className="mt-4">
          <div className="font-display font-extrabold">Sáu bậc phân cấp</div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 mt-1">
            {TIERS.map((t) => {
              const fr = tierFrame(t);
              const info = TIER_INFO[t];
              return (
                <div key={t} className={`${fr.className} p-2 text-xs`} style={fr.style}>
                  <div className="flex items-center justify-between"><TierBadge tier={t} /><span className="font-bold">Tích nộ ~{info.chargeSeconds}s</span></div>
                  <div className="mt-1">{TIER_STORY[t]}</div>
                  <div className="mt-1 text-ink-soft">
                    {info.breedable ? 'Lai tạo được · không giới hạn' : info.unique ? 'Không lai tạo · ĐỘC BẢN' : 'Không lai tạo · sở hữu nhiều con'}
                    {' · '}{info.source}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
