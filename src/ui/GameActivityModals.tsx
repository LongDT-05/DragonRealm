// Bộ cửa sổ hoạt động GDD v5.3: Phụ Bản Tài Nguyên (4×6=24 ải + Sweep) & Boss Đợt,
// Long Quật (Kho Rồng), Mở Rộng Lãnh Thổ, Nhiệm Vụ / Điểm Danh / Quà Tân Thủ, Sự Kiện 14 Ngày & Thư/Giftcode.
import { useState } from 'react';
import { Star } from 'lucide-react';
import {
  KEY_GEM_PRICE, MAX_KEY_BUY_DAILY, maxIslandSlots, useGame,
} from '../store/gameStore';
import { SPECIES, getStats } from '../data/dragons';
import {
  ACTIVE_EVENT, DAILY_CHESTS, DAILY_QUESTS, DUNGEONS, MAX_DUNGEON_KEYS,
  NEWBIE_7DAYS, TERRITORIES, WEEKLY_CHECKIN, WORLD_BOSS_SLOTS,
  dragonLevelCapForFloor, type DungeonId, type TerritoryId,
} from '../data/progression';
import { UI_ASSETS } from '../renderer/assetLoader';
import { DragonCard, GameButton, GameModal } from './GameUI';

// ------------------------------------------------------------------ 1. PHỤ BẢN (4×6=24 ẢI) & BOSS ĐỢT
export function DungeonModal() {
  const {
    lordLevel, dungeonKeys, dungeonFreeLeft, dungeonStars, keysBoughtToday,
    worldBossAttemptsLeft, worldBossDamageToday,
    setMode, completeDungeonFloor, sweepDungeon, buyDungeonKey, fightWorldBoss,
  } = useGame();
  const [tab, setTab] = useState<'dungeon' | 'boss'>('dungeon');
  const [selectedDungeon, setSelectedDungeon] = useState<DungeonId>('linh_tuyen');
  const [msg, setMsg] = useState('');

  const cur = DUNGEONS.find((d) => d.id === selectedDungeon) ?? DUNGEONS[0];
  const freeLeft = dungeonFreeLeft[cur.id] ?? 0;

  return (
    <GameModal
      title="Phụ Bản Tài Nguyên & Boss Đợt Hằng Ngày"
      subtitle="4 Phụ Bản × 6 Tầng (24 ải) · Đạt 3★ mở Càn Quét 1 chạm · Boss Biển Mây 3 khung giờ/ngày"
      onClose={() => setMode('island')}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex gap-2">
          <GameButton color={tab === 'dungeon' ? 'gold' : 'blue'} shape="pill" className="text-xs !py-1.5" onClick={() => setTab('dungeon')}>
            4 Phụ Bản (24 Tầng)
          </GameButton>
          <GameButton color={tab === 'boss' ? 'gold' : 'red'} shape="pill" className="text-xs !py-1.5" onClick={() => setTab('boss')}>
            Boss Đợt ({worldBossAttemptsLeft}/3 lượt)
          </GameButton>
        </div>
        <div className="flex items-center gap-2 text-xs font-bold">
          <img src={UI_ASSETS.resKey} alt="" className="w-6 h-6" />
          <span>Chìa Bí Cảnh: <b>{dungeonKeys}/{MAX_DUNGEON_KEYS}</b></span>
          <GameButton
            color="jade"
            shape="pill"
            className="text-[11px] !py-1 !px-2.5"
            disabled={keysBoughtToday >= MAX_KEY_BUY_DAILY}
            onClick={() => {
              const r = buyDungeonKey();
              setMsg(r.ok ? 'Đã mua +1 Chìa Khóa Bí Cảnh!' : (r.error ?? ''));
            }}
          >
            +1 Chìa ({KEY_GEM_PRICE} Ngọc)
          </GameButton>
        </div>
      </div>

      {msg && <div className="mb-3 p-2 rounded-xl bg-amber-100 border border-amber-400 text-xs font-extrabold text-amber-950 text-center">{msg}</div>}

      {tab === 'dungeon' ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {DUNGEONS.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setSelectedDungeon(d.id)}
                className={`p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer ${selectedDungeon === d.id ? 'bg-[#1a4a40] text-amber-100 border-amber-400 shadow-md' : 'bg-white/75 border-leather/30 hover:bg-white'}`}
              >
                <div className="font-display font-extrabold text-sm">{d.name}</div>
                <div className="text-[11px] opacity-85 mt-0.5">{d.rewardSummary}</div>
                <div className="text-[10px] font-bold mt-1 text-amber-500">Miễn phí: {dungeonFreeLeft[d.id] ?? 0}/2</div>
              </button>
            ))}
          </div>

          <div className="p-3 rounded-xl bg-white/80 border border-leather/30 text-xs">
            <b>{cur.name}:</b> {cur.ruleDesc} · <span className="text-amber-800 font-bold">{cur.priorityTip}</span> · Lượt miễn phí hôm nay: <b>{freeLeft}/2</b>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {cur.floors.map((f) => {
              const stars = dungeonStars[`${cur.id}_${f.floor}`] ?? 0;
              const unlocked = lordLevel >= f.reqLordLv;
              return (
                <div key={f.floor} className={`p-3 rounded-xl border-2 ${unlocked ? 'bg-white/85 border-[#c89b44]' : 'bg-black/10 border-black/15 opacity-70'}`}>
                  <div className="flex items-center justify-between">
                    <span className="font-display font-extrabold text-sm text-leather">Tầng {f.floor}</span>
                    <div className="flex gap-0.5">
                      {[1, 2, 3].map((k) => <Star key={k} size={14} className={k <= stars ? 'text-amber-500 fill-amber-400' : 'text-black/20'} />)}
                    </div>
                  </div>
                  <div className="text-[11px] text-ink-soft mt-1">
                    Mở ở Lv.{f.reqLordLv} · +{f.essence} Tinh Hoa · +{f.fruit} Quả · +{f.lordXp} XP
                  </div>
                  {stars === 0 && (
                    <div className="text-[10px] font-bold text-indigo-700 mt-0.5">✦ First-Clear: +{f.firstClearGems} Long Ngọc</div>
                  )}
                  <div className="flex gap-1.5 mt-2.5">
                    <GameButton
                      color="blue"
                      className="flex-1 text-xs !py-1.5"
                      disabled={!unlocked}
                      onClick={() => {
                        const r = completeDungeonFloor(cur.id, f.floor, 3);
                        setMsg(r.ok ? `★ Vượt Tầng ${f.floor} (3★)! ${r.rewardText}` : (r.error ?? ''));
                      }}
                    >
                      Khiêu Chiến
                    </GameButton>
                    <GameButton
                      color="gold"
                      className="flex-1 text-xs !py-1.5"
                      disabled={!unlocked || stars < 3}
                      onClick={() => {
                        const r = sweepDungeon(cur.id, f.floor);
                        setMsg(r.ok ? `⚡ Càn Quét Tầng ${f.floor}! ${r.rewardText}` : (r.error ?? ''));
                      }}
                    >
                      Càn Quét
                    </GameButton>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="p-3 rounded-xl bg-amber-50/90 border-2 border-[#c89b44] text-[#3d230e] text-xs flex flex-wrap justify-between gap-2 shadow-sm">
            <span>Lượt Boss Đợt còn lại hôm nay: <b className="text-amber-800">{worldBossAttemptsLeft}/3</b></span>
            <span>Tổng sát thương hôm nay: <b className="text-emerald-800">{worldBossDamageToday.toLocaleString()}</b></span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {WORLD_BOSS_SLOTS.map((slot) => (
              <div key={slot.id} className="p-3.5 rounded-xl bg-white/85 border-2 border-[#c89b44] flex flex-col justify-between gap-2">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-display font-extrabold text-base text-leather">{slot.label}</span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">{slot.timeRange}</span>
                  </div>
                  <div className="font-display font-extrabold text-sm text-red-800 mt-1">{slot.bossName}</div>
                  <p className="text-xs text-ink-soft mt-1">{slot.desc}</p>
                </div>
                <GameButton
                  color="red"
                  className="w-full text-xs !py-2"
                  disabled={worldBossAttemptsLeft <= 0}
                  onClick={() => {
                    const r = fightWorldBoss(slot.id);
                    setMsg(r.ok ? (r.rewardText ?? '') : (r.error ?? ''));
                  }}
                >
                  Xuất Kích Boss Đợt (90s)
                </GameButton>
              </div>
            ))}
          </div>
        </div>
      )}
    </GameModal>
  );
}

