import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';
import {
  ELEMENTS, LORD_IDS, SPECIES, TIER_INFO, makeDragon, newUid,
  type DragonInstance, type Element, type GrowthStage,
} from '../data/dragons';
import { PVE_STAGES } from '../data/progression';
import { summonRequirement } from '../core/Sanctum';

export const SAVE_VERSION = 'dragon_realm_v2';
export const SAVE_STORAGE_KEY = 'long-gioi-dragon-realm-save';
const LEGACY_KEYS = ['skyforge-save-v1', 'skyforge-save-v2', 'ngu-long-khoi-nguyen-save-v1', 'ngu-long-khoi-nguyen-save'];

export type Weather = 'sunny' | 'moon' | 'storm';
export type CosmicWeather = 'nebula' | 'meteor' | 'solar_storm';
export type Mode = 'island' | 'alchemy' | 'sanctum' | 'pve' | 'pvp' | 'chronicle';
export type Variant = 'explore' | 'boss' | 'portal' | 'ranked';

export const WEATHER_INFO: Record<Weather, { name: string; desc: string }> = {
  sunny: { name: 'Ngày Nắng', desc: 'Nắng ấm, mây trôi, đom đóm — Mộc & Hỏa thịnh' },
  moon: { name: 'Đêm Trăng', desc: 'Ánh trăng dịu, Thủy & Kim thịnh' },
  storm: { name: 'Mưa Bão', desc: 'Mây mù, mưa rơi, chớp — tỷ lệ Quý Hiếm tăng' },
};

export const COSMIC_WEATHER_INFO: Record<CosmicWeather, { name: string; desc: string }> = {
  nebula: { name: 'Tinh Vân Tĩnh Lặng', desc: 'Tinh vân xoay chậm, bụi sao lơ lửng dịu êm' },
  meteor: { name: 'Mưa Sao Băng', desc: 'Sao băng rực sáng bay chéo bầu trời mỗi 2–3 giây' },
  solar_storm: { name: 'Bão Từ Vũ Trụ', desc: 'Cực quang uốn lượn và tia sét năng lượng tím' },
};

type Resources = Record<Element, number>;
export const STONE_CRAFT_COST = 40;
export const FEED_COST = 5;
export const DAILY_COOLDOWN = 60 * 60 * 1000;

function isValidPersistedPayload(raw: string): boolean {
  try {
    const parsed = JSON.parse(raw);
    const st = parsed?.state;
    if (!st || st.saveVersion !== SAVE_VERSION) return false;
    if (!Array.isArray(st.dragons) || st.dragons.length === 0) return false;
    const validDragons = st.dragons.every(
      (d: DragonInstance) => d && typeof d.speciesId === 'string' && Boolean(SPECIES[d.speciesId]),
    );
    if (!validDragons) return false;
    if (!st.resources || typeof st.resources !== 'object') return false;
    for (const e of ELEMENTS) {
      if (typeof st.resources[e] !== 'number' || Number.isNaN(st.resources[e])) return false;
    }
    return true;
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
    try { localStorage.setItem(name, value); } catch { /* bỏ qua */ }
  },
  removeItem(name) {
    try { localStorage.removeItem(name); } catch { /* bỏ qua */ }
  },
};

export interface BattleReward {
  essence: Partial<Resources>;
  stones: number;
  glyphs: number;
  food: number;
  genesisCrystals: number;
  starsEarned?: number;
  rankDelta?: number;
  nextFloor?: number;
}

interface GameState {
  saveVersion: string;
  hydrated: boolean;
  setHydrated: () => void;
  dragons: DragonInstance[];
  resources: Resources;
  glyphs: number;
  stones: number;
  food: number;
  genesisCrystals: number;
  weather: Weather;
  cosmicWeather: CosmicWeather;
  mode: Mode;
  pveFloor: number;
  stageStars: Record<number, number>;
  pvpPoints: number;
  pvpWins: number;
  pvpLosses: number;
  defenseSquad: string[];
  battles: { won: number; lost: number };
  lastDaily: number;

  setMode: (m: Mode) => void;
  setWeather: (w: Weather) => void;
  cycleWeather: () => void;
  setCosmicWeather: (cw: CosmicWeather) => void;
  cycleCosmicWeather: () => void;
  addEssence: (el: Element, n: number) => void;
  craftStone: () => boolean;
  consumeStone: () => boolean;
  addDragon: (d: DragonInstance) => boolean;
  toggleDragonStage: (uid: string) => void;
  feedDragon: (uid: string) => boolean;
  setDefenseSquad: (uids: string[]) => void;
  sweepStage: (stageId: number) => { ok: boolean; essence?: Partial<Resources>; food?: number; error?: string };
  summon: (speciesId: string) => { ok: boolean; error?: string; dragon?: DragonInstance };
  claimDaily: () => { ok: boolean; remaining: number };
  devPack: () => void;
  grantBattle: (
    win: boolean,
    uids: string[],
    mode: 'pve' | 'pvp',
    variant: Variant,
    meta?: { stageId?: number; noDeaths?: boolean; glyphCasts?: number },
  ) => BattleReward;
  exportSave: () => string;
  importSave: (json: string) => { ok: boolean; error?: string };
  resetSave: () => void;
}

