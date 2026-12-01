from __future__ import annotations
import re
from pathlib import Path


def _fmt(seconds: float) -> str:
    h = int(seconds // 3600)
    m = int((seconds % 3600) // 60)
    s = seconds - (h * 3600 + m * 60)
    return f"{h:02d}:{m:02d}:{s:06.3f}".replace(".", ",")


def write_srt(entries: list[dict], out_path: Path) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    lines: list[str] = []
    for i, e in enumerate(entries, start=1):
        lines.append(str(i))
        lines.append(f"{_fmt(e['start_s'])} --> {_fmt(e['end_s'])}")
        lines.append(e["text"].strip())
        lines.append("")
    out_path.write_text("\n".join(lines), encoding="utf-8")


_SENT_SPLIT = re.compile(r"(?<=[।!?])\s+|(?<=[।!?])(?=\S)")


def chunk_scene(text: str, start_s: float, end_s: float, max_chars_per_line: int = 42) -> list[dict]:
    text = " ".join(text.split())
    if not text:
        return []

    sentences = [s.strip() for s in _SENT_SPLIT.split(text) if s and s.strip()]
    if not sentences:
        sentences = [text]

    chunks: list[str] = []
    budget = max_chars_per_line * 2
    for s in sentences:
        if len(s) <= budget:
            chunks.append(s)
            continue
        words = s.split()
        cur = ""
        for w in words:
            if not cur:
                cur = w
            elif len(cur) + 1 + len(w) <= budget:
                cur = cur + " " + w
            else:
                chunks.append(cur)
                cur = w
        if cur:
            chunks.append(cur)

    if not chunks:
        return []

    total_chars = sum(len(c) for c in chunks)
    span = max(0.1, end_s - start_s)
    out: list[dict] = []
    t = start_s
    for c in chunks:
        share = (len(c) / total_chars) if total_chars else (1.0 / len(chunks))
        dur = max(1.2, span * share)
        out.append({"start_s": t, "end_s": min(end_s, t + dur), "text": _wrap_bengali(c, max_chars_per_line)})
        t += dur
    if out and out[-1]["end_s"] < end_s:
        out[-1]["end_s"] = end_s
    return out


def _wrap_bengali(text: str, max_chars: int) -> str:
    if len(text) <= max_chars:
        return text
    words = text.split()
    lines: list[str] = []
    cur = ""
    for w in words:
        if not cur:
            cur = w
        elif len(cur) + 1 + len(w) <= max_chars:
            cur = cur + " " + w
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return "\n".join(lines[:2]) if len(lines) > 2 else "\n".join(lines)