// ------------------------------------------------------------------ 2. LONG QUẬT (KHO RỒNG)
export function StorageModal() {
  const {
    dragons, unlockedTerritories, pveFloor, essence, fruit,
    setMode, toggleDeployDragon, feedDragon, levelUpDragon,
  } = useGame();
  const [msg, setMsg] = useState('');
  const cap = maxIslandSlots(unlockedTerritories);
  const deployedCount = dragons.filter((d) => d.deployed).length;
  const lvCap = dragonLevelCapForFloor(pveFloor);

  return (
    <GameModal
      title="Long Quật — Kho Rồng"
      subtitle={`Đang thả trên Đảo Mây: ${deployedCount}/${cap} rồng · Trần cấp độ hiện tại: Lv.${lvCap} (rồng trong kho vẫn đánh trận bình thường)`}
      onClose={() => setMode('island')}
    >
      {msg && <div className="mb-3 p-2 rounded-xl bg-amber-100 border border-amber-400 text-xs font-extrabold text-center text-amber-950">{msg}</div>}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {dragons.map((d) => {
          const sp = SPECIES[d.speciesId];
          const st = getStats(d);
          const upCost = 50 * d.level;
          return (
            <DragonCard
              key={d.uid}
              species={sp}
              dragon={d}
              footer={
                <div className="space-y-1.5 text-[10px] text-[#3d230e]">
                  <div className="flex justify-between px-1 font-bold text-[#5a3b1e]">
                    <span>HP {st.hp}</span>
                    <span>ATK {st.atk}</span>
                    <span>No {d.satiety ?? 100}%</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <GameButton
                      color="jade"
                      className="text-[10px] !px-1.5 !py-1"
                      disabled={fruit < 1}
                      onClick={() => {
                        const r = feedDragon(d.uid);
                        setMsg(r.ok ? (r.evolved ? `✦ ${d.name} đã tiến hóa lên Adult!` : `Đã cho ${d.name} ăn 1 Linh Quả!`) : (r.error ?? ''));
                      }}
                    >
                      Cho ăn (1🍑)
                    </GameButton>
                    <GameButton
                      color="gold"
                      className="text-[10px] !px-1.5 !py-1"
                      disabled={d.level >= lvCap || essence < upCost}
                      onClick={() => {
                        const r = levelUpDragon(d.uid);
                        setMsg(r.ok ? `✦ ${d.name} đã lên cấp ${d.level + 1}!` : (r.error ?? ''));
                      }}
                    >
                      Lv+ ({upCost})
                    </GameButton>
                  </div>
                  <GameButton
                    color={d.deployed ? 'blue' : 'red'}
                    shape="pill"
                    className="w-full text-[10px] !py-1"
                    onClick={() => {
                      const r = toggleDeployDragon(d.uid);
                      setMsg(r.ok ? (d.deployed ? `Đã cất ${d.name} vào Long Quật.` : `Đã thả ${d.name} ra Đảo Mây!`) : (r.error ?? ''));
                    }}
                  >
                    {d.deployed ? 'Đang trên Đảo (Cất)' : 'Trong Kho (Thả ra Đảo)'}
                  </GameButton>
                </div>
              }
            />
          );
        })}
      </div>
    </GameModal>
  );
}

