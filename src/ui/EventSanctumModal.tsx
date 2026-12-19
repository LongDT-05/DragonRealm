import { useState } from 'react';
import { useGame, ownedLords } from '../store/gameStore';
import { VARIANT_SHARD_COST, emperorRequirement, variantRevealStage } from '../core/Sanctum';
import { ALL_SPECIES, LORD_IDS, SPECIES } from '../data/dragons';
import { UI_ASSETS } from '../renderer/assetLoader';
import { DragonCard, GameButton, GameModal } from './GameUI';

export function EventSanctumModal() {
  const {
    dragons, runes, essence, eventShards, pveFloor,
    setMode, awakenEmperor, redeemVariant, devPack,
  } = useGame();
  const [tab, setTab] = useState<'emperor' | 'variant'>('emperor');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const lords = ownedLords(dragons);
  const variants = ALL_SPECIES.filter((s) => s.tier === 'variant');
  const revealStage = variantRevealStage(eventShards);

  const doAwaken = (speciesId: string) => {
    const res = awakenEmperor(speciesId);
    setMsg(res.ok
      ? { ok: true, text: `✦ Đã thức tỉnh ${res.dragon?.name}! Long Đế đã giáng lâm Đảo Mây!` }
      : { ok: false, text: res.error ?? 'Chưa đủ điều kiện thức tỉnh.' });
  };

  const doRedeem = (speciesId: string) => {
    const res = redeemVariant(speciesId);
    setMsg(res.ok
      ? { ok: true, text: `✦ Đã triệu hồi Dị Long ${res.dragon?.name}!` }
      : { ok: false, text: res.error ?? 'Chưa đủ 100 Mảnh Sự Kiện.' });
  };

  return (
    <GameModal
      title="Thánh Điện Phong Ấn & Đền Sự Kiện"
      subtitle="Thức tỉnh Ngũ Đại Long Đế (Độc Bản 1/1) bằng Mảnh Cổ Ngữ · Đổi Dị Long Sự Kiện bằng 100 Mảnh Sự Kiện"
      onClose={() => setMode('island')}
    >
      {/* Thanh tài nguyên Thánh Điện */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 p-2.5 rounded-xl bg-[#163d36]/10 border border-[#c89b44]/50 text-xs font-bold">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-1"><img src={UI_ASSETS.resRune} alt="" className="w-6 h-6" /> Mảnh Cổ Ngữ: <b>{runes}</b></span>
          <span className="flex items-center gap-1"><img src={UI_ASSETS.resEventShard} alt="" className="w-6 h-6" /> Mảnh Sự Kiện: <b>{eventShards}/{VARIANT_SHARD_COST}</b></span>
          <span className="flex items-center gap-1"><img src={UI_ASSETS.resEssence} alt="" className="w-6 h-6" /> Tinh Hoa: <b>{Math.floor(essence)}</b></span>
          <span>Long Đế: <b className="text-amber-700">{lords.length}/5</b></span>
        </div>
        <div className="flex items-center gap-2">
          <GameButton color={tab === 'emperor' ? 'gold' : 'blue'} shape="pill" className="text-xs !py-1.5" onClick={() => setTab('emperor')}>
            5 Long Đế ({lords.length}/5)
          </GameButton>
          <GameButton color={tab === 'variant' ? 'gold' : 'jade'} shape="pill" className="text-xs !py-1.5" onClick={() => setTab('variant')}>
            Dị Long Sự Kiện
          </GameButton>
          <button
            type="button"
            className="btn-ink text-[11px] !py-1"
            title="Cấp nhanh tài nguyên để test thức tỉnh Long Đế & Dị Long"
            onClick={() => { devPack(); setMsg({ ok: true, text: 'Đã nạp gói Test (+3500 Tinh Hoa, +200 Cổ Ngữ, +100 Mảnh SK, +600 Long Ngọc).' }); }}
          >
            Gói Test
          </button>
        </div>
      </div>

      {msg && (
        <div className={`mb-3 p-2.5 rounded-xl text-xs font-extrabold text-center ${msg.ok ? 'bg-emerald-100 text-emerald-900 border border-emerald-400' : 'bg-red-100 text-red-900 border border-red-300'}`}>
          {msg.text}
        </div>
      )}

      {tab === 'emperor' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {LORD_IDS.map((id) => {
            const sp = SPECIES[id];
            const req = emperorRequirement(id)!;
            const owned = dragons.some((d) => d.speciesId === id);
            const can = !owned && runes >= req.runes && essence >= req.essence && pveFloor >= req.reqPveFloor;
            return (
              <DragonCard
                key={id}
                species={sp}
                footer={
                  <div className="space-y-1.5 text-[11px] text-[#3d230e]">
                    {sp.domain && (
                      <div className="bg-amber-100/90 border border-amber-400/60 rounded px-2 py-1 text-amber-950">
                        <b>✦ {sp.domain.name}:</b> {sp.domain.desc}
                      </div>
                    )}
                    <div className="text-[#5c3d20] text-[10px] font-bold">
                      Cần: {req.runes} Cổ Ngữ · {req.essence} Tinh Hoa · {req.milestoneLabel}
                    </div>
                    <GameButton
                      color={owned ? 'blue' : 'gold'}
                      className="w-full text-xs !py-1.5"
                      disabled={!can}
                      onClick={() => doAwaken(id)}
                    >
                      {owned ? '✓ Đã Quy Phục (1/1)' : 'Thức Tỉnh Long Đế'}
                    </GameButton>
                  </div>
                }
              />
            );
          })}
        </div>
      ) : (
        <div>
          <div className="mb-3 p-2.5 rounded-xl bg-amber-50/90 border-2 border-[#c89b44] text-[#3d230e] text-xs flex flex-wrap items-center justify-between gap-2 shadow-sm">
            <span>
              <b>Cơ chế Lộ Diện Dị Long (GDD v5.3):</b> 0–34 Mảnh (Bóng đen) → 35–69 Mảnh (Lộ mắt & sắc màu) → 70–100 Mảnh (Lộ toàn thân).
            </span>
            <span className="font-extrabold text-amber-800">Tiến độ hiện tại: {eventShards}/100 Mảnh</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {variants.map((sp) => {
              const owned = dragons.some((d) => d.speciesId === sp.id);
              const stage: 0 | 1 | 2 = owned ? 2 : revealStage;
              return (
                <DragonCard
                  key={sp.id}
                  species={sp}
                  revealStage={stage}
                  footer={
                    <div className="space-y-1.5 text-[11px] text-[#3d230e]">
                      {sp.passive && (
                        <div className="bg-emerald-100/85 border border-emerald-500/50 rounded px-2 py-1 text-emerald-950">
                          <b>✦ {sp.passive.name}:</b> {sp.passive.desc}
                        </div>
                      )}
                      <div className="text-[10px] text-[#6a4822] font-bold">
                        {stage === 0 ? 'Bóng mờ bí ẩn (gom 35 mảnh để hé lộ)' : stage === 1 ? 'Đang hé lộ hình hài (gom 70 mảnh)' : 'Đã lộ diện toàn thân!'}
                      </div>
                      <GameButton
                        color="jade"
                        className="w-full text-xs !py-1.5"
                        disabled={eventShards < VARIANT_SHARD_COST}
                        onClick={() => doRedeem(sp.id)}
                      >
                        Đổi Dị Long ({eventShards}/{VARIANT_SHARD_COST} Mảnh)
                      </GameButton>
                    </div>
                  }
                />
              );
            })}
          </div>
        </div>
      )}
    </GameModal>
  );
}
