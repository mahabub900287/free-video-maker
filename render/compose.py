from __future__ import annotations
import argparse
import json
import sys
import traceback
from pathlib import Path

from . import images, subtitles, tts, video


def log(msg: str, log_lines: list[str]) -> None:
    print(msg, flush=True)
    log_lines.append(msg)


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser()
    p.add_argument("--manifest", required=True, type=Path)
    p.add_argument("--out", required=True, type=Path)
    p.add_argument("--log", required=True, type=Path)
    args = p.parse_args(argv)

    manifest = json.loads(args.manifest.read_text(encoding="utf-8"))
    out_dir: Path = args.out
    out_dir.mkdir(parents=True, exist_ok=True)
    work = out_dir / "work"
    work.mkdir(parents=True, exist_ok=True)

    log_lines: list[str] = [f"# Production log — {manifest['slug']}", ""]
    registry: dict = {"scenes": [], "voice": None, "music": None}

    width = manifest.get("output", {}).get("width", 1920)
    height = manifest.get("output", {}).get("height", 1080)
    fps = manifest.get("output", {}).get("fps", 30)
    voice_cfg = manifest.get("voice") or {"provider": "edge-tts", "voice_id": "bn-BD-NabanitaNeural"}
    sub_cfg = manifest.get("subtitles") or {}
    music_cfg = manifest.get("music") or {}

    scene_clips: list[Path] = []
    scene_audios: list[Path] = []
    scene_durations: list[float] = []
    srt_entries: list[dict] = []
    narration_cursor = 0.0

    for i, scene in enumerate(manifest["scenes"]):
        sid = scene["id"]
        log(f"\n## scene {i + 1}/{len(manifest['scenes'])} — {sid}", log_lines)

        audio_path = work / f"{sid}.mp3"
        try:
            t = tts.synthesize(
                scene["narration"],
                audio_path,
                provider=voice_cfg.get("provider", "edge-tts"),
                voice_id=voice_cfg.get("voice_id", "bn-BD-NabanitaNeural"),
                rate=voice_cfg.get("rate", "+0%"),
                pitch=voice_cfg.get("pitch", "+0Hz"),
            )
            log(f"  tts: provider={t.provider} voice={t.voice_id} dur={t.duration_s:.2f}s", log_lines)
            registry["voice"] = {"provider": t.provider, "voice_id": t.voice_id}
        except Exception as e:
            log(f"  tts FAILED: {e}\n    ABORT.", log_lines)
            _flush_log(log_lines, args.log)
            _flush_registry(registry, out_dir)
            return 2

        duration_s = max(float(scene.get("duration_s", 0)), t.duration_s + 0.3)
        scene_durations.append(duration_s)

        v = scene["visual"]
        clip = work / f"{sid}.visual.mp4"
        try:
            _render_visual(v, clip, duration_s, width, height, fps, work)
        except Exception as e:
            log(f"  visual FAILED: {e}\n    falling back to color card", log_lines)
            traceback.print_exc()
            video.color_clip(clip, duration_s, width, height, fps, v.get("color", "#111111"))

        if v.get("caption_disclaimer"):
            overlaid = work / f"{sid}.cap.mp4"
            video.overlay_text(clip, overlaid, v["caption_disclaimer"])
            clip = overlaid

        muxed = work / f"{sid}.av.mp4"
        video.mux_audio_video(clip, audio_path, muxed, duration_s)

        scene_clips.append(muxed)
        scene_audios.append(audio_path)
        srt_entries += subtitles.chunk_scene(scene["narration"], narration_cursor, narration_cursor + t.duration_s)
        narration_cursor += duration_s
        registry["scenes"].append({
            "id": sid,
            "duration_s": duration_s,
            "visual_kind": v.get("kind"),
            "visual_provider": (v.get("image") or {}).get("provider"),
            "tts_provider": t.provider,
            "tts_voice": t.voice_id,
        })

    log("\n## concat", log_lines)
    transitions: list[tuple[str, float]] = [("cut", 0.0)]
    for scene in manifest["scenes"][1:]:
        kind = scene.get("transition_in", "fade")
        if kind == "cut":
            transitions.append(("cut", 0.0))
        else:
            transitions.append((kind, 0.6))

    concat_video = out_dir / "concat.mp4"
    video.concat_with_transitions(scene_clips, concat_video, fps, transitions)

    log("## audio mix", log_lines)
    music_path: Path | None = None
    if music_cfg.get("url"):
        try:
            music_path = images.download(music_cfg["url"], work, hint="music")
            registry["music"] = music_cfg["url"]
        except Exception as e:
            log(f"  music download FAILED (continuing without music): {e}", log_lines)

    narration_cat = work / "narration.m4a"
    list_file = work / "aconcat.txt"
    list_file.write_text("\n".join(f"file '{a.resolve()}'" for a in scene_audios))
    video.run_ffmpeg(["-f", "concat", "-safe", "0", "-i", str(list_file), "-c:a", "aac", "-b:a", "192k", str(narration_cat)])

    total_s = sum(scene_durations)
    mixed_audio = work / "mixed.m4a"
    video.mix_narration_with_music(
        narration_cat, music_path, mixed_audio, total_s,
        music_db=music_cfg.get("volume_db", -22),
        fade_in=music_cfg.get("fade_in", 1.5),
        fade_out=music_cfg.get("fade_out", 2.0),
    )

    pre_subs = out_dir / "with-audio.mp4"
    video.run_ffmpeg([
        "-i", str(concat_video), "-i", str(mixed_audio),
        "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
        "-map", "0:v:0", "-map", "1:a:0",
        "-shortest",
        str(pre_subs),
    ])

    srt_path = out_dir / "narration.srt"
    subtitles.write_srt(srt_entries, srt_path)

    final = out_dir / f"{manifest['slug']}.mp4"
    if sub_cfg.get("burn_in", True):
        log("## burn subtitles", log_lines)
        video.burn_subtitles(
            pre_subs, srt_path, final,
            font=sub_cfg.get("font", "Noto Sans Bengali"),
            size=sub_cfg.get("size", 44),
            position=sub_cfg.get("position", "bottom"),
        )
    else:
        pre_subs.rename(final)

    log(f"\n## DONE — {final}", log_lines)
    _flush_log(log_lines, args.log)
    _flush_registry(registry, out_dir)
    return 0


