"""Generate a crisp multi-resolution Windows .ico icon for SmartBook Studio."""

import math
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent / "smartbook.ico"


def build_icon() -> None:
    size = 256
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Rounded gradient badge background
    for y in range(size):
        t = y / (size - 1)
        r = int(37 * (1 - t) + 79 * t)
        g = int(99 * (1 - t) + 70 * t)
        b = int(235 * (1 - t) + 229 * t)
        draw.line([(0, y), (size, y)], fill=(r, g, b, 255))

    mask = Image.new("L", (size, size), 0)
    mdraw = ImageDraw.Draw(mask)
    mdraw.rounded_rectangle([(8, 8), (size - 8, size - 8)], radius=54, fill=255)
    img.putalpha(mask)
    draw = ImageDraw.Draw(img)

    # Subtle open-book silhouette at bottom
    draw.rounded_rectangle([(44, 52), (212, 204)], radius=24, outline=(255, 255, 255, 235), width=10)
    draw.line([(128, 56), (128, 200)], fill=(255, 255, 255, 110), width=6)

    # Benzene hexagon in center
    cx, cy, rad = 128, 128, 48
    pts = [
        (cx + rad * math.cos(math.radians(60 * k - 30)), cy + rad * math.sin(math.radians(60 * k - 30)))
        for k in range(6)
    ]
    draw.polygon(pts, outline=(255, 255, 255, 255), width=9)
    draw.ellipse([(cx - 21, cy - 21), (cx + 21, cy + 21)], outline=(147, 197, 253, 240), width=6)

    # Top-right spark dot (AI)
    draw.ellipse([(178, 36), (206, 64)], fill=(253, 224, 71, 255))

    img.save(str(OUT), format="ICO", sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)])
    print(f"Icon saved: {OUT}")


if __name__ == "__main__":
    build_icon()
