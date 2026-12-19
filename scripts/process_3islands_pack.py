"""
Xử lý bộ 6 asset độ nét gốc (3 Đảo độc lập 16:9, Bầu trời cel-shading, Ấn Khóa Cổ Ngữ, VFX sheet 2x2):
- public/assets/environment/islands/{island_main,island_meadow,island_sanctuary}.png (tách nền, khử halo, xóa góc dưới-phải, GIỮ NGUYÊN khung 16:9)
- public/assets/environment/sky_cel_day.png (crop 7% phải & đáy -> 1920x1080 Lanczos)
- public/assets/environment/seal_rune_lock.png (tách nền, xóa watermark góc dưới-phải, trim vuông căn giữa)
- public/assets/vfx/{petal_sakura,leaf_autumn,wisp_fire,sparkle_star}.png (cắt 2x2, tách nền, trim gọn)
- Xóa sạch thư mục incoming_assets/ sau khi hoàn tất.
"""
from __future__ import annotations

import shutil
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
IN_DIR = ROOT / "public" / "assets" / "incoming_assets"
if not IN_DIR.exists():
    IN_DIR = ROOT / "incoming_assets"

OUT_ENV = ROOT / "public" / "assets" / "environment"
OUT_ISLANDS = OUT_ENV / "islands"
OUT_VFX = ROOT / "public" / "assets" / "vfx"


