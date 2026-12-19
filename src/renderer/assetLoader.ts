// Bộ tải và lưu đệm Texture PixiJS v8 cho toàn bộ asset môi trường, công trình & UI mới (GDD v5.3).
import { Assets, Texture } from 'pixi.js';

export const ENV_ASSETS = {
  islandLiveWebm: '/assets/environment/island/island_live.webm',
  islandLiveMp4: '/assets/environment/island/island_live.mp4',
  islandLivePoster: '/assets/environment/island/island_live_poster.jpg',
  skyDay: '/assets/environment/island/sky_day.png',
  islandBase: '/assets/environment/island/island_base.png',
  islandSanctuary: '/assets/environment/island/island_sub_sanctuary.png',
  islandMeadow: '/assets/environment/island/island_sub_meadow.png',
  bridgeFloating: '/assets/environment/island/bridge_floating.png',
  lockMarker: '/assets/environment/island/territory_lock_marker.png',
  waterStream: '/assets/environment/island/water_stream.png',
  waterWaterfall: '/assets/environment/island/water_waterfall.png',
  waterSplash: '/assets/environment/island/water_splash.png',
  cloudWide: '/assets/environment/island/cloud_wide.png',
  cloudFluffy: '/assets/environment/island/cloud_fluffy.png',
  fogLock: '/assets/environment/island/fog_lock.png',
  propSakura: '/assets/environment/island/prop_sakura.png',
  propTreeGreen: '/assets/environment/island/prop_tree_green.png',
  propLantern: '/assets/environment/island/prop_lantern.png',
  propRockRune: '/assets/environment/island/prop_rock_rune.png',
  wonderMetal: '/assets/environment/island/buildings/wonder_metal.png',
  wonderWood: '/assets/environment/island/buildings/wonder_wood.png',
  wonderWater: '/assets/environment/island/buildings/wonder_water.png',
  wonderFire: '/assets/environment/island/buildings/wonder_fire.png',
  wonderEarth: '/assets/environment/island/buildings/wonder_earth.png',
  worldGate: '/assets/environment/island/buildings/world_gate.png',
  breedingAltar: '/assets/environment/island/buildings/breeding_altar.png',
} as const;

export const UI_ASSETS = {
  // 10 nút HUD tròn
  btnBattle: '/assets/ui/btn_battle.png',
  btnDungeon: '/assets/ui/btn_dungeon.png',
  btnBreeding: '/assets/ui/btn_breeding.png',
  btnSanctuary: '/assets/ui/btn_sanctuary.png',
  btnStorage: '/assets/ui/btn_storage.png',
  btnExpand: '/assets/ui/btn_expand.png',
  btnDaily: '/assets/ui/btn_daily.png',
  btnEvent: '/assets/ui/btn_event.png',
  btnMail: '/assets/ui/btn_mail.png',
  btnSettings: '/assets/ui/btn_settings.png',
  // Khung & HUD bars
  hudAvatarFrame: '/assets/ui/hud_avatar_frame.png',
  hudResBar: '/assets/ui/hud_res_bar.png',
  barHp: '/assets/ui/bar_hp.png',
  barRage: '/assets/ui/bar_rage.png',
  panelModal: '/assets/ui/panel_modal.png',
  cardOrigin: '/assets/ui/card_origin.png',
  cardVariant: '/assets/ui/card_variant.png',
  cardEmperor: '/assets/ui/card_emperor.png',
  // 6 icon tài nguyên
  resEssence: '/assets/ui/res_essence.png',
  resFruit: '/assets/ui/res_fruit.png',
  resGem: '/assets/ui/res_gem.png',
  resRune: '/assets/ui/res_rune.png',
  resEventShard: '/assets/ui/res_event_shard.png',
  resKey: '/assets/ui/res_key.png',
  // Nút pop & icon phụ
  btnRectJade: '/assets/ui/btn_rect_jade.png',
  btnRectGold: '/assets/ui/btn_rect_gold.png',
  btnRectBlue: '/assets/ui/btn_rect_blue.png',
  btnRectRed: '/assets/ui/btn_rect_red.png',
  btnPillJade: '/assets/ui/btn_pill_jade.png',
  btnPillGold: '/assets/ui/btn_pill_gold.png',
  btnPillBlue: '/assets/ui/btn_pill_blue.png',
  btnPillRed: '/assets/ui/btn_pill_red.png',
  iconClose: '/assets/ui/icon_close.png',
  iconPlus: '/assets/ui/icon_plus.png',
  iconCheck: '/assets/ui/icon_check.png',
  iconBack: '/assets/ui/icon_back.png',
  iconInfo: '/assets/ui/icon_info.png',
  iconSound: '/assets/ui/icon_sound.png',
} as const;

const cache = new Map<string, Texture | null>();
const inflight = new Map<string, Promise<Texture | null>>();

export function getCachedTexture(url: string): Texture | null {
  return cache.get(url) ?? null;
}

export async function loadTextureSafe(url: string): Promise<Texture | null> {
  if (cache.has(url)) return cache.get(url) ?? null;
  const existing = inflight.get(url);
  if (existing) return existing;

  const p = Assets.load<Texture>(url)
    .then((tex) => {
      cache.set(url, tex);
      inflight.delete(url);
      return tex;
    })
    .catch(() => {
      cache.set(url, null);
      inflight.delete(url);
      return null;
    });

  inflight.set(url, p);
  return p;
}
