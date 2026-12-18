"""
Asset processing pipeline for Long Giới — Dragon Realm (GDD v5.3).
Processes environment & building assets and slices 4 UI sheets into public/assets/.
Uses Pillow + NumPy for flood-fill alpha extraction, enclosed-hole cutout,
halo color decontamination, connected-component slicing, and tight auto-trim.
"""
from __future__ import annotations

import shutil
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
INCOMING = ROOT / "public" / "assets" / "incoming_assets"
if not INCOMING.exists():
    INCOMING = ROOT / "incoming_assets"

ENV_DIR = ROOT / "public" / "assets" / "environment" / "island"
BLDG_DIR = ENV_DIR / "buildings"
UI_DIR = ROOT / "public" / "assets" / "ui"


def ensure_clean_dirs() -> None:
    ENV_DIR.mkdir(parents=True, exist_ok=True)
    BLDG_DIR.mkdir(parents=True, exist_ok=True)
    if UI_DIR.exists():
        shutil.rmtree(UI_DIR)
    UI_DIR.mkdir(parents=True, exist_ok=True)


def remove_white_bg(
    img: Image.Image,
    *,
    tol: float = 34.0,
    soft_band: float = 28.0,
    cut_inner_white_holes: bool = False,
    soft_cloud_mode: bool = False,
) -> Image.Image:
    """Flood-fill white background from borders + color decontamination to remove white halo."""
    rgba = np.array(img.convert("RGBA"), dtype=np.float32)
    h, w, _ = rgba.shape
    rgb = rgba[:, :, :3]
    alpha = rgba[:, :, 3].copy()

    # Sample background from corners (typically pure white 255,255,255)
    corners = np.array([rgb[0, 0], rgb[0, w - 1], rgb[h - 1, 0], rgb[h - 1, w - 1]])
    bg = np.median(corners, axis=0)

    diff = np.linalg.norm(rgb - bg[None, None, :], axis=2)
    sat = rgb.max(axis=2) - rgb.min(axis=2)
    lum = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]

    if soft_cloud_mode:
        # Preserve bright white clouds/foam while removing flat near-pure white exterior
        bg_candidate = (diff < 18.0) & (sat < 14.0) & (lum > 240.0)
    else:
        bg_candidate = (diff < tol) & (sat < 26.0) & (lum > 218.0)

    # BFS flood-fill from all 4 borders
    visited = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        if bg_candidate[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if bg_candidate[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(1, h - 1):
        if bg_candidate[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if bg_candidate[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        y, x = q.popleft()
        if y > 0 and not visited[y - 1, x] and bg_candidate[y - 1, x]:
            visited[y - 1, x] = True
            q.append((y - 1, x))
        if y + 1 < h and not visited[y + 1, x] and bg_candidate[y + 1, x]:
            visited[y + 1, x] = True
            q.append((y + 1, x))
        if x > 0 and not visited[y, x - 1] and bg_candidate[y, x - 1]:
            visited[y, x - 1] = True
            q.append((y, x - 1))
        if x + 1 < w and not visited[y, x + 1] and bg_candidate[y, x + 1]:
            visited[y, x + 1] = True
            q.append((y, x + 1))

    if cut_inner_white_holes:
        # Also remove large enclosed pure-white holes (e.g. hollow arch of world_gate, interior of card frames)
        inner_white = (~visited) & (diff < 16.0) & (sat < 12.0) & (lum > 243.0)
        # Keep only enclosed white components of meaningful area (>= 600 px)
        comp_vis = np.zeros((h, w), dtype=bool)
        ys, xs = np.nonzero(inner_white)
        for sy, sx in zip(ys.tolist(), xs.tolist()):
            if comp_vis[sy, sx]:
                continue
            comp: list[tuple[int, int]] = []
            cq: deque[tuple[int, int]] = deque([(sy, sx)])
            comp_vis[sy, sx] = True
            while cq:
                cy, cx = cq.popleft()
                comp.append((cy, cx))
                for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                    if 0 <= ny < h and 0 <= nx < w and not comp_vis[ny, nx] and inner_white[ny, nx]:
                        comp_vis[ny, nx] = True
                        cq.append((ny, nx))
            if len(comp) >= 600:
                for cy, cx in comp:
                    visited[cy, cx] = True

    alpha[visited] = 0.0

    # 1-2px edge anti-halo & color decontamination
    pad = np.pad(visited, 1, mode="constant", constant_values=True)
    near1 = (
        pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:]
        | pad[:-2, :-2] | pad[:-2, 2:] | pad[2:, :-2] | pad[2:, 2:]
    ) & (~visited)

    if soft_cloud_mode:
        # Smoothly feather cloud/splash edge pixels that are close to white
        edge_factor = np.clip((diff - 12.0) / 36.0, 0.0, 1.0)
        alpha = np.where(near1, np.minimum(alpha, edge_factor * 255.0), alpha)
    else:
        # Soft alpha ramp on near-white fringe pixels + un-premultiply white halo
        fringe = near1 & (diff < tol + soft_band) & (sat < 42.0)
        new_a = np.clip((diff - tol * 0.45) / (soft_band + tol * 0.55), 0.0, 1.0)
        alpha = np.where(fringe, np.minimum(alpha, new_a * 255.0), alpha)

        # Color decontamination on semi-transparent fringe pixels
        a_norm = np.clip(alpha / 255.0, 0.0, 1.0)
        decontam_mask = (a_norm > 0.02) & (a_norm < 0.98) & near1
        safe_a = np.maximum(a_norm, 0.25)[:, :, None]
        cleaned_rgb = np.clip((rgb - bg[None, None, :] * (1.0 - a_norm[:, :, None])) / safe_a, 0.0, 255.0)
        rgb = np.where(decontam_mask[:, :, None], cleaned_rgb, rgb)

    out = np.dstack([np.clip(rgb, 0, 255), np.clip(alpha, 0, 255)]).astype(np.uint8)
    return Image.fromarray(out, mode="RGBA")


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


def find_components(
    alpha_mask: np.ndarray,
    min_area: int = 400,
    merge_dist: int = 0,
) -> list[tuple[int, int, int, int, int]]:
    """Return list of bounding boxes (x0, y0, x1, y1, area) of connected components."""
    h, w = alpha_mask.shape
    # Downscale 2x for fast component detection on large sheets
    ds = 2 if max(h, w) > 900 else 1
    small = alpha_mask[::ds, ::ds]
    sh, sw = small.shape
    vis = np.zeros((sh, sw), dtype=bool)
    boxes: list[list[int]] = []

    ys, xs = np.nonzero(small)
    for sy, sx in zip(ys.tolist(), xs.tolist()):
        if vis[sy, sx]:
            continue
        q: deque[tuple[int, int]] = deque([(sy, sx)])
        vis[sy, sx] = True
        min_x = max_x = sx
        min_y = max_y = sy
        area = 0
        while q:
            cy, cx = q.popleft()
            area += 1
            if cx < min_x:
                min_x = cx
            if cx > max_x:
                max_x = cx
            if cy < min_y:
                min_y = cy
            if cy > max_y:
                max_y = cy
            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                if 0 <= ny < sh and 0 <= nx < sw and not vis[ny, nx] and small[ny, nx]:
                    vis[ny, nx] = True
                    q.append((ny, nx))
        full_area = area * ds * ds
        if full_area >= min_area:
            boxes.append([
                max(0, min_x * ds - ds),
                max(0, min_y * ds - ds),
                min(w, (max_x + 1) * ds + ds),
                min(h, (max_y + 1) * ds + ds),
                full_area,
            ])

    if merge_dist > 0 and len(boxes) > 1:
        merged = True
        while merged:
            merged = False
            out: list[list[int]] = []
            used = [False] * len(boxes)
            for i in range(len(boxes)):
                if used[i]:
                    continue
                b = boxes[i][:]
                used[i] = True
                for j in range(i + 1, len(boxes)):
                    if used[j]:
                        continue
                    c = boxes[j]
                    if (
                        b[0] - merge_dist <= c[2]
                        and c[0] - merge_dist <= b[2]
                        and b[1] - merge_dist <= c[3]
                        and c[1] - merge_dist <= b[3]
                    ):
                        b[0] = min(b[0], c[0])
                        b[1] = min(b[1], c[1])
                        b[2] = max(b[2], c[2])
                        b[3] = max(b[3], c[3])
                        b[4] += c[4]
                        used[j] = True
                        merged = True
                out.append(b)
            boxes = out

    return [(b[0], b[1], b[2], b[3], b[4]) for b in boxes]


def sort_rows(boxes: list[tuple[int, int, int, int, int]], row_tol: int = 80) -> list[list[tuple[int, int, int, int, int]]]:
    """Group bounding boxes into visual rows by center-Y, sorting each row left-to-right."""
    ordered = sorted(boxes, key=lambda b: (b[1] + b[3]) * 0.5)
    rows: list[list[tuple[int, int, int, int, int]]] = []
    for b in ordered:
        cy = (b[1] + b[3]) * 0.5
        if not rows:
            rows.append([b])
            continue
        prev_cy = sum((x[1] + x[3]) * 0.5 for x in rows[-1]) / len(rows[-1])
        if abs(cy - prev_cy) <= row_tol:
            rows[-1].append(b)
        else:
            rows.append([b])
    return [sorted(r, key=lambda b: b[0]) for r in rows]


def process_single_assets() -> None:
    # 1. Direct copy sky_day.png without removing background
    sky_src = INCOMING / "sky_day.png"
    if sky_src.exists():
        shutil.copy2(sky_src, ENV_DIR / "sky_day.png")
        print(f"[COPY] {sky_src.name} -> {ENV_DIR / 'sky_day.png'}")

    island_files = {
        "island_base.png": {"cut_inner_white_holes": False, "soft_cloud_mode": False},
        "island_sub_sanctuary.png": {"cut_inner_white_holes": False, "soft_cloud_mode": False},
        "island_sub_meadow.png": {"cut_inner_white_holes": False, "soft_cloud_mode": False},
        "bridge_floating.png": {"cut_inner_white_holes": False, "soft_cloud_mode": False},
        "territory_lock_marker.png": {"cut_inner_white_holes": False, "soft_cloud_mode": False},
        "water_stream.png": {"cut_inner_white_holes": False, "soft_cloud_mode": True},
        "water_waterfall.png": {"cut_inner_white_holes": False, "soft_cloud_mode": True},
        "water_splash.png": {"cut_inner_white_holes": False, "soft_cloud_mode": True},
        "cloud_wide.png": {"cut_inner_white_holes": False, "soft_cloud_mode": True},
        "cloud_fluffy.png": {"cut_inner_white_holes": False, "soft_cloud_mode": True},
        "fog_lock.png": {"cut_inner_white_holes": False, "soft_cloud_mode": True},
        "prop_sakura.png": {"cut_inner_white_holes": False, "soft_cloud_mode": False},
        "prop_tree_green.png": {"cut_inner_white_holes": False, "soft_cloud_mode": False},
        "prop_lantern.png": {"cut_inner_white_holes": False, "soft_cloud_mode": False},
        "prop_rock_rune.png": {"cut_inner_white_holes": False, "soft_cloud_mode": False},
    }

    bldg_files = {
        "wonder_metal.png": {"cut_inner_white_holes": False, "soft_cloud_mode": False},
        "wonder_wood.png": {"cut_inner_white_holes": False, "soft_cloud_mode": False},
        "wonder_water.png": {"cut_inner_white_holes": False, "soft_cloud_mode": False},
        "wonder_fire.png": {"cut_inner_white_holes": False, "soft_cloud_mode": False},
        "wonder_earth.png": {"cut_inner_white_holes": False, "soft_cloud_mode": False},
        "world_gate.png": {"cut_inner_white_holes": True, "soft_cloud_mode": False},
        "breeding_altar.png": {"cut_inner_white_holes": False, "soft_cloud_mode": False},
    }

    for fname, opts in island_files.items():
        src = INCOMING / fname
        if not src.exists():
            print(f"[WARN] Missing {src}")
            continue
        im = Image.open(src)
        clean = trim_alpha(remove_white_bg(im, **opts), pad=2)
        clean.save(ENV_DIR / fname, optimize=True)
        print(f"[ENV]  {fname} -> {clean.size}")

    for fname, opts in bldg_files.items():
        src = INCOMING / fname
        if not src.exists():
            print(f"[WARN] Missing {src}")
            continue
        im = Image.open(src)
        clean = trim_alpha(remove_white_bg(im, **opts), pad=2)
        clean.save(BLDG_DIR / fname, optimize=True)
        print(f"[BLDG] {fname} -> {clean.size}")


def slice_ui_sheets() -> None:
    # 1. sheet_ui_medallions.png (2 rows x 5 cols)
    med_src = INCOMING / "sheet_ui_medallions.png"
    if med_src.exists():
        clean = remove_white_bg(Image.open(med_src))
        mask = np.array(clean)[:, :, 3] > 20
        boxes = find_components(mask, min_area=3000, merge_dist=18)
        rows = sort_rows(boxes, row_tol=120)
        names = [
            ["btn_battle", "btn_dungeon", "btn_breeding", "btn_sanctuary", "btn_storage"],
            ["btn_expand", "btn_daily", "btn_event", "btn_mail", "btn_settings"],
        ]
        for r_idx, row_names in enumerate(names):
            if r_idx >= len(rows):
                break
            for c_idx, name in enumerate(row_names):
                if c_idx >= len(rows[r_idx]):
                    break
                x0, y0, x1, y1, _ = rows[r_idx][c_idx]
                crop = trim_alpha(clean.crop((x0, y0, x1, y1)), pad=2)
                crop.save(UI_DIR / f"{name}.png", optimize=True)
                print(f"[UI]   {name}.png -> {crop.size}")

    # 2. sheet_ui_buttons.png (4 rows: 4 rect, 4 pill, 4 sq, 6 icons)
    btn_src = INCOMING / "sheet_ui_buttons.png"
    if btn_src.exists():
        clean = remove_white_bg(Image.open(btn_src))
        mask = np.array(clean)[:, :, 3] > 20
        boxes = find_components(mask, min_area=2500, merge_dist=12)
        rows = sort_rows(boxes, row_tol=80)
        names = [
            ["btn_rect_jade", "btn_rect_gold", "btn_rect_blue", "btn_rect_red"],
            ["btn_pill_jade", "btn_pill_gold", "btn_pill_blue", "btn_pill_red"],
            ["btn_sq_jade", "btn_sq_gold", "btn_sq_blue", "btn_sq_red"],
            ["icon_close", "icon_plus", "icon_check", "icon_back", "icon_info", "icon_sound"],
        ]
        for r_idx, row_names in enumerate(names):
            if r_idx >= len(rows):
                break
            for c_idx, name in enumerate(row_names):
                if c_idx >= len(rows[r_idx]):
                    break
                x0, y0, x1, y1, _ = rows[r_idx][c_idx]
                crop = trim_alpha(clean.crop((x0, y0, x1, y1)), pad=2)
                crop.save(UI_DIR / f"{name}.png", optimize=True)
                print(f"[UI]   {name}.png -> {crop.size}")

    # 3. sheet_ui_hud_icons.png (top-left avatar frame, top-right 5 bars, bottom 6 resource icons)
    hud_src = INCOMING / "sheet_ui_hud_icons.png"
    if hud_src.exists():
        raw = Image.open(hud_src)
        clean = remove_white_bg(raw, tol=30.0, soft_band=32.0)
        w, h = clean.size
        split_y = int(h * 0.63)

        # Top region: merge_dist=0 so the 5 stacked right bars stay separate
        top_img = clean.crop((0, 0, w, split_y))
        top_mask = np.array(top_img)[:, :, 3] > 20
        top_boxes = find_components(top_mask, min_area=2000, merge_dist=0)
        top_boxes_by_x = sorted(top_boxes, key=lambda b: b[0])
        if top_boxes_by_x:
            av = top_boxes_by_x[0]
            crop = trim_alpha(top_img.crop(av[:4]), pad=2)
            crop.save(UI_DIR / "hud_avatar_frame.png", optimize=True)
            print(f"[UI]   hud_avatar_frame.png -> {crop.size}")
            right_bars = sorted(top_boxes_by_x[1:], key=lambda b: b[1])
            print(f"       detected {len(right_bars)} right bars")
            if len(right_bars) >= 5:
                for out_name, bar_box in [
                    ("hud_res_bar", right_bars[0]),
                    ("bar_hp", right_bars[3]),
                    ("bar_rage", right_bars[4]),
                ]:
                    bc = trim_alpha(top_img.crop(bar_box[:4]), pad=2)
                    bc.save(UI_DIR / f"{out_name}.png", optimize=True)
                    print(f"[UI]   {out_name}.png -> {bc.size}")

        # Bottom region: 6 resource icons (merge only tight sparkles within 14px)
        bot_img = clean.crop((0, split_y, w, h))
        bot_mask = np.array(bot_img)[:, :, 3] > 18
        bot_boxes = find_components(bot_mask, min_area=250, merge_dist=14)
        bot_boxes = sorted(bot_boxes, key=lambda b: b[4], reverse=True)[:6]
        bot_boxes = sorted(bot_boxes, key=lambda b: b[0])
        res_names = ["res_essence", "res_fruit", "res_gem", "res_rune", "res_event_shard", "res_key"]
        for name, box in zip(res_names, bot_boxes):
            rc = trim_alpha(bot_img.crop(box[:4]), pad=2)
            rc.save(UI_DIR / f"{name}.png", optimize=True)
            print(f"[UI]   {name}.png -> {rc.size}")

    # 4. sheet_ui_frames.png (panel_modal + 3 card frames)
    fr_src = INCOMING / "sheet_ui_frames.png"
    if fr_src.exists():
        raw = Image.open(fr_src)
        clean_outer = remove_white_bg(raw)
        mask = np.array(clean_outer)[:, :, 3] > 20
        boxes = find_components(mask, min_area=8000, merge_dist=0)
        boxes = sorted(boxes, key=lambda b: b[0])
        print(f"       detected {len(boxes)} frame components")
        frame_names = ["panel_modal", "card_origin", "card_variant", "card_emperor"]
        for idx, (name, box) in enumerate(zip(frame_names, boxes)):
            if idx == 0:
                crop = trim_alpha(clean_outer.crop(box[:4]), pad=2)
            else:
                # Re-process card frames with inner white hole cutout so dragon portraits show through!
                sub_raw = raw.crop(box[:4])
                crop = trim_alpha(remove_white_bg(sub_raw, cut_inner_white_holes=True), pad=2)
            crop.save(UI_DIR / f"{name}.png", optimize=True)
            print(f"[UI]   {name}.png -> {crop.size}")


if __name__ == "__main__":
    import sys
    print(f"Source incoming_assets: {INCOMING}")
    if "--ui-only" in sys.argv:
        UI_DIR.mkdir(parents=True, exist_ok=True)
        slice_ui_sheets()
    else:
        ensure_clean_dirs()
        process_single_assets()
        slice_ui_sheets()
    print("DONE! All assets processed cleanly.")