const initial = () => {
  const starters = ['kim_co_ban', 'moc_co_ban', 'thuy_co_ban', 'hoa_co_ban', 'tho_co_ban'].map((s) => makeDragon(s));
  return {
    saveVersion: SAVE_VERSION,
    dragons: starters,
    resources: { kim: 45, moc: 45, thuy: 45, hoa: 45, tho: 45 } as Resources,
    glyphs: 30,
    stones: 4,
    food: 30,
    genesisCrystals: 0,
    weather: 'sunny' as Weather,
    cosmicWeather: 'nebula' as CosmicWeather,
    pveFloor: 1,
    stageStars: {} as Record<number, number>,
    pvpPoints: 60,
    pvpWins: 0,
    pvpLosses: 0,
    defenseSquad: starters.map((d) => d.uid),
    battles: { won: 0, lost: 0 },
    lastDaily: 0,
  };
};

const hasSpecies = (list: DragonInstance[], id: string) => list.some((d) => d.speciesId === id);
export const ownedLords = (list: DragonInstance[]) => LORD_IDS.filter((id) => hasSpecies(list, id));
export const ownsAllLords = (list: DragonInstance[]) => ownedLords(list).length === LORD_IDS.length;

export const useGame = create<GameState>()(
  persist(
    (set, get) => ({
      hydrated: false,
      setHydrated: () => set({ hydrated: true }),
      ...initial(),
      mode: 'island',

      setMode: (mode) => set({ mode }),
      setWeather: (weather) => set({ weather }),
      cycleWeather: () => set((s) => ({ weather: s.weather === 'sunny' ? 'storm' : 'sunny' })),
      setCosmicWeather: (cosmicWeather) => set({ cosmicWeather }),
      cycleCosmicWeather: () =>
        set((s) => ({
          cosmicWeather: s.cosmicWeather === 'nebula' ? 'meteor' : s.cosmicWeather === 'meteor' ? 'solar_storm' : 'nebula',
        })),
      addEssence: (el, n) => set((s) => ({ resources: { ...s.resources, [el]: s.resources[el] + n } })),

      craftStone: () => {
        const s = get();
        if (ELEMENTS.some((e) => s.resources[e] < STONE_CRAFT_COST)) return false;
        const res = { ...s.resources };
        for (const e of ELEMENTS) res[e] -= STONE_CRAFT_COST;
        set({ resources: res, stones: s.stones + 1 });
        return true;
      },
      consumeStone: () => {
        if (get().stones <= 0) return false;
        set((s) => ({ stones: s.stones - 1 }));
        return true;
      },
      addDragon: (d) => {
        const sp = SPECIES[d.speciesId];
        if (TIER_INFO[sp.tier].unique && hasSpecies(get().dragons, d.speciesId)) return false;
        set((s) => ({ dragons: [...s.dragons, d] }));
        return true;
      },
      toggleDragonStage: (uid) =>
        set((s) => ({
          dragons: s.dragons.map((d) => (d.uid === uid ? { ...d, stage: d.stage === 'baby' ? 'adult' : 'baby' } : d)),
        })),
      feedDragon: (uid) => {
        const s = get();
        if (s.food < FEED_COST) return false;
        set({
          food: s.food - FEED_COST,
          dragons: s.dragons.map((d) => {
            if (d.uid !== uid) return d;
            let xp = d.xp + 2;
            let level = d.level;
            while (level < 15 && xp >= level * 2) { xp -= level * 2; level++; }
            return { ...d, xp, level };
          }),
        });
        return true;
      },
      setDefenseSquad: (uids) => set({ defenseSquad: uids.slice(0, 5) }),

      sweepStage: (stageId) => {
        const s = get();
        const st = PVE_STAGES.find((x) => x.id === stageId);
        if (!st) return { ok: false, error: 'Ải không tồn tại.' };
        if ((s.stageStars[stageId] ?? 0) < 3) return { ok: false, error: 'Cần đạt 3 Sao để mở khóa Càn Quét.' };
        const essence: Partial<Resources> = {};
        for (const e of ELEMENTS) essence[e] = Math.round(st.rewardEssence * (e === st.element ? 1.5 : 0.6));
        const res = { ...s.resources };
        for (const e of ELEMENTS) res[e] += essence[e] ?? 0;
        set({ resources: res, food: s.food + st.rewardFood });
        return { ok: true, essence, food: st.rewardFood };
      },

      summon: (speciesId) => {
        const s = get();
        const sp = SPECIES[speciesId];
        const req = summonRequirement(speciesId);
        if (!sp || !req) return { ok: false, error: 'Loài này không thể triệu hồi ở Đền Phong Ấn.' };
        if (TIER_INFO[sp.tier].unique && hasSpecies(s.dragons, speciesId)) return { ok: false, error: 'Long Thần độc bản này đã thuộc về bạn.' };
        if (s.glyphs < req.glyphs) return { ok: false, error: 'Không đủ Mảnh Cổ Ngữ.' };
        for (const e of ELEMENTS) if ((req.essence[e] ?? 0) > s.resources[e]) return { ok: false, error: `Không đủ Tinh Hoa ${e.toUpperCase()}.` };
        if (s.pveFloor - 1 < req.trialFloors) return { ok: false, error: `Cần vượt ${req.trialFloors} ải Bão Tố.` };
        const res = { ...s.resources };
        for (const e of ELEMENTS) res[e] -= req.essence[e] ?? 0;
        const dragon = makeDragon(speciesId);
        set({ resources: res, glyphs: s.glyphs - req.glyphs, dragons: [...s.dragons, dragon] });
        return { ok: true, dragon };
      },

      claimDaily: () => {
        const now = Date.now();
        const left = get().lastDaily + DAILY_COOLDOWN - now;
        if (left > 0) return { ok: false, remaining: left };
        set((s) => ({ glyphs: s.glyphs + 10, food: s.food + 15, lastDaily: now }));
        return { ok: true, remaining: DAILY_COOLDOWN };
      },

      devPack: () =>
        set((s) => {
          const res = { ...s.resources };
          for (const e of ELEMENTS) res[e] += 300;
          return { resources: res, glyphs: s.glyphs + 140, stones: s.stones + 6, food: s.food + 60, pveFloor: Math.max(s.pveFloor, 8) };
        }),

      grantBattle: (win, uids, mode, variant, meta) => {
        const s = get();
        const essence: Partial<Resources> = {};
        let stones = 0, glyphs = 0, food = 0, genesisCrystals = 0;
        let starsEarned: number | undefined;
        let rankDelta: number | undefined;
        let nextFloor: number | undefined;

        if (win) {
          const mult = variant === 'portal' ? 3 : variant === 'boss' ? 1.6 : variant === 'ranked' ? 1.5 : 1 + (s.pveFloor - 1) * 0.12;
          for (const e of ELEMENTS) essence[e] = Math.round((16 + Math.random() * 20) * mult);
          if (Math.random() < 0.6) stones = 1;
          food = variant === 'explore' ? 18 + (meta?.stageId ?? 1) * 6 : 12;
          glyphs = variant === 'boss' ? 14 : variant === 'portal' ? 18 : variant === 'ranked' ? 5 : 4;
          if (variant === 'portal') genesisCrystals = 3;
          if (variant === 'explore' && meta?.stageId) {
            // 3 sao: thắng + không rồng tử trận + kích hoạt >= 1 Glyph Link
            starsEarned = 1 + (meta.noDeaths ? 1 : 0) + ((meta.glyphCasts ?? 0) >= 1 ? 1 : 0);
            if (meta.stageId >= s.pveFloor) nextFloor = meta.stageId + 1;
          }
          if (variant === 'ranked') rankDelta = 28;
        } else {
          for (const e of ELEMENTS) essence[e] = Math.round(5 + Math.random() * 5);
          glyphs = 1;
          food = 4;
          if (variant === 'ranked') rankDelta = -12;
        }

        set((cur) => {
          const res = { ...cur.resources };
          for (const e of ELEMENTS) res[e] += essence[e] ?? 0;
          const dragons = cur.dragons.map((d) => {
            if (!uids.includes(d.uid)) return d;
            let xp = d.xp + (win ? 2 : 1), level = d.level;
            while (level < 15 && xp >= level * 2) { xp -= level * 2; level++; }
            return { ...d, xp, level };
          });
          const stageStars = { ...cur.stageStars };
          if (starsEarned && meta?.stageId) {
            stageStars[meta.stageId] = Math.max(stageStars[meta.stageId] ?? 0, starsEarned);
          }
          return {
            resources: res,
            dragons,
            stones: cur.stones + stones,
            glyphs: cur.glyphs + glyphs,
            food: cur.food + food,
            genesisCrystals: cur.genesisCrystals + genesisCrystals,
            pveFloor: nextFloor ?? cur.pveFloor,
            stageStars,
            pvpPoints: Math.max(0, cur.pvpPoints + (rankDelta ?? 0)),
            pvpWins: cur.pvpWins + (mode === 'pvp' && win ? 1 : 0),
            pvpLosses: cur.pvpLosses + (mode === 'pvp' && !win ? 1 : 0),
            battles: { won: cur.battles.won + (win ? 1 : 0), lost: cur.battles.lost + (win ? 0 : 1) },
          };
        });

        return { essence, stones, glyphs, food, genesisCrystals, starsEarned, rankDelta, nextFloor };
      },

      exportSave: () => {
        const s = get();
        return JSON.stringify({
          game: 'long-gioi-dragon-realm', version: 2, savedAt: new Date().toISOString(),
          dragons: s.dragons, resources: s.resources, glyphs: s.glyphs, stones: s.stones,
          food: s.food, genesisCrystals: s.genesisCrystals, weather: s.weather,
          pveFloor: s.pveFloor, stageStars: s.stageStars, pvpPoints: s.pvpPoints,
          pvpWins: s.pvpWins, pvpLosses: s.pvpLosses, defenseSquad: s.defenseSquad,
          battles: s.battles, lastDaily: s.lastDaily,
        }, null, 2);
      },

      importSave: (json) => {
        try {
          const o = JSON.parse(json);
          if ((o.game !== 'long-gioi-dragon-realm' && o.game !== 'ngu-long-khoi-nguyen') || !Array.isArray(o.dragons)) {
            throw new Error('Tệp không phải save của Long Giới — Dragon Realm');
          }
          const seenUnique = new Set<string>();
          const dragons: DragonInstance[] = [];
          for (const d of o.dragons as DragonInstance[]) {
            const sp = d && SPECIES[d.speciesId];
            if (!sp) continue;
            if (TIER_INFO[sp.tier].unique) { if (seenUnique.has(sp.id)) continue; seenUnique.add(sp.id); }
            const stage: GrowthStage = d.stage === 'baby' ? 'baby' : 'adult';
            dragons.push({
              uid: d.uid || newUid(), speciesId: d.speciesId, name: String(d.name ?? sp.name),
              level: Math.max(1, Math.min(15, (d.level | 0) || 1)), xp: Math.max(0, d.xp | 0), stage,
            });
          }
          if (!dragons.length) throw new Error('Save không có rồng hợp lệ');
          const res = { kim: 0, moc: 0, thuy: 0, hoa: 0, tho: 0 } as Resources;
          for (const e of ELEMENTS) res[e] = Number(o.resources?.[e]) || 0;
          set({
            saveVersion: SAVE_VERSION,
            dragons,
            resources: res,
            glyphs: Number(o.glyphs) || 0,
            stones: Number(o.stones) || 0,
            food: Number(o.food) || 20,
            genesisCrystals: Number(o.genesisCrystals) || 0,
            weather: ['sunny', 'moon', 'storm'].includes(o.weather) ? o.weather : 'sunny',
            pveFloor: Math.max(1, Number(o.pveFloor) || 1),
            stageStars: o.stageStars && typeof o.stageStars === 'object' ? o.stageStars : {},
            pvpPoints: Math.max(0, Number(o.pvpPoints) || 0),
            pvpWins: Number(o.pvpWins) || 0,
            pvpLosses: Number(o.pvpLosses) || 0,
            defenseSquad: Array.isArray(o.defenseSquad) ? o.defenseSquad.slice(0, 5) : dragons.slice(0, 5).map((d) => d.uid),
            battles: { won: Number(o.battles?.won) || 0, lost: Number(o.battles?.lost) || 0 },
            lastDaily: Number(o.lastDaily) || 0,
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
        dragons: s.dragons,
        resources: s.resources,
        glyphs: s.glyphs,
        stones: s.stones,
        food: s.food,
        genesisCrystals: s.genesisCrystals,
        weather: s.weather,
        cosmicWeather: s.cosmicWeather,
        pveFloor: s.pveFloor,
        stageStars: s.stageStars,
        pvpPoints: s.pvpPoints,
        pvpWins: s.pvpWins,
        pvpLosses: s.pvpLosses,
        defenseSquad: s.defenseSquad,
        battles: s.battles,
        lastDaily: s.lastDaily,
      }),
      onRehydrateStorage: () => (state, err) => {
        if (err) {
          try { localStorage.removeItem(SAVE_STORAGE_KEY); } catch { /* bỏ qua */ }
        }
        if (state) state.setHydrated();
        else queueMicrotask(() => useGame.setState({ hydrated: true }));
      },
    },
  ),
);
