// Bộ tải và lưu đệm Texture PixiJS v8 cho public/assets/, kèm chroma-key & feather mượt khử viền chữ nhật Đảo Mây.
import { Assets, Texture } from 'pixi.js';
import type { Element } from '../data/dragons';

export const ENV_ASSETS = {
  island: '/assets/environment/island/main_floating_island.png',
  sky: '/assets/environment/island/sky_backdrop.png',
  astralSky: '/assets/environment/island/astral_sky_bg.png',
  clouds: '/assets/environment/island/parallax_clouds.png',
  decals: '/assets/environment/island/elemental_decals.png',
  shrinesSheet: '/assets/environment/island/elemental_shrines_sheet.png',
  stormArena: '/assets/environment/island/storm_arena_bg.png',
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

function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

/**
 * Nạp ảnh Đảo Mây với chroma-key flood-fill từ 4 mép ảnh + feather mượt 18px
 * để khử triệt để nền trời vàng nhạt dạng chữ nhật khi đặt lên bầu trời hoàng hôn / ngân hà.
 */
export async function loadIslandCutoutTexture(url: string): Promise<Texture | null> {
  const key = `cutout:${url}`;
  if (cache.has(key)) return cache.get(key) ?? null;
  const existing = inflight.get(key);
  if (existing) return existing;

  const p = loadHtmlImage(url)
    .then((img) => {
      const maxDim = 1536;
      const ratio = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const w = Math.max(1, Math.round(img.naturalWidth * ratio));
      const h = Math.max(1, Math.round(img.naturalHeight * ratio));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return Texture.from(img);
      ctx.drawImage(img, 0, 0, w, h);

      const imageData = ctx.getImageData(0, 0, w, h);
      const data = imageData.data;

      // Lấy mẫu màu nền ở 4 góc ảnh
      const corners = [
        [4, 4], [w - 5, 4], [4, h - 5], [w - 5, h - 5],
      ];
      let bgR = 0, bgG = 0, bgB = 0, opaqueCorners = 0;
      for (const [cx, cy] of corners) {
        const idx = (Math.max(0, Math.min(h - 1, cy)) * w + Math.max(0, Math.min(w - 1, cx))) * 4;
        if (data[idx + 3] > 20) {
          bgR += data[idx];
          bgG += data[idx + 1];
          bgB += data[idx + 2];
          opaqueCorners++;
        }
      }

      const total = w * h;
      const bgMask = new Uint8Array(total); // 1 = nền trời bị lọc bỏ

      if (opaqueCorners > 0) {
        bgR /= opaqueCorners;
        bgG /= opaqueCorners;
        bgB /= opaqueCorners;

        const isSkyPixel = (idx4: number) => {
          const a = data[idx4 + 3];
          if (a < 18) return true;
          const r = data[idx4], g = data[idx4 + 1], b = data[idx4 + 2];
          const dr = r - bgR, dg = g - bgG, db = b - bgB;
          const distBg = Math.sqrt(dr * dr + dg * dg + db * db);
          if (distBg < 72) return true;
          // Lọc thêm dải trời sáng vàng/kem/xanh nhạt liền mạch ở viền ngoài
          const maxC = Math.max(r, g, b);
          const minC = Math.min(r, g, b);
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          const sat = maxC === 0 ? 0 : (maxC - minC) / maxC;
          return lum > 186 && sat < 0.34;
        };

        // BFS flood-fill từ 4 viền ngoài vào để chỉ xóa nền trời, không đục lỗ trong đảo
        const queue = new Int32Array(total);
        let head = 0, tail = 0;
        const pushIfSky = (x: number, y: number) => {
          const pIdx = y * w + x;
          if (bgMask[pIdx]) return;
          if (isSkyPixel(pIdx * 4)) {
            bgMask[pIdx] = 1;
            queue[tail++] = pIdx;
          }
        };
        for (let x = 0; x < w; x++) { pushIfSky(x, 0); pushIfSky(x, h - 1); }
        for (let y = 1; y < h - 1; y++) { pushIfSky(0, y); pushIfSky(w - 1, y); }

        while (head < tail) {
          const pIdx = queue[head++];
          const x = pIdx % w;
          const y = (pIdx - x) / w;
          if (x > 0) pushIfSky(x - 1, y);
          if (x + 1 < w) pushIfSky(x + 1, y);
          if (y > 0) pushIfSky(x, y - 1);
          if (y + 1 < h) pushIfSky(x, y + 1);
        }
      }

      // Tính khoảng cách tới vùng nền bị xóa (2-pass Chamfer) để feather mượt 18px ở rìa
      const FEATHER = 18;
      const dist = new Uint8Array(total);
      for (let i = 0; i < total; i++) {
        dist[i] = bgMask[i] ? 0 : FEATHER + 1;
      }
      // Pass 1: top-left -> bottom-right
      for (let y = 0; y < h; y++) {
        const row = y * w;
        for (let x = 0; x < w; x++) {
          const i = row + x;
          let d = dist[i];
          if (d === 0) continue;
          if (x > 0 && dist[i - 1] + 1 < d) d = dist[i - 1] + 1;
          if (y > 0 && dist[i - w] + 1 < d) d = dist[i - w] + 1;
          dist[i] = d;
        }
      }
      // Pass 2: bottom-right -> top-left
      for (let y = h - 1; y >= 0; y--) {
        const row = y * w;
        for (let x = w - 1; x >= 0; x--) {
          const i = row + x;
          let d = dist[i];
          if (d === 0) continue;
          if (x + 1 < w && dist[i + 1] + 1 < d) d = dist[i + 1] + 1;
          if (y + 1 < h && dist[i + w] + 1 < d) d = dist[i + w] + 1;
          dist[i] = d;
        }
      }

      // Áp dụng alpha feather mượt + làm mềm 16px sát cạnh khung ảnh để tuyệt đối không còn viền vuông
      const EDGE_FADE = 16;
      for (let y = 0; y < h; y++) {
        const dy = Math.min(y, h - 1 - y);
        const row = y * w;
        for (let x = 0; x < w; x++) {
          const i = row + x;
          const idx4 = i * 4;
          const d = dist[i];
          if (d === 0) {
            data[idx4 + 3] = 0;
            continue;
          }
          let alphaFactor = 1;
          if (d <= FEATHER) {
            const u = d / FEATHER;
            alphaFactor = u * u * (3 - 2 * u); // smoothstep
          }
          const dx = Math.min(x, w - 1 - x);
          const edgeD = Math.min(dx, dy);
          if (edgeD < EDGE_FADE) {
            const eu = edgeD / EDGE_FADE;
            alphaFactor *= eu * eu * (3 - 2 * eu);
          }
          if (alphaFactor < 1) {
            data[idx4 + 3] = Math.round(data[idx4 + 3] * alphaFactor);
          }
        }
      }

      ctx.putImageData(imageData, 0, 0);
      const tex = Texture.from(canvas);
      cache.set(key, tex);
      inflight.delete(key);
      return tex;
    })
    .catch(() => {
      cache.set(key, null);
      inflight.delete(key);
      return null;
    });

  inflight.set(key, p);
  return p;
}

/** Khử nền đồng màu ở 4 góc của một canvas slice (dùng cho sprite sheet trụ & mây nếu chưa có alpha) */
function cleanOpaqueBackground(canvas: HTMLCanvasElement, featherPx = 5, tol = 52) {
  const w = canvas.width, h = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  const corners = [[2, 2], [w - 3, 2], [2, h - 3], [w - 3, h - 3]];
  let bgR = 0, bgG = 0, bgB = 0, opaque = 0;
  for (const [cx, cy] of corners) {
    const idx = (Math.max(0, Math.min(h - 1, cy)) * w + Math.max(0, Math.min(w - 1, cx))) * 4;
    if (data[idx + 3] > 25) {
      bgR += data[idx]; bgG += data[idx + 1]; bgB += data[idx + 2]; opaque++;
    }
  }
  if (opaque === 0) return; // Đã có nền trong suốt sẵn
  bgR /= opaque; bgG /= opaque; bgB /= opaque;

  const total = w * h;
  const mask = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0, tail = 0;

  const isBg = (idx4: number) => {
    if (data[idx4 + 3] < 20) return true;
    const dr = data[idx4] - bgR, dg = data[idx4 + 1] - bgG, db = data[idx4 + 2] - bgB;
    return Math.sqrt(dr * dr + dg * dg + db * db) < tol;
  };
  const push = (x: number, y: number) => {
    const p = y * w + x;
    if (mask[p]) return;
    if (isBg(p * 4)) { mask[p] = 1; queue[tail++] = p; }
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 1; y < h - 1; y++) { push(0, y); push(w - 1, y); }
  while (head < tail) {
    const p = queue[head++];
    const x = p % w, y = (p - x) / w;
    if (x > 0) push(x - 1, y);
    if (x + 1 < w) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y + 1 < h) push(x, y + 1);
  }

  const dist = new Uint8Array(total);
  for (let i = 0; i < total; i++) dist[i] = mask[i] ? 0 : featherPx + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const i = row + x;
      let d = dist[i]; if (!d) continue;
      if (x > 0 && dist[i - 1] + 1 < d) d = dist[i - 1] + 1;
      if (y > 0 && dist[i - w] + 1 < d) d = dist[i - w] + 1;
      dist[i] = d;
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    const row = y * w;
    for (let x = w - 1; x >= 0; x--) {
      const i = row + x;
      let d = dist[i]; if (!d) continue;
      if (x + 1 < w && dist[i + 1] + 1 < d) d = dist[i + 1] + 1;
      if (y + 1 < h && dist[i + w] + 1 < d) d = dist[i + w] + 1;
      dist[i] = d;
    }
  }
  for (let i = 0; i < total; i++) {
    const d = dist[i];
    if (d === 0) data[i * 4 + 3] = 0;
    else if (d <= featherPx) {
      const u = d / featherPx;
      data[i * 4 + 3] = Math.round(data[i * 4 + 3] * (u * u * (3 - 2 * u)));
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

let shrineCache: Partial<Record<Element, Texture>> | null = null;

/**
 * Nạp 5 trụ nguyên tố vẽ tay từ elemental_shrines_sheet.png (cắt 5 phần ngang bằng nhau: Kim, Mộc, Thủy, Hỏa, Thổ).
 */
export async function loadShrineTextures(): Promise<Partial<Record<Element, Texture>>> {
  if (shrineCache) return shrineCache;
  const order: Element[] = ['kim', 'moc', 'thuy', 'hoa', 'tho'];
  const out: Partial<Record<Element, Texture>> = {};
  try {
    const img = await loadHtmlImage(ENV_ASSETS.shrinesSheet);
    const sliceW = Math.floor(img.naturalWidth / 5);
    const sliceH = img.naturalHeight;
    if (sliceW > 4 && sliceH > 4) {
      const targetH = Math.min(360, sliceH);
      const scale = targetH / sliceH;
      const cw = Math.max(1, Math.round(sliceW * scale));
      const ch = Math.max(1, Math.round(sliceH * scale));
      order.forEach((el, idx) => {
        const c = document.createElement('canvas');
        c.width = cw; c.height = ch;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, idx * sliceW, 0, sliceW, sliceH, 0, 0, cw, ch);
        cleanOpaqueBackground(c, 6, 56);
        out[el] = Texture.from(c);
      });
    }
  } catch {
    // Fallback an toàn nếu sheet chưa tải được
  }
  shrineCache = out;
  return out;
}

let cloudCache: Texture[] | null = null;

/** Nạp các cụm mây từ parallax_clouds.png (tách 3 tầng mây mềm mại cho parallax 3 lớp) */
export async function loadParallaxCloudTextures(): Promise<Texture[]> {
  if (cloudCache) return cloudCache;
  const out: Texture[] = [];
  try {
    const img = await loadHtmlImage(ENV_ASSETS.clouds);
    const maxDim = 1024;
    const ratio = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round(img.naturalWidth * ratio));
    const h = Math.max(1, Math.round(img.naturalHeight * ratio));
    const full = document.createElement('canvas');
    full.width = w; full.height = h;
    const fctx = full.getContext('2d', { willReadFrequently: true });
    if (fctx) {
      fctx.drawImage(img, 0, 0, w, h);
      cleanOpaqueBackground(full, 12, 62);
      // Tách 3 cụm mây theo chiều dọc hoặc ngang tùy tỷ lệ ảnh
      const horizontal = w >= h * 1.4;
      for (let i = 0; i < 3; i++) {
        const cw = horizontal ? Math.floor(w / 3) : w;
        const ch = horizontal ? h : Math.floor(h / 3);
        const c = document.createElement('canvas');
        c.width = cw; c.height = ch;
        const ctx = c.getContext('2d');
        if (!ctx) continue;
        ctx.drawImage(full, horizontal ? i * cw : 0, horizontal ? 0 : i * ch, cw, ch, 0, 0, cw, ch);
        out.push(Texture.from(c));
      }
    }
  } catch {
    // Fallback sang mây thủ tục
  }
  cloudCache = out;
  return out;
}
