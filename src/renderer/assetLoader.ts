// Bộ tải và lưu đệm Texture PixiJS v8 cho toàn bộ asset môi trường, công trình & UI mới (GDD v5.3).
import { Assets, Texture } from 'pixi.js';

export const ENV_ASSETS = {
  skyCelDay: '/assets/environment/sky_cel_day.png',
  islandMain: '/assets/environment/islands/island_main.png',
  islandMeadow: '/assets/environment/islands/island_meadow.png',
  islandSanctuary: '/assets/environment/islands/island_sanctuary.png',
  sealRuneLock: '/assets/environment/seal_rune_lock.png',
  skyDay: '/assets/environment/island/sky_day.png',
  cloudWide: '/assets/environment/island/cloud_wide.png',
  cloudFluffy: '/assets/environment/island/cloud_fluffy.png',
  fogLock: '/assets/environment/island/fog_lock.png',
} as const;

export const VFX_ASSETS = {
  petalSakura: '/assets/vfx/petal_sakura.png',
  leafAutumn: '/assets/vfx/leaf_autumn.png',
  wispFire: '/assets/vfx/wisp_fire.png',
  sparkleStar: '/assets/vfx/sparkle_star.png',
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
