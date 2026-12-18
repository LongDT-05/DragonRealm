"""
Remove bottom-right watermarks & isolated stray specks from all PNGs in
public/assets/environment/ and public/assets/ui/.
- Transparent PNGs: remove isolated bottom-right components (x > 88% w, y > 86% h)
  and tiny disconnected specks, then auto-trim tightly.
- Opaque backgrounds (e.g. sky_day.png): crop 5% right & 5% bottom (preserving 16:9)
  and resize to 1920x1080 with LANCZOS.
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


def clean_transparent_png(path: Path) -> tuple[bool, int]:
    """Return (modified, removed_pixels)."""
    img = Image.open(path).convert("RGBA")
    arr = np.array(img)
    h, w, _ = arr.shape
    alpha = arr[:, :, 3]
    mask = alpha > 12

    # Connected components on full resolution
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
    removed = 0

    for pts, min_x, min_y, max_x, max_y in comps[1:]:
        area = len(pts)
        cx = (min_x + max_x) * 0.5
        cy = (min_y + max_y) * 0.5
        in_br_corner = (min_x >= w * 0.84 and min_y >= h * 0.82) or (cx > w * 0.88 and cy > h * 0.86)
        is_tiny_speck = (not is_res_icon) and area < max(45, int(main_area * 0.0008))
        if (in_br_corner and area < main_area * 0.25) or is_tiny_speck:
            for py, px in pts:
                arr[py, px, 3] = 0
            removed += area

    if removed == 0:
        return False, 0

    cleaned = trim_alpha(Image.fromarray(arr, mode="RGBA"), pad=2)
    cleaned.save(path, optimize=True)
    return True, removed


def clean_opaque_bg(path: Path) -> bool:
    """Crop 5% right and 5% bottom (preserving 16:9) and resize to 1920x1080 with LANCZOS."""
    img = Image.open(path).convert("RGB")
    w, h = img.size
    crop_w = int(round(w * 0.95))
    crop_h = int(round(h * 0.95))
    cropped = img.crop((0, 0, crop_w, crop_h))
    resized = cropped.resize((1920, 1080), Image.Resampling.LANCZOS)
    resized.save(path, optimize=True)
    return True


def main() -> None:
    files: list[Path] = []
    for folder in TARGETS:
        if folder.exists():
            files.extend(sorted(folder.rglob("*.png")))

    print(f"Scanning {len(files)} PNG files...")
    cleaned_list: list[str] = []
    for path in files:
        im = Image.open(path).convert("RGBA")
        alpha = np.array(im)[:, :, 3]
        opaque_ratio = float((alpha > 250).mean())
        rel = path.relative_to(ROOT)

        if path.name == "sky_day.png" or opaque_ratio > 0.985:
            clean_opaque_bg(path)
            cleaned_list.append(f"[BG-CROP 1920x1080] {rel}")
            print(f"  [BG]    {rel} -> cropped 5% right/bottom & resized 1920x1080")
        else:
            mod, rem = clean_transparent_png(path)
            if mod:
                cleaned_list.append(f"[CLEANED -{rem}px] {rel}")
                print(f"  [CLEAN] {rel} -> removed {rem} isolated/corner px & trimmed")
            else:
                print(f"  [OK]    {rel} -> already clean")

    print(f"\nSummary: {len(cleaned_list)}/{len(files)} files updated.")


if __name__ == "__main__":
    main()
