from __future__ import annotations
import subprocess
from pathlib import Path


def run_ffmpeg(args: list[str]) -> None:
    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args]
    subprocess.run(cmd, check=True)


def kenburns_clip(
    image: Path,
    out: Path,
    duration_s: float,
    width: int,
    height: int,
    fps: int,
    start_zoom: float = 1.0,
    end_zoom: float = 1.15,
    start_x_pct: float = 50,
    start_y_pct: float = 50,
    end_x_pct: float = 50,
    end_y_pct: float = 50,
) -> None:
    """
    Ken Burns via zoompan. The image is already pre-upscaled 2× by images.normalize_image().
    `zoompan` works per output frame with 'on' = output frame index.
    """
    total_frames = max(1, int(round(duration_s * fps)))
    zoom_expr = f"'{start_zoom}+({end_zoom}-{start_zoom})*on/{total_frames}'"
    x_expr = f"'iw*({start_x_pct}/100-0.5)+iw*({end_x_pct}-{start_x_pct})/100*on/{total_frames}-(iw/zoom)/2+iw/2'"
    y_expr = f"'ih*({start_y_pct}/100-0.5)+ih*({end_y_pct}-{start_y_pct})/100*on/{total_frames}-(ih/zoom)/2+ih/2'"

    filter_graph = (
        f"scale=iw*4:ih*4:flags=lanczos,"
        f"zoompan=z={zoom_expr}:x={x_expr}:y={y_expr}"
        f":d={total_frames}:s={width}x{height}:fps={fps},"
        f"format=yuv420p"
    )
    run_ffmpeg([
        "-loop", "1", "-framerate", str(fps), "-i", str(image),
        "-t", str(duration_s),
        "-vf", filter_graph,
        "-c:v", "libx264", "-preset", "medium", "-crf", "18",
        "-pix_fmt", "yuv420p",
        str(out),
    ])


def parallax_clip(
    fg_png: Path,
    bg_jpg: Path,
    out: Path,
    duration_s: float,
    width: int,
    height: int,
    fps: int,
    bg_drift_px: float = 60,
    fg_drift_px: float = 20,
) -> None:
    total_frames = max(1, int(round(duration_s * fps)))
    bg_zoom_expr = f"'1.08+0.04*on/{total_frames}'"
    bg_x_expr = f"'iw*0.5-(iw/zoom)/2+{bg_drift_px}*on/{total_frames}'"
    bg_y_expr = f"'ih*0.5-(ih/zoom)/2'"
    fg_x_expr = f"'(W-w)/2+{fg_drift_px}*t/{duration_s}'"
    fg_y_expr = f"'(H-h)/2'"

    bg_chain = (
        f"[0:v]zoompan=z={bg_zoom_expr}:x={bg_x_expr}:y={bg_y_expr}"
        f":d={total_frames}:s={width}x{height}:fps={fps},format=yuv420p[bg];"
    )
    fg_chain = (
        f"[1:v]scale={width}:{height}:force_original_aspect_ratio=decrease,"
        f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2:color=0x00000000,"
        f"format=yuva420p[fg];"
    )
    overlay = f"[bg][fg]overlay=x={fg_x_expr}:y={fg_y_expr}:shortest=1,format=yuv420p"

    run_ffmpeg([
        "-loop", "1", "-framerate", str(fps), "-i", str(bg_jpg),
        "-loop", "1", "-framerate", str(fps), "-i", str(fg_png),
        "-t", str(duration_s),
        "-filter_complex", bg_chain + fg_chain + overlay,
        "-c:v", "libx264", "-preset", "medium", "-crf", "18",
        "-pix_fmt", "yuv420p",
        str(out),
    ])


def color_clip(out: Path, duration_s: float, width: int, height: int, fps: int, color_hex: str) -> None:
    run_ffmpeg([
        "-f", "lavfi",
        "-i", f"color=c={color_hex}:s={width}x{height}:r={fps}",
        "-t", str(duration_s),
        "-c:v", "libx264", "-preset", "fast", "-crf", "22", "-pix_fmt", "yuv420p",
        str(out),
    ])


def overlay_text(video: Path, out: Path, text: str, font: str = "Noto Sans Bengali", size: int = 32) -> None:
    safe = text.replace(":", r"\:").replace("'", r"\'")
    run_ffmpeg([
        "-i", str(video),
        "-vf", f"drawtext=fontfile=/usr/share/fonts/truetype/noto/NotoSansBengali-Regular.ttf:text='{safe}':fontsize={size}:fontcolor=white:bordercolor=black@0.7:borderw=2:x=24:y=H-th-24",
        "-c:a", "copy",
        str(out),
    ])


