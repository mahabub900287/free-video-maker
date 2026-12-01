from __future__ import annotations
from pathlib import Path


def _fmt(seconds: float) -> str:
    h = int(seconds // 3600)
    m = int((seconds % 3600) // 60)
    s = seconds - (h * 3600 + m * 60)
    return f"{h:02d}:{m:02d}:{s:06.3f}".replace(".", ",")


def write_srt(entries: list[dict], out_path: Path) -> None:
    """
    entries: [{start_s, end_s, text}, ...]
    """
    out_path.parent.mkdir(parents=True, exist_ok=True)
    lines: list[str] = []
    for i, e in enumerate(entries, start=1):
        lines.append(str(i))
        lines.append(f"{_fmt(e['start_s'])} --> {_fmt(e['end_s'])}")
        lines.append(e["text"].strip())
        lines.append("")
    out_path.write_text("\n".join(lines), encoding="utf-8")


def chunk_scene(text: str, start_s: float, end_s: float, max_chars_per_line: int = 46) -> list[dict]:
    """
    Split a scene's narration into subtitle chunks, evenly distributed in time.
    Keeps lines readable for Bengali screen sizes.
    """
    text = text.strip()
    if not text:
        return []
    words = text.split()
    chunks: list[str] = []
    cur = ""
    for w in words:
        if len(cur) + 1 + len(w) <= max_chars_per_line * 2:
            cur = (cur + " " + w).strip()
        else:
            chunks.append(cur)
            cur = w
    if cur:
        chunks.append(cur)

    if not chunks:
        return []
    span = max(0.1, end_s - start_s)
    out: list[dict] = []
    for i, c in enumerate(chunks):
        a = start_s + span * i / len(chunks)
        b = start_s + span * (i + 1) / len(chunks)
        out.append({"start_s": a, "end_s": b, "text": c})
    return out
