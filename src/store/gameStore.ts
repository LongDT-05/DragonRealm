import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';
import {
  ELEMENTS, LORD_IDS, SPECIES, TIER_INFO, makeDragon, newUid,
  type DragonInstance, type Element, type GrowthStage,
} from '../data/dragons';
import {
  DAILY_CHESTS, DAILY_QUESTS, DUNGEONS, DUNGEON_FREE_DAILY, MAX_DUNGEON_KEYS,
  NEWBIE_7DAYS, PVE_STAGES, TERRITORIES, WEEKLY_CHECKIN, WORLD_BOSS_SLOTS,
  dragonLevelCapForFloor, type DailyQuestDef, type DungeonId, type TerritoryId,
} from '../data/progression';
import { VARIANT_SHARD_COST, emperorRequirement } from '../core/Sanctum';
import { BREED_ESSENCE_COST, createImprintDragon, previewImprintBreed } from '../core/Breeding';

export const SAVE_VERSION = 'dragon_realm_v53';
export const SAVE_STORAGE_KEY = 'long-gioi-dragon-realm-save-v53';
const LEGACY_KEYS = [
  'skyforge-save-v1', 'skyforge-save-v2', 'ngu-long-khoi-nguyen-save-v1',
  'ngu-long-khoi-nguyen-save', 'long-gioi-dragon-realm-save',
];

export type Weather = 'sunny' | 'moon' | 'storm';
export type CosmicWeather = 'nebula' | 'meteor' | 'solar_storm';
export type IslandId = 'main' | 'meadow' | 'sanctuary';
export const ISLAND_META: Record<IslandId, { name: string; shortName: string; desc: string }> = {
  main: { name: 'Đảo Mây Khởi Nguyên', shortName: 'Đảo Chính', desc: 'Quần đảo trung tâm với 5 Kỳ Quan Ngũ Hành, Đài Lai Tạo & Cổng Thế Giới' },
  meadow: { name: 'Đảo Bốn Mùa', shortName: 'Bốn Mùa', desc: 'Thảo nguyên Xuân-Hạ-Thu-Đông với hoa anh đào, lá phong đỏ & sen pha lê băng' },
  sanctuary: { name: 'Đảo Thánh Điện', shortName: 'Thánh Điện', desc: 'Thánh địa Ngũ Đế với 5 trụ nguyên tố cổ ngữ và sân đá rồng vàng' },
};
export type Mode =
  | 'island' | 'alchemy' | 'sanctum' | 'pve' | 'pvp'
  | 'dungeon' | 'storage' | 'expand' | 'daily' | 'event' | 'mail' | 'chronicle';
export type Variant = 'explore' | 'boss' | 'portal' | 'ranked';

export const WEATHER_INFO: Record<Weather, { name: string; desc: string }> = {
  sunny: { name: 'Ngày Nắng', desc: 'Ánh sáng ban ngày tự nhiên, mây trôi êm ả trên Đảo Mây' },
  moon: { name: 'Đêm Trăng', desc: 'Ánh trăng bạc dịu mát, đom đóm phát sáng' },
  storm: { name: 'Mưa Bão', desc: 'Mây giông, mưa rơi và tia chớp trên biển mây' },
};

export const COSMIC_WEATHER_INFO: Record<CosmicWeather, { name: string; desc: string }> = {
  nebula: { name: 'Tinh Vân Tĩnh Lặng', desc: 'Tinh vân uốn lượn mềm mại, bụi sao lấp lánh' },
  meteor: { name: 'Mưa Sao Băng', desc: 'Sao băng rực sáng bay chéo bầu trời' },
  solar_storm: { name: 'Bão Từ Vũ Trụ', desc: 'Cực quang ngọc lục bảo & tia sét năng lượng tím' },
};

export const FEED_FRUIT_COST = 1;
export const KEY_GEM_PRICE = 30;
export const MAX_KEY_BUY_DAILY = 2;

const GIFTCODES: Record<string, { label: string; gems?: number; essence?: number; fruit?: number; keys?: number; eventShards?: number; runes?: number }> = {
  LONGJOI2026: { label: 'Quà Ra Mắt Long Giới: 200 Long Ngọc + 500 Tinh Hoa + 2 Chìa', gems: 200, essence: 500, keys: 2 },
  NGULONG53: { label: 'Quà Ngũ Long v5.3: 150 Long Ngọc + 20 Mảnh SK + 15 Linh Quả', gems: 150, eventShards: 20, fruit: 15 },
  TANTHU: { label: 'Quà Tân Thủ: 300 Tinh Hoa + 10 Linh Quả + 100 Long Ngọc', essence: 300, fruit: 10, gems: 100 },
};

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

export function lordXpForNext(lv: number) {
  return 100 + (lv - 1) * 65;
}

function isValidPersistedPayload(raw: string): boolean {
  try {
    const parsed = JSON.parse(raw);
    const st = parsed?.state;
    if (!st || st.saveVersion !== SAVE_VERSION) return false;
    if (!Array.isArray(st.dragons) || st.dragons.length === 0) return false;
    return st.dragons.every((d: DragonInstance) => d && typeof d.speciesId === 'string' && Boolean(SPECIES[d.speciesId]));
  } catch {
    return false;
  }
}

const safeLocalStorage: StateStorage = {
  getItem(name) {
    try {
      for (const oldKey of LEGACY_KEYS) {
        if (localStorage.getItem(oldKey) !== null) localStorage.removeItem(oldKey);
      }
      const raw = localStorage.getItem(name);
      if (!raw) return null;
      if (!isValidPersistedPayload(raw)) {
        localStorage.removeItem(name);
        return null;
      }
      return raw;
    } catch {
      return null;
    }
  },
  setItem(name, value) {
    try { localStorage.setItem(name, value); } catch { /* ignore */ }
  },
  removeItem(name) {
    try { localStorage.removeItem(name); } catch { /* ignore */ }
  },
};

