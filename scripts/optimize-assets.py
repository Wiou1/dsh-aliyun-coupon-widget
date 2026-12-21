"""Regenerate the runtime WebP stickers from the transparent PNG artwork.

Usage (development only): python scripts/optimize-assets.py
Requires Pillow. The browser loads only the visible sticker (one WebP), so the
PNG source files stay out of the runtime path and never inflate widget.js.
"""
from pathlib import Path

from PIL import Image

ASSETS = Path(__file__).resolve().parent.parent / "assets"


def main() -> None:
    for name in ("peek-right", "peek-left"):
        source = ASSETS / f"{name}.png"
        target = ASSETS / f"{name}.webp"
        with Image.open(source) as image:
            rgba = image.convert("RGBA")
            rgba.save(target, "WEBP", quality=90, method=6)
        print(f"{source.name}: {source.stat().st_size:,} -> {target.name}: {target.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