// ------------------------------------------------------------------ 3. MỞ RỘNG LÃNH THỔ
export function TerritoryModal() {
  const { lordLevel, pveFloor, essence, unlockedTerritories, setMode, unlockTerritory } = useGame();
  const [msg, setMsg] = useState('');

  return (
    <GameModal
      title="Mở Rộng Lãnh Thổ Quần Đảo Mây"
      subtitle="Phá Bia Phong Ấn để xua tan sương mù, sáng cầu đá bay & mở rộng sức chứa rồng trên Đảo Mây"
      onClose={() => setMode('island')}
      maxWidth="max-w-3xl"
    >
      {msg && <div className="mb-3 p-2.5 rounded-xl bg-emerald-100 border border-emerald-400 text-xs font-extrabold text-emerald-950 text-center">{msg}</div>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(['sanctuary', 'meadow'] as TerritoryId[]).map((id) => {
          const def = TERRITORIES[id];
          const done = unlockedTerritories[id];
          const okLv = lordLevel >= def.reqLordLv;
          const okBoss = pveFloor >= def.reqPveFloor;
          const okEss = essence >= def.costEssence;
          return (
            <div key={id} className="p-4 rounded-2xl bg-white/85 border-2 border-[#c89b44] flex flex-col justify-between gap-3">
              <div>
                <div className="font-display text-lg font-extrabold text-leather">{def.name}</div>
                <div className="text-xs font-bold text-amber-800">{def.subtitle}</div>
                <p className="text-xs text-ink-soft mt-1.5">{def.desc}</p>
                <ul className="mt-3 space-y-1 text-xs font-bold">
                  <li className={okLv ? 'text-emerald-700' : 'text-red-700'}>
                    {okLv ? '✓' : '✕'} Lv Long Chủ ≥ {def.reqLordLv} (hiện Lv.{lordLevel})
                  </li>
                  <li className={okBoss ? 'text-emerald-700' : 'text-red-700'}>
                    {okBoss ? '✓' : '✕'} Vượt {def.reqBossName}
                  </li>
                  <li className={okEss ? 'text-emerald-700' : 'text-red-700'}>
                    {okEss ? '✓' : '✕'} Tinh Hoa: {Math.floor(essence)}/{def.costEssence}
                  </li>
                </ul>
              </div>
              <GameButton
                color={done ? 'blue' : 'gold'}
                className="w-full py-2 text-sm"
                disabled={done || !(okLv && okBoss && okEss)}
                onClick={() => {
                  const r = unlockTerritory(id);
                  setMsg(r.ok ? `✦ Đã phá Bia Phong Ấn! ${def.name} đã xua tan mây mù (+${def.bonusSlots} ô rồng)!` : (r.error ?? ''));
                }}
              >
                {done ? '✓ Đã Khai Mở' : `Phá Bia Phong Ấn (${def.costEssence} Tinh Hoa)`}
              </GameButton>
            </div>
          );
        })}
      </div>
    </GameModal>
  );
}

