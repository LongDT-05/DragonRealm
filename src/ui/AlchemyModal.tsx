import { useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { BREED_ESSENCE_COST, canBreed, previewImprintBreed } from '../core/Breeding';
import { IMPRINT_INFO, SPECIES, type DragonInstance } from '../data/dragons';
import { UI_ASSETS } from '../renderer/assetLoader';
import { DragonCard, GameButton, GameModal } from './GameUI';

export function AlchemyModal() {
  const { dragons, essence, setMode, breedImprint } = useGame();
  const [templateUid, setTemplateUid] = useState<string | null>(null);
  const [imprintUid, setImprintUid] = useState<string | null>(null);
  const [result, setResult] = useState<DragonInstance | null>(null);
  const [msg, setMsg] = useState('');

  const breedables = useMemo(() => dragons.filter(canBreed), [dragons]);
  const da = dragons.find((d) => d.uid === templateUid) ?? null;
  const db = dragons.find((d) => d.uid === imprintUid) ?? null;
  const preview = useMemo(() => (da && db ? previewImprintBreed(da, db) : null), [da, db]);

  const pick = (d: DragonInstance) => {
    setResult(null);
    setMsg('');
    if (templateUid === d.uid) { setTemplateUid(null); return; }
    if (imprintUid === d.uid) { setImprintUid(null); return; }
    if (!templateUid) { setTemplateUid(d.uid); return; }
    if (!imprintUid) { setImprintUid(d.uid); return; }
    setImprintUid(d.uid);
  };

  const doBreed = () => {
    if (!da || !db) return;
    const res = breedImprint(da.uid, db.uid);
    if (!res.ok) { setMsg(res.error ?? 'Không thể lai tạo.'); return; }
    setResult(res.dragon ?? null);
    setMsg(`✦ Lai tạo Khắc Ấn thành công! Nhận ${res.dragon?.name} (100% chắc chắn, không mất bố mẹ).`);
  };

  return (
    <GameModal
      title="Đài Lai Tạo Khắc Ấn"
      subtitle="GDD v5.3 — Không Gacha · Chọn 1 Nguyên Long Mẫu + 1 Nguyên Long Ấn khác hệ → tạo 20 biến thể chiến thuật"
      onClose={() => setMode('island')}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 px-3 py-2 rounded-xl bg-[#1a3a35]/10 border border-[#8a5a2e]/30 text-xs font-bold">
        <div className="flex items-center gap-2">
          <img src={UI_ASSETS.resEssence} alt="" className="w-6 h-6 object-contain" />
          <span>Tinh Hoa hiện có: <b className="text-sky-800">{Math.floor(essence)}</b> · Phí Khắc Ấn: <b>{BREED_ESSENCE_COST}</b> Tinh Hoa</span>
        </div>
        <span className="text-emerald-900">Bố mẹ không bị mất · Kết quả 100% xác định</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Danh sách Nguyên Long Adult */}
        <div className="lg:col-span-7">
          <div className="font-display font-extrabold text-sm text-leather mb-2">
            Chọn 2 Nguyên Long Adult khác hệ ({breedables.length} khả dụng)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[52vh] overflow-y-auto pr-1">
            {breedables.map((d) => {
              const role = d.uid === templateUid ? 'MẪU (Loài/Hệ)' : d.uid === imprintUid ? 'ẤN (Khắc Ấn)' : null;
              return (
                <DragonCard
                  key={d.uid}
                  species={SPECIES[d.speciesId]}
                  dragon={d}
                  selected={Boolean(role)}
                  onClick={() => pick(d)}
                  footer={
                    role ? (
                      <div className="text-center text-[10px] font-extrabold py-0.5 rounded bg-amber-400 text-amber-950">
                        {role}
                      </div>
                    ) : undefined
                  }
                />
              );
            })}
          </div>
        </div>

        {/* Khung xem trước & Khắc Ấn */}
        <div className="lg:col-span-5 flex flex-col gap-3">
          <div className="p-3.5 rounded-xl bg-white/75 border-2 border-[#c89b44]">
            <div className="font-display font-extrabold text-base text-leather mb-2 flex items-center gap-1.5">
              <Sparkles size={16} className="text-amber-600" /> Trận Đồ Khắc Ấn
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2 rounded-lg bg-amber-50 border border-amber-300">
                <div className="text-[10px] uppercase font-bold text-ink-soft">1. Rồng Mẫu</div>
                <div className="font-display font-extrabold text-sm mt-0.5">{da ? da.name : 'Chưa chọn'}</div>
              </div>
              <div className="p-2 rounded-lg bg-sky-50 border border-sky-300">
                <div className="text-[10px] uppercase font-bold text-ink-soft">2. Rồng Truyền Ấn</div>
                <div className="font-display font-extrabold text-sm mt-0.5">{db ? db.name : 'Chưa chọn'}</div>
              </div>
            </div>

            {preview && (
              <div className={`mt-3 p-2.5 rounded-lg text-xs font-bold ${preview.valid ? 'bg-emerald-50 border border-emerald-400 text-emerald-950' : 'bg-red-50 border border-red-300 text-red-800'}`}>
                {preview.valid ? (
                  <>
                    <div>{preview.summary}</div>
                    {preview.resultImprint && (
                      <div className="mt-1 text-[11px] font-semibold text-emerald-800">
                        Hiệu ứng: {IMPRINT_INFO[preview.resultImprint].desc}
                      </div>
                    )}
                  </>
                ) : (
                  <div>{preview.reason}</div>
                )}
              </div>
            )}

            <GameButton
              color="gold"
              className="w-full mt-3 py-2.5 text-base"
              disabled={!preview?.valid || essence < BREED_ESSENCE_COST}
              onClick={doBreed}
            >
              Khắc Ấn Lai Tạo ({BREED_ESSENCE_COST} Tinh Hoa)
            </GameButton>

            {msg && <div className="mt-2.5 text-xs font-bold text-center text-emerald-900 bg-amber-100/80 rounded-lg p-2">{msg}</div>}
          </div>

          {result && (
            <div className="p-3 rounded-xl bg-amber-50/90 border-2 border-[#c89b44] flex items-center gap-3">
              <DragonCard species={SPECIES[result.speciesId]} dragon={result} />
              <div className="text-[#3d230e] text-xs space-y-1">
                <div className="font-display text-base font-extrabold text-amber-800">✦ Rồng Non Ra Đời!</div>
                <div>{result.name} đã nở trên Đảo Mây (hoặc cất trong Long Quật nếu đảo đầy).</div>
                <div className="text-emerald-800 font-bold">Cho ăn 3 Linh Quả để tiến hóa lên Adult!</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </GameModal>
  );
}