def _render_visual(v: dict, out: Path, dur: float, w: int, h: int, fps: int, work: Path) -> None:
    kind = v.get("kind", "still-kenburns")
    if kind == "color":
        video.color_clip(out, dur, w, h, fps, v.get("color", "#111111"))
        return

    if kind in ("still-kenburns", "still-parallax"):
        src = v.get("image") or {}
        if not src.get("url"):
            raise ValueError(f"visual kind={kind} requires image.url")
        raw = images.download(src["url"], work, hint="scene")
        norm = images.normalize_image(raw, w, h)

        if kind == "still-kenburns":
            kb = v.get("kenburns") or {}
            video.kenburns_clip(
                norm, out, dur, w, h, fps,
                start_zoom=kb.get("start_zoom", 1.0),
                end_zoom=kb.get("end_zoom", 1.15),
                start_x_pct=kb.get("start_x_pct", 50),
                start_y_pct=kb.get("start_y_pct", 50),
                end_x_pct=kb.get("end_x_pct", 50),
                end_y_pct=kb.get("end_y_pct", 50),
            )
            return

        px = v.get("parallax") or {}
        if px.get("segment_subject", True):
            fg, bg = images.segment_subject(norm)
            video.parallax_clip(
                fg, bg, out, dur, w, h, fps,
                bg_drift_px=px.get("bg_drift_px", 60),
                fg_drift_px=px.get("fg_drift_px", 20),
            )
        else:
            video.kenburns_clip(norm, out, dur, w, h, fps)
        return

    if kind == "stock-video":
        url = v.get("stock_video_url")
        if not url:
            raise ValueError("stock-video requires stock_video_url")
        raw = images.download(url, work, hint="stockvid")
        video.run_ffmpeg([
            "-i", str(raw),
            "-vf", f"scale={w}:{h}:force_original_aspect_ratio=cover,crop={w}:{h},fps={fps}",
            "-t", str(dur),
            "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
            "-an",
            str(out),
        ])
        return

    if kind == "ai-video":
        url = v.get("ai_video_url")
        if not url:
            raise ValueError("ai-video requires ai_video_url (manual upload)")
        raw = images.download(url, work, hint="aivid")
        video.run_ffmpeg([
            "-i", str(raw),
            "-vf", f"scale={w}:{h}:force_original_aspect_ratio=cover,crop={w}:{h},fps={fps}",
            "-t", str(dur),
            "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
            "-an",
            str(out),
        ])
        return

    raise ValueError(f"unknown visual.kind={kind}")


def _flush_log(lines: list[str], path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def _flush_registry(reg: dict, out_dir: Path) -> None:
    (out_dir / "provider_registry.json").write_text(json.dumps(reg, indent=2, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    sys.exit(main())
