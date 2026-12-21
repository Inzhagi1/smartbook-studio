"""Generate a bespoke, editorial multi-resolution Windows .ico icon for SmartBook Studio."""

from pathlib import Path
from PIL import Image, ImageDraw

OUT_DIR = Path(__file__).resolve().parent
OUT_ICO = OUT_DIR / "smartbook.ico"
OUT_PNG = OUT_DIR / "web" / "icon.png"


def _lerp_color(c1: tuple[int, int, int], c2: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    return (
        int(c1[0] + (c2[0] - c1[0]) * t),
        int(c1[1] + (c2[1] - c1[1]) * t),
        int(c1[2] + (c2[2] - c1[2]) * t),
    )


def build_icon() -> None:
    # 4x supersampling (1024 -> 256) for silky-smooth anti-aliased edges
    S = 1024
    base = Image.new("RGBA", (S, S), (0, 0, 0, 0))

    # Rich editorial deep teal-ink vertical gradient (distinctive on both light & dark taskbars)
    top_col = (24, 52, 68)     # deep ink slate-teal
    mid_col = (19, 40, 56)     # refined midnight ink
    bot_col = (14, 28, 41)     # grounded charcoal-navy
    grad = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gdraw = ImageDraw.Draw(grad)
    for y in range(S):
        t = y / (S - 1)
        col = _lerp_color(top_col, mid_col, t * 2) if t < 0.5 else _lerp_color(mid_col, bot_col, (t - 0.5) * 2)
        gdraw.line([(0, y), (S, y)], fill=(*col, 255))

    # Squircle badge mask with generous padding so Windows 11 taskbar proportions feel native
    pad = 48
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([(pad, pad), (S - pad, S - pad)], radius=228, fill=255)
    base.paste(grad, (0, 0), mask)

    draw = ImageDraw.Draw(base)

    # Soft radial ambient glow behind the open book (smooth falloff, no hard edge)
    glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    g_d = ImageDraw.Draw(glow)
    for step in range(18, 0, -1):
        rad = 110 + step * 18
        alpha = int(4 * (1 - step / 20))
        g_d.ellipse([(512 - rad, 490 - rad), (512 + rad, 490 + rad)], fill=(217, 169, 92, alpha))
    base = Image.alpha_composite(base, glow)
    draw = ImageDraw.Draw(base)

    # Soft shadow under the open book (alpha-composited so it blends into dark ink)
    shadow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle([(212, 348), (812, 764)], radius=56, fill=(4, 10, 18, 120))
    base = Image.alpha_composite(base, shadow)
    draw = ImageDraw.Draw(base)

    # Outer leather cover frame in warm muted brass-amber
    cover_col = (212, 163, 94, 255)
    draw.rounded_rectangle([(198, 326), (826, 742)], radius=56, fill=cover_col)

    # Left crisp warm-ivory paper page
    left_page = [
        (232, 300),  # top outer
        (488, 326),  # top spine curve
        (506, 356),  # spine top dip
        (506, 718),  # spine bottom
        (482, 702),  # bottom spine curve
        (232, 690),  # bottom outer
    ]
    draw.polygon(left_page, fill=(252, 248, 240, 255))

    # Right crisp warm-ivory paper page (slightly warmer tint for natural 3D lighting)
    right_page = [
        (792, 300),  # top outer
        (536, 326),  # top spine curve
        (518, 356),  # spine top dip
        (518, 718),  # spine bottom
        (542, 702),  # bottom spine curve
        (792, 690),  # bottom outer
    ]
    draw.polygon(right_page, fill=(244, 237, 224, 255))

    # Clean folded spine crease
    draw.rectangle([(504, 348), (520, 720)], fill=(192, 179, 158, 255))
    draw.line([(512, 348), (512, 720)], fill=(140, 124, 102, 150), width=4)

    # Subtle page typography lines (clean, editorial rhythm — still crisp at small sizes)
    line_left = (176, 166, 150, 180)
    line_right = (168, 156, 138, 165)
    for idx, ly in enumerate((398, 456, 514, 572, 626)):
        end_l = 456 if idx != 4 else 388
        draw.rounded_rectangle([(276, ly), (end_l, ly + 18)], radius=9, fill=line_left)
        if idx >= 1:
            end_r = 748 if idx != 4 else 684
            draw.rounded_rectangle([(568, ly), (end_r, ly + 18)], radius=9, fill=line_right)

    # Elegant amber-terracotta bookmark ribbon resting on the right page
    ribbon = [
        (618, 276),
        (692, 276),
        (692, 434),
        (655, 398),
        (618, 434),
    ]
    draw.polygon(ribbon, fill=(217, 119, 6, 255))
    # Subtle highlight strip on ribbon
    draw.line([(632, 286), (632, 412)], fill=(251, 191, 36, 150), width=6)

    # Minimal 4-point editorial AI spark perched cleanly above the spine (symbolizes Smart + Voice)
    cx, cy = 512, 224
    r_out, r_in = 54, 17
    spark = [
        (cx, cy - r_out),
        (cx + r_in, cy - r_in),
        (cx + r_out, cy),
        (cx + r_in, cy + r_in),
        (cx, cy + r_out),
        (cx - r_in, cy + r_in),
        (cx - r_out, cy),
        (cx - r_in, cy - r_in),
    ]
    draw.polygon(spark, fill=(245, 184, 78, 255))

    # Downsample to crisp 256px PNG preview + full multi-resolution Windows ICO
    # Re-apply subtle inner specular rim on an alpha layer so edges stay razor-clean
    rim = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(rim).rounded_rectangle(
        [(pad + 3, pad + 3), (S - pad - 3, S - pad - 3)],
        radius=225,
        outline=(255, 255, 255, 34),
        width=5,
    )
    base = Image.alpha_composite(base, rim)
    final_256 = base.resize((256, 256), Image.Resampling.LANCZOS)
    OUT_PNG.parent.mkdir(parents=True, exist_ok=True)
    final_256.save(str(OUT_PNG), format="PNG")
    final_256.save(
        str(OUT_ICO),
        format="ICO",
        sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)],
    )
    print(f"Custom icon saved: {OUT_ICO} and {OUT_PNG}")


if __name__ == "__main__":
    build_icon()