// ------------------------------------------------------------------ 4. NHIỆM VỤ HẰNG NGÀY, ĐIỂM DANH 7 NGÀY & QUÀ TÂN THỦ
export function DailyModal() {
  const {
    weeklyCheckinDay, weeklyCheckedToday, newbieClaimedDays,
    dailyProgress, dailyChestsClaimed,
    setMode, claimWeeklyCheckin, claimNewbieDay, claimDailyChest,
  } = useGame();
  const [tab, setTab] = useState<'daily' | 'checkin' | 'newbie'>('daily');
  const [msg, setMsg] = useState('');

  const totalPts = DAILY_QUESTS.reduce((sum, q) => sum + ((dailyProgress[q.id] ?? 0) >= q.target ? q.points : 0), 0);

  return (
    <GameModal
      title="Nhiệm Vụ Hằng Ngày & Điểm Danh"
      subtitle="Điểm danh 7 ngày lặp lại · Quà Tân Thủ 7 Ngày · 3 Mốc Rương Năng Động (40 / 70 / 100 điểm)"
      onClose={() => setMode('island')}
      maxWidth="max-w-4xl"
    >
      <div className="flex flex-wrap gap-2 mb-3">
        <GameButton color={tab === 'daily' ? 'gold' : 'jade'} shape="pill" className="text-xs !py-1.5" onClick={() => setTab('daily')}>
          Nhiệm Vụ ({totalPts}/100đ)
        </GameButton>
        <GameButton color={tab === 'checkin' ? 'gold' : 'blue'} shape="pill" className="text-xs !py-1.5" onClick={() => setTab('checkin')}>
          Điểm Danh 7 Ngày {!weeklyCheckedToday ? '•' : ''}
        </GameButton>
        <GameButton color={tab === 'newbie' ? 'gold' : 'red'} shape="pill" className="text-xs !py-1.5" onClick={() => setTab('newbie')}>
          Quà Tân Thủ ({newbieClaimedDays.length}/7)
        </GameButton>
      </div>

      {msg && <div className="mb-3 p-2 rounded-xl bg-emerald-100 border border-emerald-400 text-xs font-extrabold text-emerald-950 text-center">{msg}</div>}

      {tab === 'daily' && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2.5">
            {DAILY_CHESTS.map((c) => {
              const claimed = dailyChestsClaimed.includes(c.points);
              const ready = totalPts >= c.points && !claimed;
              return (
                <div key={c.points} className="p-2.5 rounded-xl bg-white/85 border-2 border-[#c89b44] text-center">
                  <div className="font-display font-extrabold text-sm text-leather">Rương {c.points}đ</div>
                  <div className="text-[11px] text-ink-soft mt-0.5">{c.reward.label}</div>
                  <GameButton
                    color={claimed ? 'blue' : 'gold'}
                    className="w-full mt-2 text-xs !py-1"
                    disabled={!ready}
                    onClick={() => {
                      const r = claimDailyChest(c.points);
                      setMsg(r.ok ? `✦ Đã mở Rương ${c.points}đ: ${r.label}` : (r.error ?? ''));
                    }}
                  >
                    {claimed ? '✓ Đã nhận' : 'Mở Rương'}
                  </GameButton>
                </div>
              );
            })}
          </div>
          <div className="space-y-1.5">
            {DAILY_QUESTS.map((q) => {
              const prog = dailyProgress[q.id] ?? 0;
              const done = prog >= q.target;
              return (
                <div key={q.id} className="p-2.5 rounded-xl bg-white/80 border border-leather/25 flex items-center justify-between text-xs">
                  <span className="font-bold">{q.title}</span>
                  <span className={`font-extrabold px-2 py-0.5 rounded-full ${done ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>
                    {prog}/{q.target} (+{q.points}đ)
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'checkin' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {WEEKLY_CHECKIN.map((r, idx) => {
              const isCur = idx === weeklyCheckinDay && !weeklyCheckedToday;
              const past = idx < weeklyCheckinDay;
              return (
                <div key={idx} className={`p-3 rounded-xl border-2 text-center ${isCur ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-300' : 'bg-white/80 border-leather/25'}`}>
                  <div className="font-display font-extrabold text-sm text-leather">Ngày {idx + 1}</div>
                  <div className="text-xs font-bold mt-1">{r.label}</div>
                  {past && <div className="text-[10px] text-emerald-700 font-extrabold mt-1">✓ Đã nhận</div>}
                </div>
              );
            })}
          </div>
          <GameButton
            color="gold"
            className="w-full py-2.5 text-base"
            disabled={weeklyCheckedToday}
            onClick={() => {
              const r = claimWeeklyCheckin();
              setMsg(r.ok ? `✦ Điểm danh thành công! Nhận: ${r.label}` : (r.error ?? ''));
            }}
          >
            {weeklyCheckedToday ? '✓ Đã Điểm Danh Hôm Nay' : `Điểm Danh Ngày ${weeklyCheckinDay + 1}`}
          </GameButton>
        </div>
      )}

      {tab === 'newbie' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {NEWBIE_7DAYS.map((r, idx) => {
            const claimed = newbieClaimedDays.includes(idx);
            return (
              <div key={idx} className="p-3 rounded-xl bg-white/85 border-2 border-[#c89b44] text-center flex flex-col justify-between">
                <div>
                  <div className="font-display font-extrabold text-sm text-leather">Ngày {idx + 1}</div>
                  <div className="text-xs font-bold mt-1">{r.label}</div>
                </div>
                <GameButton
                  color={claimed ? 'blue' : 'jade'}
                  className="w-full mt-2 text-xs !py-1"
                  disabled={claimed}
                  onClick={() => {
                    const res = claimNewbieDay(idx);
                    setMsg(res.ok ? `✦ Nhận Quà Tân Thủ Ngày ${idx + 1}: ${res.label}` : (res.error ?? ''));
                  }}
                >
                  {claimed ? '✓ Đã nhận' : 'Nhận Quà'}
                </GameButton>
              </div>
            );
          })}
        </div>
      )}
    </GameModal>
  );
}