export interface BattleReward {
  essence: number;
  fruit: number;
  runes: number;
  gems: number;
  eventCoins: number;
  lordXp: number;
  starsEarned?: number;
  rankDelta?: number;
  nextFloor?: number;
}

interface GameState {
  saveVersion: string;
  hydrated: boolean;
  setHydrated: () => void;

  // Hồ sơ Long Chủ
  playerName: string;
  lordLevel: number;
  lordXp: number;

  // 5 Tài nguyên chính + Chìa Khóa Bí Cảnh + Xu Sự Kiện
  essence: number;
  fruit: number;
  gems: number;
  runes: number;
  eventShards: number;
  dungeonKeys: number;
  eventCoins: number;

  // Rồng & Lãnh thổ
  dragons: DragonInstance[];
  unlockedTerritories: Record<TerritoryId, boolean>;
  activeIslandId: IslandId;
  dragonIslandMap: Record<string, IslandId>;
  weather: Weather;
  cosmicWeather: CosmicWeather;
  mode: Mode;

  // Chiến đấu, Phụ bản & Boss Đợt
  pveFloor: number;
  stageStars: Record<number, number>;
  dungeonStars: Record<string, number>;
  dungeonFreeLeft: Record<DungeonId, number>;
  keysBoughtToday: number;
  worldBossAttemptsLeft: number;
  worldBossDamageToday: number;
  pvpPoints: number;
  pvpWins: number;
  pvpLosses: number;
  defenseSquad: string[];
  battles: { won: number; lost: number };

  // Điểm danh, Quà Tân Thủ, Daily Quests, Giftcode
  lastResetDate: string;
  weeklyCheckinDay: number; // 0..6
  weeklyCheckedToday: boolean;
  newbieClaimedDays: number[];
  dailyProgress: Record<DailyQuestDef['id'], number>;
  dailyChestsClaimed: number[];
  redeemedCodes: string[];
  eventShopBoughtShards: number;
  activeDungeonBattle: { dungeonId: DungeonId; floor: number } | null;

  // Actions
  setMode: (m: Mode) => void;
  setActiveIsland: (id: IslandId) => void;
  assignDragonToIsland: (uid: string, islandId: IslandId) => { ok: boolean; error?: string };
  setWeather: (w: Weather) => void;
  cycleWeather: () => void;
  setCosmicWeather: (cw: CosmicWeather) => void;
  cycleCosmicWeather: () => void;
  checkDailyReset: () => void;
  addEssence: (n: number) => void;
  addLordXp: (xp: number) => void;

  // Rồng & Đảo
  addDragon: (d: DragonInstance) => boolean;
  toggleDragonStage: (uid: string) => void;
  toggleDeployDragon: (uid: string) => { ok: boolean; error?: string };
  feedDragon: (uid: string) => { ok: boolean; evolved?: boolean; error?: string };
  levelUpDragon: (uid: string) => { ok: boolean; error?: string };
  breedImprint: (templateUid: string, imprintUid: string) => { ok: boolean; dragon?: DragonInstance; error?: string };
  unlockTerritory: (id: TerritoryId) => { ok: boolean; error?: string };

  // Thánh Điện & Sự Kiện
  awakenEmperor: (speciesId: string) => { ok: boolean; dragon?: DragonInstance; error?: string };
  redeemVariant: (speciesId: string) => { ok: boolean; dragon?: DragonInstance; error?: string };
  buyEventShardsWithCoins: (count: number) => { ok: boolean; error?: string };
  buyEventShardsWithGems: (pack: 15 | 65) => { ok: boolean; error?: string };
  buyDungeonKey: () => { ok: boolean; error?: string };

  // Phụ Bản & Boss Đợt
  sweepDungeon: (dungeonId: DungeonId, floor: number) => { ok: boolean; rewardText?: string; error?: string };
  completeDungeonFloor: (dungeonId: DungeonId, floor: number, stars: number) => { ok: boolean; rewardText?: string; error?: string };
  fightWorldBoss: (slotId: 'noon' | 'afternoon' | 'evening') => { ok: boolean; damage?: number; rewardText?: string; error?: string };

  // Điểm danh, Quà Tân Thủ, Daily, Giftcode
  claimWeeklyCheckin: () => { ok: boolean; label?: string; error?: string };
  claimNewbieDay: (dayIdx: number) => { ok: boolean; label?: string; error?: string };
  claimDailyChest: (points: number) => { ok: boolean; label?: string; error?: string };
  redeemGiftcode: (code: string) => { ok: boolean; label?: string; error?: string };
  bumpDaily: (questId: DailyQuestDef['id'], amount?: number) => void;

  setDefenseSquad: (uids: string[]) => void;
  grantBattle: (
    win: boolean,
    uids: string[],
    mode: 'pve' | 'pvp',
    variant: Variant,
    meta?: { stageId?: number; noDeaths?: boolean; glyphCasts?: number; durationSec?: number },
  ) => BattleReward;
  devPack: () => void;
  exportSave: () => string;
  importSave: (json: string) => { ok: boolean; error?: string };
  resetSave: () => void;
}

export const ownedLords = (list: DragonInstance[]) => LORD_IDS.filter((id) => list.some((d) => d.speciesId === id));
export const ownsAllLords = (list: DragonInstance[]) => ownedLords(list).length === LORD_IDS.length;
export const maxIslandSlots = (unlocked: Record<TerritoryId, boolean>) =>
  6 + (unlocked.sanctuary ? TERRITORIES.sanctuary.bonusSlots : 0) + (unlocked.meadow ? TERRITORIES.meadow.bonusSlots : 0);

