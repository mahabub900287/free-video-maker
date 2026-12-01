from __future__ import annotations
import hashlib
import shutil
from pathlib import Path
import requests
from PIL import Image

UA = "free-video-maker/0.1 (+https://github.com/free-video-maker)"


def download(url: str, out_dir: Path, hint: str = "img") -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    h = hashlib.sha1(url.encode()).hexdigest()[:12]
    local = out_dir / f"{hint}-{h}"

    with requests.get(url, stream=True, timeout=120, headers={"User-Agent": UA}) as r:
        r.raise_for_status()
        ctype = r.headers.get("Content-Type", "").lower()
        ext = ".jpg"
        if "png" in ctype: ext = ".png"
        elif "webp" in ctype: ext = ".webp"
        elif "mp4" in ctype or "video" in ctype: ext = ".mp4"
        local = local.with_suffix(ext)
        with local.open("wb") as f:
            shutil.copyfileobj(r.raw, f)
    return local


def normalize_image(src: Path, out_w: int, out_h: int) -> Path:
    img = Image.open(src).convert("RGB")
    target_ratio = out_w / out_h
    w, h = img.size
    ratio = w / h
    if ratio > target_ratio:
        new_w = int(h * target_ratio)
        off = (w - new_w) // 2
        img = img.crop((off, 0, off + new_w, h))
    else:
        new_h = int(w / target_ratio)
        off = (h - new_h) // 2
        img = img.crop((0, off, w, off + new_h))

    upscaled_w = max(out_w * 2, img.size[0])
    upscaled_h = max(out_h * 2, img.size[1])
    img = img.resize((upscaled_w, upscaled_h), Image.LANCZOS)

    out = src.with_suffix(".norm.jpg")
    img.save(out, "JPEG", quality=94)
    return out


def segment_subject(src: Path) -> tuple[Path, Path]:
    """Returns (foreground_png_with_alpha, background_jpg)."""
    from rembg import remove, new_session
    session = new_session("u2net")
    data = src.read_bytes()
    fg_bytes = remove(data, session=session)

    fg_path = src.with_suffix(".fg.png")
    fg_path.write_bytes(fg_bytes)

    from PIL import Image as PILImage
    fg = PILImage.open(fg_path).convert("RGBA")
    bg = PILImage.open(src).convert("RGB")

    mask = fg.split()[-1]
    inpaint_base = bg.copy()
    inpaint_base.paste((127, 127, 127), (0, 0), mask)
    bg_path = src.with_suffix(".bg.jpg")
    inpaint_base.save(bg_path, "JPEG", quality=92)

    return fg_path, bg_path