// ------------------------------------------------------------------ 5. SỰ KIỆN TỔNG 14 NGÀY
export function EventModal() {
  const { eventCoins, eventShards, gems, eventShopBoughtShards, setMode, buyEventShardsWithCoins, buyEventShardsWithGems } = useGame();
  const [msg, setMsg] = useState('');
  const featured = SPECIES[ACTIVE_EVENT.featuredVariantId];

  return (
    <GameModal
      title={`Sự Kiện Tổng 14 Ngày — ${ACTIVE_EVENT.name}`}
      subtitle="Ngoại Truyện Dị Văn Long Giới · Shop Xu Sự Kiện · Không Gacha — 100 Mảnh đổi chắc chắn Dị Long"
      onClose={() => setMode('island')}
      maxWidth="max-w-4xl"
    >
      <div className="p-3 rounded-xl bg-amber-50/90 border-2 border-[#c89b44] text-[#3d230e] text-xs mb-3 space-y-1 shadow-sm">
        <div className="font-display text-sm font-extrabold text-amber-900">✦ {ACTIVE_EVENT.metaLaw}</div>
        <p className="italic text-[#5c3d20]">{ACTIVE_EVENT.lore}</p>
        <div className="flex flex-wrap gap-4 pt-1 font-bold">
          <span>❄️ {ACTIVE_EVENT.coinName}: <b className="text-sky-800">{eventCoins}</b></span>
          <span>🌈 Mảnh Sự Kiện: <b className="text-amber-800">{eventShards}/100</b> (Đã đổi bằng Xu: {eventShopBoughtShards}/35)</span>
          <span>💎 Long Ngọc: <b className="text-rose-700">{gems}</b></span>
        </div>
      </div>

      {msg && <div className="mb-3 p-2 rounded-xl bg-amber-100 border border-amber-400 text-xs font-extrabold text-center text-amber-950">{msg}</div>}

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        <div className="md:col-span-4">
          <DragonCard species={featured} revealStage={eventShards >= 70 ? 2 : eventShards >= 35 ? 1 : 0} />
        </div>
        <div className="md:col-span-8 space-y-2.5">
          <div className="p-3 rounded-xl bg-white/85 border-2 border-[#c89b44] flex items-center justify-between gap-2">
            <div className="text-xs">
              <div className="font-display font-extrabold text-sm text-leather">Đổi 5 Mảnh Sự Kiện (Shop Xu)</div>
              <div className="text-ink-soft">Tốn 100 {ACTIVE_EVENT.coinName} · Trần 35 mảnh/kỳ cho dân cày chay</div>
            </div>
            <GameButton color="jade" className="text-xs !py-1.5 shrink-0" onClick={() => {
              const r = buyEventShardsWithCoins(5);
              setMsg(r.ok ? '✦ Đã đổi +5 Mảnh Sự Kiện!' : (r.error ?? ''));
            }}>
              Đổi (100 Xu)
            </GameButton>
          </div>
          <div className="p-3 rounded-xl bg-white/85 border-2 border-[#c89b44] flex items-center justify-between gap-2">
            <div className="text-xs">
              <div className="font-display font-extrabold text-sm text-leather">Gói 15 Mảnh Sự Kiện (Long Ngọc)</div>
              <div className="text-ink-soft">Sở hữu sớm Dị Long — Giá chuẩn GDD v5.3: 300 Long Ngọc</div>
            </div>
            <GameButton color="gold" className="text-xs !py-1.5 shrink-0" onClick={() => {
              const r = buyEventShardsWithGems(15);
              setMsg(r.ok ? '✦ Đã mua +15 Mảnh Sự Kiện!' : (r.error ?? ''));
            }}>
              300 Ngọc
            </GameButton>
          </div>
          <div className="p-3 rounded-xl bg-white/85 border-2 border-[#c89b44] flex items-center justify-between gap-2">
            <div className="text-xs">
              <div className="font-display font-extrabold text-sm text-leather">Gói 65 Mảnh Sự Kiện (Trần Sự Kiện)</div>
              <div className="text-ink-soft">Kết hợp 35 mảnh cày chay = 100 mảnh nhận ngay Dị Long</div>
            </div>
            <GameButton color="red" className="text-xs !py-1.5 shrink-0" onClick={() => {
              const r = buyEventShardsWithGems(65);
              setMsg(r.ok ? '✦ Đã mua +65 Mảnh Sự Kiện!' : (r.error ?? ''));
            }}>
              1.200 Ngọc
            </GameButton>
          </div>
          <GameButton color="blue" className="w-full py-2 text-sm" onClick={() => setMode('sanctum')}>
            Mở Đền Sự Kiện để Đổi Dị Long ({eventShards}/100 Mảnh)
          </GameButton>
        </div>
      </div>
    </GameModal>
  );
}