def remove_bg_clean(img: Image.Image, tol: float = 34.0, soft: float = 24.0) -> Image.Image:
    """Tách nền sạch từ 4 biên (flood-fill BFS) + khử viền trắng/halo color decontamination."""
    rgba = img.convert("RGBA")
    arr = np.array(rgba, dtype=np.float32)
    h, w, _ = arr.shape

    # Nếu ảnh đã có kênh alpha trong suốt sẵn ở các góc -> chỉ khử halo nhẹ
    corners_a = [arr[2, 2, 3], arr[2, w - 3, 3], arr[h - 3, 2, 3], arr[h - 3, w - 3, 3]]
    if np.mean(corners_a) < 20:
        return rgba

    # Lấy màu nền chuẩn từ 4 góc (ưu tiên 3 góc trên-trái, trên-phải, dưới-trái để tránh watermark góc dưới-phải)
    border_samples = np.concatenate([
        arr[0:6, 0:6, :3].reshape(-1, 3),
        arr[0:6, w - 6:w, :3].reshape(-1, 3),
        arr[h - 6:h, 0:6, :3].reshape(-1, 3),
    ], axis=0)
    bg_rgb = np.median(border_samples, axis=0)

    rgb = arr[:, :, :3]
    dist = np.linalg.norm(rgb - bg_rgb, axis=2)

    # Flood-fill từ toàn bộ 4 mép ảnh cho các pixel gần màu nền
    bg_mask = np.zeros((h, w), dtype=bool)
    seed_thresh = tol + soft
    q: deque[tuple[int, int]] = deque()

    for x in range(w):
        if dist[0, x] < seed_thresh:
            bg_mask[0, x] = True
            q.append((0, x))
        if dist[h - 1, x] < seed_thresh:
            bg_mask[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if dist[y, 0] < seed_thresh and not bg_mask[y, 0]:
            bg_mask[y, 0] = True
            q.append((y, 0))
        if dist[y, w - 1] < seed_thresh and not bg_mask[y, w - 1]:
            bg_mask[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not bg_mask[ny, nx]:
                if dist[ny, nx] < seed_thresh:
                    bg_mask[ny, nx] = True
                    q.append((ny, nx))

    alpha = arr[:, :, 3].copy()
    # Vùng nền chắc chắn -> alpha = 0
    hard_bg = bg_mask & (dist <= tol)
    alpha[hard_bg] = 0.0

    # Vùng chuyển tiếp chống răng cưa -> feather mềm + khử halo màu nền
    edge_bg = bg_mask & (dist > tol) & (dist < seed_thresh)
    if np.any(edge_bg):
        t = np.clip((dist[edge_bg] - tol) / max(1.0, soft), 0.0, 1.0)
        alpha[edge_bg] = alpha[edge_bg] * (t * t)
        # Halo color decontamination: gỡ màu nền trộn vào biên
        a_norm = np.clip(alpha[edge_bg] / 255.0, 0.05, 1.0)[:, None]
        fg_rgb = (rgb[edge_bg] - (1.0 - a_norm) * bg_rgb) / a_norm
        arr[edge_bg, :3] = np.clip(fg_rgb, 0.0, 255.0)

    # Khử thêm 1px viền ngoài sát nền (decontaminate rim)
    arr[:, :, 3] = np.clip(alpha, 0.0, 255.0)
    return Image.fromarray(arr.astype(np.uint8), "RGBA")


def clear_bottom_right(img: Image.Image, x_frac: float = 0.90, y_frac: float = 0.88) -> Image.Image:
    arr = np.array(img.convert("RGBA"))
    h, w, _ = arr.shape
    x0 = int(w * x_frac)
    y0 = int(h * y_frac)
    arr[y0:, x0:, 3] = 0
    return Image.fromarray(arr, "RGBA")


def trim_alpha(img: Image.Image, pad: int = 2) -> Image.Image:
    arr = np.array(img.convert("RGBA"))
    ys, xs = np.where(arr[:, :, 3] > 8)
    if len(xs) == 0:
        return img
    y0 = max(0, int(ys.min()) - pad)
    y1 = min(arr.shape[0], int(ys.max()) + 1 + pad)
    x0 = max(0, int(xs.min()) - pad)
    x1 = min(arr.shape[1], int(xs.max()) + 1 + pad)
    return img.crop((x0, y0, x1, y1))


def trim_square_centered(img: Image.Image, pad: int = 6) -> Image.Image:
    cropped = trim_alpha(img, pad=pad)
    cw, ch = cropped.size
    side = max(cw, ch)
    out = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    out.paste(cropped, ((side - cw) // 2, (side - ch) // 2))
    return out


def main() -> None:
    OUT_ISLANDS.mkdir(parents=True, exist_ok=True)
    OUT_VFX.mkdir(parents=True, exist_ok=True)

    # 1. 3 Đảo độc lập — ưu tiên island_main.png.png nếu tồn tại (file mới nhất 1.85MB)
    island_sources = {
        "island_main.png": IN_DIR / "island_main.png.png" if (IN_DIR / "island_main.png.png").exists() else IN_DIR / "island_main.png",
        "island_meadow.png": IN_DIR / "island_meadow.png",
        "island_sanctuary.png": IN_DIR / "island_sanctuary.png",
    }
    for out_name, src in island_sources.items():
        im = Image.open(src)
        orig_size = im.size
        cleaned = clear_bottom_right(remove_bg_clean(im, tol=36.0, soft=26.0), 0.90, 0.88)
        dst = OUT_ISLANDS / out_name
        cleaned.save(dst, optimize=True)
        print(f"OK island: {dst.relative_to(ROOT)} (size={orig_size}, kept 16:9 canvas)")

    # 2. Bầu trời sky_cel_day.png -> crop 7% phải & 7% đáy (giữ 16:9), resize Lanczos 1920x1080
    sky_src = IN_DIR / "sky_cel_day.png"
    sky = Image.open(sky_src).convert("RGB")
    sw, sh = sky.size
    sky_cropped = sky.crop((0, 0, int(round(sw * 0.93)), int(round(sh * 0.93))))
    sky_1080 = sky_cropped.resize((1920, 1080), Image.Resampling.LANCZOS)
    sky_dst = OUT_ENV / "sky_cel_day.png"
    sky_1080.save(sky_dst, optimize=True)
    print(f"OK sky: {sky_dst.relative_to(ROOT)} ({sw}x{sh} -> 1920x1080)")

    # 3. Ấn Khóa Cổ Ngữ seal_rune_lock.png -> tách nền, xóa góc dưới-phải, trim vuông căn giữa
    seal_src = IN_DIR / "seal_rune_lock.png"
    seal = Image.open(seal_src)
    seal_clean = trim_square_centered(clear_bottom_right(remove_bg_clean(seal, tol=38.0, soft=28.0), 0.88, 0.86), pad=8)
    seal_dst = OUT_ENV / "seal_rune_lock.png"
    seal_clean.save(seal_dst, optimize=True)
    print(f"OK seal: {seal_dst.relative_to(ROOT)} (size={seal_clean.size})")

    # 4. Bảng hạt VFX 2x2 -> 4 file riêng
    vfx_src = IN_DIR / "vfx_particles_sheet.png"
    sheet = Image.open(vfx_src)
    vw, vh = sheet.size
    hw, hh = vw // 2, vh // 2
    cells = [
        ("petal_sakura.png", (0, 0, hw, hh)),
        ("leaf_autumn.png", (hw, 0, vw, hh)),
        ("wisp_fire.png", (0, hh, hw, vh)),
        ("sparkle_star.png", (hw, hh, vw, vh)),
    ]
    for name, box in cells:
        cell = sheet.crop(box)
        if name == "sparkle_star.png":
            cell = clear_bottom_right(cell, 0.84, 0.82)
        cleaned = trim_alpha(remove_bg_clean(cell, tol=36.0, soft=24.0), pad=2)
        dst = OUT_VFX / name
        cleaned.save(dst, optimize=True)
        print(f"OK vfx: {dst.relative_to(ROOT)} (size={cleaned.size})")

    # 5. Xóa sạch thư mục incoming_assets/
    for folder in (ROOT / "public" / "assets" / "incoming_assets", ROOT / "incoming_assets"):
        if folder.exists():
            shutil.rmtree(folder)
            print(f"Đã xóa thư mục tạm: {folder.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