def mux_audio_video(video: Path, audio: Path, out: Path, duration_s: float) -> None:
    run_ffmpeg([
        "-i", str(video),
        "-i", str(audio),
        "-c:v", "copy",
        "-c:a", "aac", "-b:a", "192k",
        "-map", "0:v:0", "-map", "1:a:0",
        "-t", str(duration_s),
        "-shortest",
        str(out),
    ])


def concat_with_transitions(clips: list[Path], out: Path, fps: int, transitions: list[tuple[str, float]]) -> None:
    """
    clips[i] joined using transitions[i] = (kind, duration) between clip i-1 and clip i.
    For 'cut', uses plain concat demuxer. Otherwise uses xfade pairwise.
    """
    if not clips:
        raise ValueError("no clips")
    if len(clips) == 1:
        subprocess.run(["cp", str(clips[0]), str(out)], check=True)
        return

    all_cut = all(t[0] == "cut" for t in transitions)
    if all_cut:
        list_file = out.parent / "concat.txt"
        list_file.write_text("\n".join(f"file '{c.resolve()}'" for c in clips))
        run_ffmpeg(["-f", "concat", "-safe", "0", "-i", str(list_file), "-c", "copy", str(out)])
        return

    inputs: list[str] = []
    for c in clips:
        inputs += ["-i", str(c)]

    filter_parts: list[str] = []
    durations = [_duration(c) for c in clips]
    offset = 0.0
    prev_label = "[0:v]"
    for i in range(1, len(clips)):
        kind, dur = transitions[i]
        if kind == "cut":
            next_label = f"[v{i}]"
            filter_parts.append(f"{prev_label}[{i}:v]concat=n=2:v=1:a=0{next_label}")
            prev_label = next_label
            continue
        offset += durations[i - 1] - dur
        label = f"[v{i}]"
        filter_parts.append(
            f"{prev_label}[{i}:v]xfade=transition={kind}:duration={dur}:offset={offset:.3f}{label}"
        )
        prev_label = label

    fc = ";".join(filter_parts)
    run_ffmpeg([*inputs, "-filter_complex", fc, "-map", prev_label,
                "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p",
                "-r", str(fps), str(out)])


def mix_narration_with_music(narration: Path, music: Path | None, out: Path, total_s: float,
                              music_db: float = -22, fade_in: float = 1.5, fade_out: float = 2.0) -> None:
    if music is None or not Path(music).exists():
        run_ffmpeg(["-i", str(narration), "-c:a", "aac", "-b:a", "192k", "-t", str(total_s), str(out)])
        return
    filter_graph = (
        f"[1:a]aloop=loop=-1:size=2e+09[loopmusic];"
        f"[loopmusic]volume={music_db}dB,afade=t=in:st=0:d={fade_in},"
        f"afade=t=out:st={max(0, total_s - fade_out):.3f}:d={fade_out}[music];"
        f"[0:a][music]amix=inputs=2:duration=first:dropout_transition=3[a]"
    )
    run_ffmpeg([
        "-i", str(narration),
        "-i", str(music),
        "-filter_complex", filter_graph,
        "-map", "[a]",
        "-c:a", "aac", "-b:a", "192k",
        "-t", str(total_s),
        str(out),
    ])


def burn_subtitles(video: Path, srt: Path, out: Path, font: str = "Noto Sans Bengali", size: int = 42,
                   position: str = "bottom") -> None:
    alignment = 2 if position == "bottom" else 8
    style = (
        f"FontName={font},FontSize={size},"
        f"PrimaryColour=&H00FFFFFF&,"
        f"OutlineColour=&H00000000&,"
        f"BackColour=&HB0000000&,"
        f"BorderStyle=4,"
        f"Outline=3,"
        f"Shadow=0,"
        f"Bold=0,"
        f"Alignment={alignment},"
        f"MarginL=120,MarginR=120,MarginV=90,"
        f"WrapStyle=2"
    )
    run_ffmpeg([
        "-i", str(video),
        "-vf", f"subtitles='{srt}':force_style='{style}'",
        "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "copy",
        str(out),
    ])


def _duration(path: Path) -> float:
    out = subprocess.check_output([
        "ffprobe", "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        str(path),
    ])
    return float(out.decode().strip())