// ------------------------------------------------------------------ 6. THƯ & GIFTCODE
export function MailModal() {
  const { redeemedCodes, setMode, redeemGiftcode } = useGame();
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = () => {
    const r = redeemGiftcode(code);
    setMsg({ ok: r.ok, text: r.ok ? `✦ ${r.label}` : (r.error ?? 'Lỗi nhập mã.') });
    if (r.ok) setCode('');
  };

  return (
    <GameModal
      title="Hộp Thư & Giftcode Long Giới"
      subtitle="Nhập mã Giftcode Admin nhận Long Ngọc, Tinh Hoa, Linh Quả & Chìa Khóa Bí Cảnh"
      onClose={() => setMode('island')}
      maxWidth="max-w-xl"
    >
      <div className="p-4 rounded-xl bg-white/85 border-2 border-[#c89b44] space-y-3">
        <div className="text-xs text-ink-soft">
          Mã Giftcode thử nghiệm sẵn có: <b className="text-amber-800">LONGJOI2026</b>, <b className="text-amber-800">NGULONG53</b>, <b className="text-amber-800">TANTHU</b>
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Nhập mã Giftcode (VD: LONGJOI2026)..."
            className="flex-1 px-3 py-2 rounded-xl border-2 border-leather/40 bg-white font-display font-bold text-sm uppercase outline-none focus:border-amber-500"
          />
          <GameButton color="gold" className="text-sm !px-5" onClick={submit}>
            Nhận Quà
          </GameButton>
        </div>
        {msg && (
          <div className={`p-2.5 rounded-lg text-xs font-extrabold ${msg.ok ? 'bg-emerald-100 text-emerald-900' : 'bg-red-100 text-red-900'}`}>
            {msg.text}
          </div>
        )}
        {redeemedCodes.length > 0 && (
          <div className="text-[11px] text-ink-soft">
            Mã đã dùng: <b>{redeemedCodes.join(', ')}</b>
          </div>
        )}
      </div>
    </GameModal>
  );
}
