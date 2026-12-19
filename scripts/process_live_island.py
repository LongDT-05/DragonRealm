"""
Xử lý video đảo động (Live Animated Map) cho Long Giới — Dragon Realm:
1. Crop 94% từ góc trên-trái (giữ tỷ lệ 16:9, loại bỏ watermark góc dưới-phải), scale Lanczos 1920x1080 @ 30fps.
2. Tạo vòng lặp mượt không khựng hình (Seamless Crossfade Loop 1.2s dissolve).
3. Xuất:
   - public/assets/environment/island/island_live.mp4  (H.264 faststart, không âm thanh)
   - public/assets/environment/island/island_live.webm (VP9, tối ưu < 5MB, không âm thanh)
   - public/assets/environment/island/island_live_poster.jpg (khung hình đầu tiên khớp video)
4. Xóa file raw đầu vào sau khi xử lý thành công.
"""
from __future__ import annotations

import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "assets" / "environment" / "island"
CANDIDATE_INPUTS = [
    ROOT / "incoming_assets" / "island_live_raw.mp4",
    ROOT / "incoming_assets" / "island_live_raw.mp4.mp4",
    ROOT / "public" / "assets" / "incoming_assets" / "island_live_raw.mp4",
    ROOT / "public" / "assets" / "incoming_assets" / "island_live_raw.mp4.mp4",
]


def get_ffmpeg() -> str:
    exe = shutil.which("ffmpeg")
    if exe:
        return exe
    try:
        import imageio_ffmpeg  # type: ignore
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception as exc:
        raise RuntimeError("Không tìm thấy ffmpeg (cũng không có imageio-ffmpeg).") from exc


def find_input() -> Path:
    for p in CANDIDATE_INPUTS:
        if p.is_file():
            return p
    raise FileNotFoundError(
        "Không tìm thấy file island_live_raw.mp4 trong incoming_assets/ hoặc public/assets/incoming_assets/."
    )


def probe_duration(ffmpeg: str, src: Path) -> float:
    proc = subprocess.run(
        [ffmpeg, "-i", str(src)],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="ignore",
    )
    m = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", proc.stderr)
    if not m:
        raise RuntimeError(f"Không đọc được thời lượng video từ ffmpeg:\n{proc.stderr[-600:]}")
    h, mn, sec = int(m.group(1)), int(m.group(2)), float(m.group(3))
    return h * 3600 + mn * 60 + sec


def run_ffmpeg(cmd: list[str], label: str) -> None:
    print(f"[ffmpeg] {label}...")
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="ignore")
    if proc.returncode != 0:
        raise RuntimeError(f"Lỗi {label} (code {proc.returncode}):\n{proc.stderr[-1200:]}")


def build_filter_complex(duration: float, fade: float = 1.2) -> str:
    # Crop 94% từ góc trên-trái (bội số của 2), scale Lanczos 1920x1080 @ 30fps
    base = (
        "[0:v]crop=floor(iw*0.94/2)*2:floor(ih*0.94/2)*2:0:0,"
        "scale=1920:1080:flags=lanczos,fps=30,setsar=1,format=yuv420p"
    )
    if duration <= fade * 2 + 0.4:
        # Video quá ngắn để crossfade 1.2s -> điều chỉnh fade nhỏ lại
        fade = max(0.3, round(duration * 0.2, 2))
    offset = round(duration - 2.0 * fade, 3)
    return (
        f"{base},split=2[vbody][vhead];"
        f"[vbody]trim=start={fade}:end={duration:.3f},setpts=PTS-STARTPTS[body];"
        f"[vhead]trim=start=0:end={fade},setpts=PTS-STARTPTS[head];"
        f"[body][head]xfade=transition=dissolve:duration={fade}:offset={offset}[vout]"
    )


def main() -> None:
    ffmpeg = get_ffmpeg()
    src = find_input()
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    duration = probe_duration(ffmpeg, src)
    print(f"Input: {src} (duration = {duration:.2f}s)")
    flt = build_filter_complex(duration, fade=1.2)

    out_mp4 = OUT_DIR / "island_live.mp4"
    out_webm = OUT_DIR / "island_live.webm"
    out_poster = OUT_DIR / "island_live_poster.jpg"

    # 1. Xuất MP4 (H.264 faststart, không âm thanh)
    run_ffmpeg(
        [
            ffmpeg, "-y", "-i", str(src),
            "-filter_complex", flt,
            "-map", "[vout]",
            "-an",
            "-c:v", "libx264", "-preset", "medium", "-crf", "23",
            "-pix_fmt", "yuv420p", "-movflags", "+faststart",
            str(out_mp4),
        ],
        "Xuất island_live.mp4 (H.264 Seamless Loop)",
    )

    # 2. Xuất WebM (VP9, tối ưu < 5MB, không âm thanh) từ file MP4 đã seamless để chạy nhanh hơn
    crf = 34
    for attempt in range(2):
        run_ffmpeg(
            [
                ffmpeg, "-y", "-i", str(out_mp4),
                "-an",
                "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", str(crf),
                "-deadline", "good", "-cpu-used", "3", "-row-mt", "1",
                "-pix_fmt", "yuv420p",
                str(out_webm),
            ],
            f"Xuất island_live.webm (VP9 crf={crf})",
        )
        size_mb = out_webm.stat().st_size / (1024 * 1024)
        print(f"  -> island_live.webm = {size_mb:.2f} MB")
        if size_mb < 5.0:
            break
        crf = 39

    # 3. Trích khung hình đầu tiên làm poster
    run_ffmpeg(
        [
            ffmpeg, "-y", "-i", str(out_mp4),
            "-vframes", "1", "-q:v", "2",
            str(out_poster),
        ],
        "Trích island_live_poster.jpg",
    )

    for p in (out_mp4, out_webm, out_poster):
        if not p.is_file() or p.stat().st_size == 0:
            raise RuntimeError(f"Output không hợp lệ: {p}")
        print(f"OK: {p.relative_to(ROOT)} ({p.stat().st_size / 1024:.1f} KB)")

    # 4. Xóa file video raw đầu vào sau khi xử lý xong
    src.unlink()
    print(f"Đã xóa file raw: {src.relative_to(ROOT)}")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(f"ERROR: {e}", file=sys.stderr)
        sys.exit(1)