const initial = () => {
  // Khởi đầu thân thiện theo GDD v5.3: đủ 5 Nguyên Long để trải nghiệm ngay Đảo Mây & Combat Glyph Link
  const starters = [
    makeDragon('thuy_co_ban', 'Thủy Long', 1, 'adult', undefined, true),
    makeDragon('moc_co_ban', 'Mộc Long', 1, 'adult', undefined, true),
    makeDragon('hoa_co_ban', 'Hỏa Long', 1, 'adult', undefined, true),
    makeDragon('tho_co_ban', 'Thổ Long', 1, 'adult', undefined, true),
    makeDragon('kim_co_ban', 'Kim Long', 1, 'adult', undefined, true),
  ];
  return {
    saveVersion: SAVE_VERSION,
    playerName: 'Long Chủ',
    lordLevel: 4,
    lordXp: 25,
    essence: 420,
    fruit: 28,
    gems: 150,
    runes: 25,
    eventShards: 20,
    dungeonKeys: 5,
    eventCoins: 60,
    dragons: starters,
    unlockedTerritories: { sanctuary: false, meadow: false } as Record<TerritoryId, boolean>,
    activeIslandId: 'main' as IslandId,
    dragonIslandMap: {} as Record<string, IslandId>,
    weather: 'sunny' as Weather,
    cosmicWeather: 'nebula' as CosmicWeather,
    pveFloor: 1,
    stageStars: {} as Record<number, number>,
    dungeonStars: {} as Record<string, number>,
    dungeonFreeLeft: {
      linh_tuyen: DUNGEON_FREE_DAILY,
      vuon_qua: DUNGEON_FREE_DAILY,
      hem_nui: DUNGEON_FREE_DAILY,
      mach_ngu_hanh: DUNGEON_FREE_DAILY,
    } as Record<DungeonId, number>,
    keysBoughtToday: 0,
    worldBossAttemptsLeft: 3,
    worldBossDamageToday: 0,
    pvpPoints: 60,
    pvpWins: 0,
    pvpLosses: 0,
    defenseSquad: starters.map((d) => d.uid),
    battles: { won: 0, lost: 0 },
    lastResetDate: todayKey(),
    weeklyCheckinDay: 0,
    weeklyCheckedToday: false,
    newbieClaimedDays: [] as number[],
    dailyProgress: { harvest: 0, feed: 0, battle: 0, glyph: 0, upgrade: 0 } as Record<DailyQuestDef['id'], number>,
    dailyChestsClaimed: [] as number[],
    redeemedCodes: [] as string[],
    eventShopBoughtShards: 0,
    activeDungeonBattle: null as { dungeonId: DungeonId; floor: number } | null,
  };
};

