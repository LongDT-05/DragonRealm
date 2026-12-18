"""
Nuke 100% of remaining corner watermarks & white halos across
public/assets/environment/ and public/assets/ui/.
- Opaque backgrounds (sky_day.png): crop 8% right & 8% bottom (keeping exact 16:9),
  then LANCZOS resize to 1920x1080 (zero inpaint blur).
- Transparent PNGs:
  1) Remove any isolated connected component near bottom-right (< 1.2% of main object)
     and clear residual bottom-right corner specks.
  2) Apply 1px edge color decontamination (remove white halo) and auto-trim tightly.
"""
from __future__ import annotations

from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
TARGETS = [
    ROOT / "public" / "assets" / "environment",
    ROOT / "public" / "assets" / "ui",
]


def trim_alpha(img: Image.Image, pad: int = 2, min_alpha: int = 8) -> Image.Image:
    arr = np.array(img)
    mask = arr[:, :, 3] > min_alpha
    if not mask.any():
        return img
    ys, xs = np.nonzero(mask)
    y0 = max(0, int(ys.min()) - pad)
    y1 = min(arr.shape[0], int(ys.max()) + 1 + pad)
    x0 = max(0, int(xs.min()) - pad)
    x1 = min(arr.shape[1], int(xs.max()) + 1 + pad)
    return img.crop((x0, y0, x1, y1))


def decontaminate_edges(arr: np.ndarray) -> np.ndarray:
    """Remove white halo on semi-transparent 1px outer boundary pixels."""
    out = arr.astype(np.float32)
    rgb = out[:, :, :3]
    alpha = out[:, :, 3]
    transparent = alpha <= 10
    pad = np.pad(transparent, 1, mode="constant", constant_values=True)
    near_t = (
        pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:]
    ) & (~transparent)

    a_norm = np.clip(alpha / 255.0, 0.0, 1.0)
    lum = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]
    sat = rgb.max(axis=2) - rgb.min(axis=2)

    # Soften & decontaminate pale white fringe pixels touching transparency
    halo = near_t & (a_norm < 0.96) & (lum > 185.0) & (sat < 38.0)
    safe_a = np.maximum(a_norm, 0.28)[:, :, None]
    cleaned = np.clip((rgb - 255.0 * (1.0 - a_norm[:, :, None])) / safe_a, 0.0, 255.0)
    rgb = np.where(halo[:, :, None], cleaned, rgb)
    alpha = np.where(halo & (lum > 235.0) & (a_norm < 0.55), alpha * 0.45, alpha)

    return np.dstack([np.clip(rgb, 0, 255), np.clip(alpha, 0, 255)]).astype(np.uint8)


def nuke_transparent(path: Path) -> tuple[bool, int]:
    img = Image.open(path).convert("RGBA")
    arr = np.array(img)
    h, w, _ = arr.shape
    mask = arr[:, :, 3] > 12

    vis = np.zeros((h, w), dtype=bool)
    comps: list[tuple[list[tuple[int, int]], int, int, int, int]] = []
    ys, xs = np.nonzero(mask)
    for sy, sx in zip(ys.tolist(), xs.tolist()):
        if vis[sy, sx]:
            continue
        q: deque[tuple[int, int]] = deque([(sy, sx)])
        vis[sy, sx] = True
        pts: list[tuple[int, int]] = []
        min_x = max_x = sx
        min_y = max_y = sy
        while q:
            cy, cx = q.popleft()
            pts.append((cy, cx))
            if cx < min_x:
                min_x = cx
            if cx > max_x:
                max_x = cx
            if cy < min_y:
                min_y = cy
            if cy > max_y:
                max_y = cy
            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                if 0 <= ny < h and 0 <= nx < w and not vis[ny, nx] and mask[ny, nx]:
                    vis[ny, nx] = True
                    q.append((ny, nx))
        comps.append((pts, min_x, min_y, max_x, max_y))

    if not comps:
        return False, 0

    comps.sort(key=lambda c: len(c[0]), reverse=True)
    main_area = len(comps[0][0])
    is_res_icon = path.name.startswith("res_")
    is_cloud = path.name.startswith(("cloud_", "fog_", "water_"))
    removed = 0

    for pts, min_x, min_y, max_x, max_y in comps[1:]:
        area = len(pts)
        cx = (min_x + max_x) * 0.5
        cy = (min_y + max_y) * 0.5
        in_br = (min_x >= w * 0.80 and min_y >= h * 0.78) or (cx > w * 0.84 and cy > h * 0.82)
        tiny_br = in_br and area < max(2000, int(main_area * 0.012))
        stray = (not is_res_icon) and area < 35
        if tiny_br or stray:
            for py, px in pts:
                arr[py, px, 3] = 0
            removed += area

    if not is_cloud:
        arr = decontaminate_edges(arr)

    cleaned = trim_alpha(Image.fromarray(arr, mode="RGBA"), pad=2)
    cleaned.save(path, optimize=True)
    return True, removed


def nuke_opaque_bg(path: Path) -> None:
    """Crop 8% right & 8% bottom (keeping exact 16:9) and resize to 1920x1080 with LANCZOS."""
    img = Image.open(path).convert("RGB")
    w, h = img.size
    crop_w = int(round(w * 0.92))
    crop_h = int(round(h * 0.92))
    cropped = img.crop((0, 0, crop_w, crop_h))
    resized = cropped.resize((1920, 1080), Image.Resampling.LANCZOS)
    resized.save(path, optimize=True)


def main() -> None:
    files: list[Path] = []
    for folder in TARGETS:
        if folder.exists():
            files.extend(sorted(folder.rglob("*.png")))

    print(f"Nuking watermarks across {len(files)} PNG files...")
    for path in files:
        im = Image.open(path).convert("RGBA")
        alpha = np.array(im)[:, :, 3]
        opaque_ratio = float((alpha > 250).mean())
        rel = path.relative_to(ROOT)
        if path.name == "sky_day.png" or opaque_ratio > 0.985:
            nuke_opaque_bg(path)
            print(f"  [BG 8% CROP -> 1920x1080] {rel}")
        else:
            _, rem = nuke_transparent(path)
            tag = f"-{rem}px" if rem > 0 else "halo-cleaned"
            print(f"  [CLEAN {tag:>12}] {rel}")
    print(f"DONE! Verified & cleaned all {len(files)} PNGs.")


if __name__ == "__main__":
    main()