export const useGame = create<GameState>()(
  persist(
    (set, get) => ({
      hydrated: false,
      setHydrated: () => set({ hydrated: true }),
      ...initial(),
      mode: 'island',

      setMode: (mode) => set({ mode }),
      setActiveIsland: (id) => {
        const s = get();
        if (id !== 'main' && !s.unlockedTerritories[id]) return;
        set({ activeIslandId: id });
      },
      assignDragonToIsland: (uid, islandId) => {
        const s = get();
        if (islandId !== 'main' && !s.unlockedTerritories[islandId]) {
          return { ok: false, error: `Cần mở khóa ${ISLAND_META[islandId].name} trước!` };
        }
        const d = s.dragons.find((x) => x.uid === uid);
        if (!d) return { ok: false, error: 'Không tìm thấy rồng.' };
        set({
          dragonIslandMap: { ...s.dragonIslandMap, [uid]: islandId },
          dragons: s.dragons.map((x) => (x.uid === uid ? { ...x, deployed: true } : x)),
        });
        return { ok: true };
      },
      setWeather: (weather) => set({ weather }),
      cycleWeather: () =>
        set((s) => ({
          weather: s.weather === 'sunny' ? 'moon' : s.weather === 'moon' ? 'storm' : 'sunny',
        })),
      setCosmicWeather: (cosmicWeather) => set({ cosmicWeather }),
      cycleCosmicWeather: () =>
        set((s) => ({
          cosmicWeather: s.cosmicWeather === 'nebula' ? 'meteor' : s.cosmicWeather === 'meteor' ? 'solar_storm' : 'nebula',
        })),

      checkDailyReset: () => {
        const today = todayKey();
        if (get().lastResetDate === today) return;
        set({
          lastResetDate: today,
          dungeonFreeLeft: {
            linh_tuyen: DUNGEON_FREE_DAILY,
            vuon_qua: DUNGEON_FREE_DAILY,
            hem_nui: DUNGEON_FREE_DAILY,
            mach_ngu_hanh: DUNGEON_FREE_DAILY,
          },
          keysBoughtToday: 0,
          worldBossAttemptsLeft: 3,
          worldBossDamageToday: 0,
          weeklyCheckedToday: false,
          dailyProgress: { harvest: 0, feed: 0, battle: 0, glyph: 0, upgrade: 0 },
          dailyChestsClaimed: [],
        });
      },

      addEssence: (n) =>
        set((s) => ({
          essence: s.essence + n,
          dailyProgress: { ...s.dailyProgress, harvest: Math.min(1, s.dailyProgress.harvest + (n >= 1 ? 1 : 0)) },
        })),

      addLordXp: (xp) =>
        set((s) => {
          let lv = s.lordLevel;
          let cur = s.lordXp + xp;
          let bonusGems = 0;
          let bonusEssence = 0;
          let bonusFruit = 0;
          while (lv < 30 && cur >= lordXpForNext(lv)) {
            cur -= lordXpForNext(lv);
            lv++;
            bonusEssence += 100 + lv * 20;
            bonusFruit += 5;
            if (lv % 5 === 0) bonusGems += lv >= 20 ? 200 : 100;
          }
          return {
            lordLevel: lv,
            lordXp: cur,
            gems: s.gems + bonusGems,
            essence: s.essence + bonusEssence,
            fruit: s.fruit + bonusFruit,
          };
        }),

      bumpDaily: (questId, amount = 1) =>
        set((s) => {
          const def = DAILY_QUESTS.find((q) => q.id === questId);
          if (!def) return s;
          return {
            dailyProgress: {
              ...s.dailyProgress,
              [questId]: Math.min(def.target, (s.dailyProgress[questId] ?? 0) + amount),
            },
          };
        }),

      addDragon: (d) => {
        const sp = SPECIES[d.speciesId];
        const s = get();
        if (TIER_INFO[sp.tier].unique && s.dragons.some((x) => x.speciesId === d.speciesId)) return false;
        const cap = maxIslandSlots(s.unlockedTerritories);
        const deployedCount = s.dragons.filter((x) => x.deployed).length;
        const finalDragon = { ...d, deployed: d.deployed && deployedCount < cap };
        set({ dragons: [...s.dragons, finalDragon] });
        return true;
      },

      toggleDragonStage: (uid) =>
        set((s) => ({
          dragons: s.dragons.map((d) => (d.uid === uid ? { ...d, stage: d.stage === 'baby' ? 'adult' : 'baby' } : d)),
        })),

      toggleDeployDragon: (uid) => {
        const s = get();
        const target = s.dragons.find((d) => d.uid === uid);
        if (!target) return { ok: false, error: 'Không tìm thấy rồng.' };
        if (!target.deployed) {
          const cap = maxIslandSlots(s.unlockedTerritories);
          const deployedCount = s.dragons.filter((d) => d.deployed).length;
          if (deployedCount >= cap) {
            return { ok: false, error: `Đảo Mây đã đầy (${deployedCount}/${cap} rồng). Hãy Mở Rộng Lãnh Thổ hoặc cất bớt vào Long Quật.` };
          }
        }
        set({
          dragons: s.dragons.map((d) => (d.uid === uid ? { ...d, deployed: !d.deployed } : d)),
        });
        return { ok: true };
      },

      feedDragon: (uid) => {
        const s = get();
        if (s.fruit < FEED_FRUIT_COST) return { ok: false, error: 'Không đủ Linh Quả.' };
        let evolved = false;
        const dragons = s.dragons.map((d) => {
          if (d.uid !== uid) return d;
          const fedCount = (d.fedCount ?? 0) + 1;
          const satiety = Math.min(100, (d.satiety ?? 80) + 25);
          let stage = d.stage;
          if (stage === 'baby' && fedCount >= 3) {
            stage = 'adult';
            evolved = true;
          }
          return { ...d, satiety, fedCount, stage };
        });
        set({
          fruit: s.fruit - FEED_FRUIT_COST,
          dragons,
          dailyProgress: { ...s.dailyProgress, feed: Math.min(3, s.dailyProgress.feed + 1) },
        });
        if (evolved) get().addLordXp(60);
        return { ok: true, evolved };
      },

      levelUpDragon: (uid) => {
        const s = get();
        const d = s.dragons.find((x) => x.uid === uid);
        if (!d) return { ok: false, error: 'Không tìm thấy rồng.' };
        const cap = dragonLevelCapForFloor(s.pveFloor);
        if (d.level >= cap) return { ok: false, error: `Đã chạm trần cấp ${cap} của chương hiện tại. Hãy vượt thêm ải Chính Truyện!` };
        const cost = 50 * d.level;
        if (s.essence < cost) return { ok: false, error: `Cần ${cost} Tinh Hoa để lên cấp ${d.level + 1}.` };
        set({
          essence: s.essence - cost,
          dragons: s.dragons.map((x) => (x.uid === uid ? { ...x, level: x.level + 1 } : x)),
          dailyProgress: { ...s.dailyProgress, upgrade: 1 },
        });
        get().addLordXp(25);
        return { ok: true };
      },

      breedImprint: (templateUid, imprintUid) => {
        const s = get();
        const a = s.dragons.find((d) => d.uid === templateUid);
        const b = s.dragons.find((d) => d.uid === imprintUid);
        if (!a || !b) return { ok: false, error: 'Hãy chọn đủ 2 Nguyên Long.' };
        const prev = previewImprintBreed(a, b);
        if (!prev.valid) return { ok: false, error: prev.reason };
        if (s.essence < BREED_ESSENCE_COST) return { ok: false, error: `Cần ${BREED_ESSENCE_COST} Tinh Hoa để Khắc Ấn.` };
        const baby = createImprintDragon(a, b);
        const cap = maxIslandSlots(s.unlockedTerritories);
        const deployedCount = s.dragons.filter((d) => d.deployed).length;
        baby.deployed = deployedCount < cap;
        set({
          essence: s.essence - BREED_ESSENCE_COST,
          dragons: [...s.dragons, baby],
          dailyProgress: { ...s.dailyProgress, upgrade: 1 },
        });
        get().addLordXp(45);
        return { ok: true, dragon: baby };
      },

      unlockTerritory: (id) => {
        const s = get();
        if (s.unlockedTerritories[id]) return { ok: false, error: 'Khu vực này đã được khai mở.' };
        const def = TERRITORIES[id];
        if (s.lordLevel < def.reqLordLv) return { ok: false, error: `Cần đạt Lv Long Chủ ${def.reqLordLv}.` };
        if (s.pveFloor < def.reqPveFloor) return { ok: false, error: `Cần vượt ${def.reqBossName}.` };
        if (s.essence < def.costEssence) return { ok: false, error: `Cần ${def.costEssence} Tinh Hoa để phá Bia Phong Ấn.` };
        set({
          essence: s.essence - def.costEssence,
          unlockedTerritories: { ...s.unlockedTerritories, [id]: true },
        });
        get().addLordXp(120);
        return { ok: true };
      },

      awakenEmperor: (speciesId) => {
        const s = get();
        const sp = SPECIES[speciesId];
        const req = emperorRequirement(speciesId);
        if (!sp || !req) return { ok: false, error: 'Không phải Long Đế.' };
        if (s.dragons.some((d) => d.speciesId === speciesId)) return { ok: false, error: 'Long Đế độc bản này đã quy phục bạn.' };
        if (s.pveFloor < req.reqPveFloor) return { ok: false, error: `Cần hoàn thành: ${req.milestoneLabel}.` };
        if (s.runes < req.runes) return { ok: false, error: `Thiếu Mảnh Cổ Ngữ (${s.runes}/${req.runes}).` };
        if (s.essence < req.essence) return { ok: false, error: `Thiếu Tinh Hoa (${Math.floor(s.essence)}/${req.essence}).` };
        const cap = maxIslandSlots(s.unlockedTerritories);
        const deployedCount = s.dragons.filter((d) => d.deployed).length;
        const emperor = makeDragon(speciesId, undefined, 1, 'adult', undefined, deployedCount < cap);
        set({
          runes: s.runes - req.runes,
          essence: s.essence - req.essence,
          dragons: [...s.dragons, emperor],
        });
        get().addLordXp(180);
        return { ok: true, dragon: emperor };
      },

      redeemVariant: (speciesId) => {
        const s = get();
        const sp = SPECIES[speciesId];
        if (!sp || sp.tier !== 'variant') return { ok: false, error: 'Không phải Dị Long Sự Kiện.' };
        if (s.eventShards < VARIANT_SHARD_COST) {
          return { ok: false, error: `Cần đủ ${VARIANT_SHARD_COST} Mảnh Sự Kiện (hiện có ${s.eventShards}).` };
        }
        const cap = maxIslandSlots(s.unlockedTerritories);
        const deployedCount = s.dragons.filter((d) => d.deployed).length;
        const variant = makeDragon(speciesId, undefined, 1, 'adult', undefined, deployedCount < cap);
        set({
          eventShards: s.eventShards - VARIANT_SHARD_COST,
          dragons: [...s.dragons, variant],
        });
        get().addLordXp(140);
        return { ok: true, dragon: variant };
      },

      buyEventShardsWithCoins: (count) => {
        const s = get();
        const cost = count * 20;
        if (s.eventCoins < cost) return { ok: false, error: `Cần ${cost} Xu Sự Kiện.` };
        if (s.eventShopBoughtShards + count > 35) return { ok: false, error: 'Đã chạm giới hạn 35 Mảnh đổi bằng Xu trong kỳ này.' };
        set({
          eventCoins: s.eventCoins - cost,
          eventShards: s.eventShards + count,
          eventShopBoughtShards: s.eventShopBoughtShards + count,
        });
        return { ok: true };
      },

      buyEventShardsWithGems: (pack) => {
        const s = get();
        const cost = pack === 15 ? 300 : 1200;
        if (s.gems < cost) return { ok: false, error: `Cần ${cost} Long Ngọc.` };
        set({ gems: s.gems - cost, eventShards: s.eventShards + pack });
        return { ok: true };
      },

      buyDungeonKey: () => {
        const s = get();
        if (s.keysBoughtToday >= MAX_KEY_BUY_DAILY) return { ok: false, error: 'Hôm nay đã mua tối đa 2 Chìa Khóa Bí Cảnh.' };
        if (s.dungeonKeys >= MAX_DUNGEON_KEYS) return { ok: false, error: 'Túi Chìa Khóa Bí Cảnh đã đầy (20/20).' };
        if (s.gems < KEY_GEM_PRICE) return { ok: false, error: `Cần ${KEY_GEM_PRICE} Long Ngọc.` };
        set({ gems: s.gems - KEY_GEM_PRICE, dungeonKeys: s.dungeonKeys + 1, keysBoughtToday: s.keysBoughtToday + 1 });
        return { ok: true };
      },

      sweepDungeon: (dungeonId, floor) => {
        const s = get();
        const key = `${dungeonId}_${floor}`;
        if ((s.dungeonStars[key] ?? 0) < 3) return { ok: false, error: 'Cần đạt 3★ tầng này để mở Càn Quét!' };
        return get().completeDungeonFloor(dungeonId, floor, 3);
      },

      completeDungeonFloor: (dungeonId, floor, stars) => {
        const s = get();
        const dung = DUNGEONS.find((d) => d.id === dungeonId);
        const f = dung?.floors.find((x) => x.floor === floor);
        if (!dung || !f) return { ok: false, error: 'Tầng phụ bản không tồn tại.' };
        if (s.lordLevel < f.reqLordLv) return { ok: false, error: `Cần Lv Long Chủ ${f.reqLordLv}.` };

        const freeLeft = s.dungeonFreeLeft[dungeonId] ?? 0;
        if (freeLeft <= 0 && s.dungeonKeys <= 0) {
          return { ok: false, error: 'Hết lượt miễn phí & Chìa Khóa Bí Cảnh.' };
        }

        const starKey = `${dungeonId}_${floor}`;
        const isFirstClear = !(s.dungeonStars[starKey] > 0);
        const bonusGems = (isFirstClear ? f.firstClearGems : 0) + (f.gemsChance && Math.random() < f.gemsChance ? 8 : 0);

        set({
          essence: s.essence + f.essence,
          fruit: s.fruit + f.fruit,
          gems: s.gems + bonusGems,
          eventCoins: s.eventCoins + 15,
          dungeonKeys: freeLeft > 0 ? s.dungeonKeys : s.dungeonKeys - 1,
          dungeonFreeLeft: { ...s.dungeonFreeLeft, [dungeonId]: Math.max(0, freeLeft - 1) },
          dungeonStars: { ...s.dungeonStars, [starKey]: Math.max(s.dungeonStars[starKey] ?? 0, stars) },
          dailyProgress: { ...s.dailyProgress, battle: Math.min(2, s.dailyProgress.battle + 1) },
        });
        get().addLordXp(f.lordXp);
        const rewardText = `+${f.essence} Tinh Hoa, +${f.fruit} Linh Quả${bonusGems > 0 ? `, +${bonusGems} Long Ngọc` : ''}, +${f.lordXp} XP`;
        return { ok: true, rewardText };
      },

      fightWorldBoss: (slotId) => {
        const s = get();
        if (s.worldBossAttemptsLeft <= 0) return { ok: false, error: 'Hôm nay đã dùng hết 3 lượt Boss Đợt.' };
        const slot = WORLD_BOSS_SLOTS.find((x) => x.id === slotId);
        if (!slot) return { ok: false, error: 'Khung giờ Boss không hợp lệ.' };
        const power = s.dragons.slice(0, 5).reduce((sum, d) => sum + d.level * 180 + (SPECIES[d.speciesId].tier === 'emperor' ? 600 : 250), 0);
        const damage = Math.round(power * (0.9 + Math.random() * 0.3));
        const essence = 160 + Math.round(damage / 80);
        const fruit = 6;
        const gems = 12;
        const shard = 2;
        const keyAdd = s.dungeonKeys < MAX_DUNGEON_KEYS ? 1 : 0;
        set({
          worldBossAttemptsLeft: s.worldBossAttemptsLeft - 1,
          worldBossDamageToday: s.worldBossDamageToday + damage,
          essence: s.essence + essence,
          fruit: s.fruit + fruit,
          gems: s.gems + gems,
          eventShards: s.eventShards + shard,
          eventCoins: s.eventCoins + 25,
          dungeonKeys: Math.min(MAX_DUNGEON_KEYS, s.dungeonKeys + keyAdd),
          dailyProgress: { ...s.dailyProgress, battle: Math.min(2, s.dailyProgress.battle + 1) },
        });
        get().addLordXp(90);
        return {
          ok: true,
          damage,
          rewardText: `Gây ${damage.toLocaleString()} sát thương! Nhận +${essence} Tinh Hoa, +${fruit} Linh Quả, +${gems} Long Ngọc, +${shard} Mảnh SK${keyAdd ? ', +1 Chìa Bí Cảnh' : ''}.`,
        };
      },

      claimWeeklyCheckin: () => {
        const s = get();
        if (s.weeklyCheckedToday) return { ok: false, error: 'Hôm nay bạn đã điểm danh rồi!' };
        const day = s.weeklyCheckinDay % WEEKLY_CHECKIN.length;
        const r = WEEKLY_CHECKIN[day];
        set({
          essence: s.essence + (r.essence ?? 0),
          fruit: s.fruit + (r.fruit ?? 0),
          gems: s.gems + (r.gems ?? 0),
          eventShards: s.eventShards + (r.eventShards ?? 0),
          dungeonKeys: Math.min(MAX_DUNGEON_KEYS, s.dungeonKeys + (r.keys ?? 0)),
          weeklyCheckedToday: true,
          weeklyCheckinDay: (day + 1) % WEEKLY_CHECKIN.length,
        });
        return { ok: true, label: r.label };
      },

      claimNewbieDay: (dayIdx) => {
        const s = get();
        if (dayIdx < 0 || dayIdx >= NEWBIE_7DAYS.length) return { ok: false, error: 'Ngày không hợp lệ.' };
        if (s.newbieClaimedDays.includes(dayIdx)) return { ok: false, error: 'Đã nhận quà ngày này.' };
        const r = NEWBIE_7DAYS[dayIdx];
        set({
          essence: s.essence + (r.essence ?? 0),
          fruit: s.fruit + (r.fruit ?? 0),
          gems: s.gems + (r.gems ?? 0),
          eventShards: s.eventShards + (r.eventShards ?? 0),
          dungeonKeys: Math.min(MAX_DUNGEON_KEYS, s.dungeonKeys + (r.keys ?? 0)),
          newbieClaimedDays: [...s.newbieClaimedDays, dayIdx],
        });
        return { ok: true, label: r.label };
      },

      claimDailyChest: (points) => {
        const s = get();
        if (s.dailyChestsClaimed.includes(points)) return { ok: false, error: 'Đã nhận rương mốc này.' };
        const totalPts = DAILY_QUESTS.reduce((sum, q) => sum + ((s.dailyProgress[q.id] ?? 0) >= q.target ? q.points : 0), 0);
        if (totalPts < points) return { ok: false, error: `Cần ${points} Điểm Năng Động (hiện có ${totalPts}).` };
        const chest = DAILY_CHESTS.find((c) => c.points === points);
        if (!chest) return { ok: false, error: 'Rương không tồn tại.' };
        const r = chest.reward;
        set({
          essence: s.essence + (r.essence ?? 0),
          fruit: s.fruit + (r.fruit ?? 0),
          gems: s.gems + (r.gems ?? 0),
          eventShards: s.eventShards + (r.eventShards ?? 0),
          dungeonKeys: Math.min(MAX_DUNGEON_KEYS, s.dungeonKeys + (r.keys ?? 0)),
          dailyChestsClaimed: [...s.dailyChestsClaimed, points],
        });
        if (r.lordXp) get().addLordXp(r.lordXp);
        return { ok: true, label: r.label };
      },

      redeemGiftcode: (rawCode) => {
        const code = rawCode.trim().toUpperCase();
        const s = get();
        if (!code) return { ok: false, error: 'Vui lòng nhập mã Giftcode.' };
        if (s.redeemedCodes.includes(code)) return { ok: false, error: 'Mã Giftcode này đã được sử dụng.' };
        const gift = GIFTCODES[code];
        if (!gift) return { ok: false, error: 'Mã Giftcode không tồn tại (Thử: LONGJOI2026, NGULONG53, TANTHU).' };
        set({
          gems: s.gems + (gift.gems ?? 0),
          essence: s.essence + (gift.essence ?? 0),
          fruit: s.fruit + (gift.fruit ?? 0),
          eventShards: s.eventShards + (gift.eventShards ?? 0),
          runes: s.runes + (gift.runes ?? 0),
          dungeonKeys: Math.min(MAX_DUNGEON_KEYS, s.dungeonKeys + (gift.keys ?? 0)),
          redeemedCodes: [...s.redeemedCodes, code],
        });
        return { ok: true, label: gift.label };
      },

      setDefenseSquad: (uids) => set({ defenseSquad: uids.slice(0, 5) }),

      grantBattle: (win, uids, mode, variant, meta) => {
        const s = get();
        let essence = 0, fruit = 0, runes = 0, gems = 0, eventCoins = 0, lordXp = 0;
        let starsEarned: number | undefined;
        let rankDelta: number | undefined;
        let nextFloor: number | undefined;

        if (win) {
          const st = PVE_STAGES.find((x) => x.id === (meta?.stageId ?? s.pveFloor));
          const mult = variant === 'portal' ? 2.2 : variant === 'boss' ? 1.6 : variant === 'ranked' ? 1.4 : 1;
          essence = Math.round((st?.rewardEssence ?? 140) * mult);
          fruit = Math.round((st?.rewardFruit ?? 8) * mult);
          const isFirstStageClear = Boolean(meta?.stageId && meta.stageId >= s.pveFloor && variant === 'explore');
          runes = isFirstStageClear ? (st?.rewardRunes ?? 12) : (variant === 'boss' ? 10 : variant === 'portal' ? 15 : 4);
          gems = isFirstStageClear ? 20 : variant === 'portal' ? 25 : 0;
          eventCoins = 20;
          lordXp = variant === 'boss' ? 110 : 75;
          if (variant === 'explore' && meta?.stageId) {
            // GDD v5.3 Mục 2.6: 1★ thắng, +1★ không rồng gục, +1★ xong dưới 120s
            const under120 = (meta.durationSec ?? 80) <= 120;
            starsEarned = 1 + (meta.noDeaths ? 1 : 0) + (under120 ? 1 : 0);
            if (meta.stageId >= s.pveFloor) nextFloor = Math.min(PVE_STAGES.length + 1, meta.stageId + 1);
          }
          if (variant === 'ranked') rankDelta = 28;
        } else {
          essence = 35;
          fruit = 2;
          lordXp = 20;
          if (variant === 'ranked') rankDelta = -12;
        }

        const cap = dragonLevelCapForFloor(nextFloor ?? s.pveFloor);
        set((cur) => {
          const dragons = cur.dragons.map((d) => {
            if (!uids.includes(d.uid)) return d;
            let xp = d.xp + (win ? 2 : 1);
            let level = d.level;
            while (level < cap && xp >= level * 2) { xp -= level * 2; level++; }
            return { ...d, xp, level };
          });
          const stageStars = { ...cur.stageStars };
          if (starsEarned && meta?.stageId) {
            stageStars[meta.stageId] = Math.max(stageStars[meta.stageId] ?? 0, starsEarned);
          }
          return {
            essence: cur.essence + essence,
            fruit: cur.fruit + fruit,
            runes: cur.runes + runes,
            gems: cur.gems + gems,
            eventCoins: cur.eventCoins + eventCoins,
            dragons,
            pveFloor: nextFloor ?? cur.pveFloor,
            stageStars,
            pvpPoints: Math.max(0, cur.pvpPoints + (rankDelta ?? 0)),
            pvpWins: cur.pvpWins + (mode === 'pvp' && win ? 1 : 0),
            pvpLosses: cur.pvpLosses + (mode === 'pvp' && !win ? 1 : 0),
            battles: { won: cur.battles.won + (win ? 1 : 0), lost: cur.battles.lost + (win ? 0 : 1) },
            dailyProgress: {
              ...cur.dailyProgress,
              battle: Math.min(2, cur.dailyProgress.battle + 1),
              glyph: Math.min(3, cur.dailyProgress.glyph + (meta?.glyphCasts ?? 0)),
            },
          };
        });
        if (lordXp > 0) get().addLordXp(lordXp);
        return { essence, fruit, runes, gems, eventCoins, lordXp, starsEarned, rankDelta, nextFloor };
      },

      devPack: () =>
        set((s) => ({
          lordLevel: Math.max(s.lordLevel, 15),
          essence: s.essence + 3500,
          fruit: s.fruit + 80,
          gems: s.gems + 600,
          runes: s.runes + 200,
          eventShards: s.eventShards + 100,
          dungeonKeys: MAX_DUNGEON_KEYS,
          eventCoins: s.eventCoins + 400,
          pveFloor: Math.max(s.pveFloor, 6),
        })),

      exportSave: () => {
        const s = get();
        return JSON.stringify({
          game: 'long-gioi-dragon-realm',
          schemaVersion: SAVE_VERSION,
          savedAt: new Date().toISOString(),
          playerName: s.playerName,
          lordLevel: s.lordLevel,
          lordXp: s.lordXp,
          essence: s.essence,
          fruit: s.fruit,
          gems: s.gems,
          runes: s.runes,
          eventShards: s.eventShards,
          dungeonKeys: s.dungeonKeys,
          eventCoins: s.eventCoins,
          dragons: s.dragons,
          unlockedTerritories: s.unlockedTerritories,
          pveFloor: s.pveFloor,
          stageStars: s.stageStars,
          dungeonStars: s.dungeonStars,
          pvpPoints: s.pvpPoints,
          pvpWins: s.pvpWins,
          pvpLosses: s.pvpLosses,
          defenseSquad: s.defenseSquad,
          battles: s.battles,
        }, null, 2);
      },

      importSave: (json) => {
        try {
          const o = JSON.parse(json);
          if (o.game !== 'long-gioi-dragon-realm' || !Array.isArray(o.dragons)) {
            throw new Error('Tệp không phải save của Long Giới — Dragon Realm v5.3');
          }
          const dragons: DragonInstance[] = [];
          for (const d of o.dragons as DragonInstance[]) {
            const sp = d && SPECIES[d.speciesId];
            if (!sp) continue;
            const stage: GrowthStage = d.stage === 'baby' ? 'baby' : 'adult';
            dragons.push({
              uid: d.uid || newUid(),
              speciesId: d.speciesId,
              name: String(d.name ?? sp.name),
              level: Math.max(1, Math.min(30, (d.level | 0) || 1)),
              xp: Math.max(0, d.xp | 0),
              stage,
              imprint: sp.tier === 'origin' && ELEMENTS.includes(d.imprint as Element) ? d.imprint : undefined,
              satiety: typeof d.satiety === 'number' ? Math.max(0, Math.min(100, d.satiety)) : 100,
              fedCount: typeof d.fedCount === 'number' ? d.fedCount : stage === 'adult' ? 12 : 0,
              deployed: d.deployed !== false,
            });
          }
          if (!dragons.length) throw new Error('Save không có rồng hợp lệ');
          set({
            saveVersion: SAVE_VERSION,
            playerName: String(o.playerName ?? 'Long Chủ'),
            lordLevel: Math.max(1, Math.min(30, Number(o.lordLevel) || 4)),
            lordXp: Math.max(0, Number(o.lordXp) || 0),
            essence: Math.max(0, Number(o.essence) || 0),
            fruit: Math.max(0, Number(o.fruit) || 0),
            gems: Math.max(0, Number(o.gems) || 0),
            runes: Math.max(0, Number(o.runes) || 0),
            eventShards: Math.max(0, Number(o.eventShards) || 0),
            dungeonKeys: Math.max(0, Math.min(MAX_DUNGEON_KEYS, Number(o.dungeonKeys) || 0)),
            eventCoins: Math.max(0, Number(o.eventCoins) || 0),
            dragons,
            unlockedTerritories: {
              sanctuary: Boolean(o.unlockedTerritories?.sanctuary),
              meadow: Boolean(o.unlockedTerritories?.meadow),
            },
            pveFloor: Math.max(1, Number(o.pveFloor) || 1),
            stageStars: o.stageStars && typeof o.stageStars === 'object' ? o.stageStars : {},
            dungeonStars: o.dungeonStars && typeof o.dungeonStars === 'object' ? o.dungeonStars : {},
            pvpPoints: Math.max(0, Number(o.pvpPoints) || 0),
            pvpWins: Number(o.pvpWins) || 0,
            pvpLosses: Number(o.pvpLosses) || 0,
            defenseSquad: Array.isArray(o.defenseSquad) ? o.defenseSquad.slice(0, 5) : dragons.slice(0, 5).map((d) => d.uid),
            battles: { won: Number(o.battles?.won) || 0, lost: Number(o.battles?.lost) || 0 },
          });
          return { ok: true };
        } catch (e) {
          return { ok: false, error: (e as Error).message };
        }
      },

      resetSave: () => set({ ...initial(), mode: 'island' }),
    }),
    {
      name: SAVE_STORAGE_KEY,
      storage: createJSONStorage(() => safeLocalStorage),
      partialize: (s) => ({
        saveVersion: s.saveVersion,
        playerName: s.playerName,
        lordLevel: s.lordLevel,
        lordXp: s.lordXp,
        essence: s.essence,
        fruit: s.fruit,
        gems: s.gems,
        runes: s.runes,
        eventShards: s.eventShards,
        dungeonKeys: s.dungeonKeys,
        eventCoins: s.eventCoins,
        dragons: s.dragons,
        unlockedTerritories: s.unlockedTerritories,
        activeIslandId: s.activeIslandId,
        dragonIslandMap: s.dragonIslandMap,
        weather: s.weather,
        cosmicWeather: s.cosmicWeather,
        pveFloor: s.pveFloor,
        stageStars: s.stageStars,
        dungeonStars: s.dungeonStars,
        dungeonFreeLeft: s.dungeonFreeLeft,
        keysBoughtToday: s.keysBoughtToday,
        worldBossAttemptsLeft: s.worldBossAttemptsLeft,
        worldBossDamageToday: s.worldBossDamageToday,
        pvpPoints: s.pvpPoints,
        pvpWins: s.pvpWins,
        pvpLosses: s.pvpLosses,
        defenseSquad: s.defenseSquad,
        battles: s.battles,
        lastResetDate: s.lastResetDate,
        weeklyCheckinDay: s.weeklyCheckinDay,
        weeklyCheckedToday: s.weeklyCheckedToday,
        newbieClaimedDays: s.newbieClaimedDays,
        dailyProgress: s.dailyProgress,
        dailyChestsClaimed: s.dailyChestsClaimed,
        redeemedCodes: s.redeemedCodes,
        eventShopBoughtShards: s.eventShopBoughtShards,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated();
        state?.checkDailyReset();
      },
    },
  ),
);
