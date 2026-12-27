"""Builds the whole icon set for «أنا كويس» from one definition:
a green rounded square with the white check the app shows on its welcome screen.
Run from the project root: python3 tools-icons.py
"""
from PIL import Image, ImageDraw

GREEN = (15, 122, 85, 255)      # #0F7A55, the design's green
BG = (244, 245, 240, 255)       # #F4F5F0, the app background
WHITE = (255, 255, 255, 255)

RADIUS_RATIO = 26 / 84          # the welcome logo's corner radius
CHECK_RATIO = 44 / 84           # the check's box inside the tile
STROKE_RATIO = 3.4 / 24         # the check's stroke inside its own 24-unit box
# check path in the app's icon set: M20 6 9 17l-5-5
CHECK_POINTS = [(20, 6), (9, 17), (4, 12)]


def draw_check(draw, cx, cy, box, color, scale_up):
    """Round-capped polyline for the check, centred on (cx, cy)."""
    s = box / 24.0
    pts = [(cx - box / 2 + x * s, cy - box / 2 + y * s) for x, y in CHECK_POINTS]
    w = STROKE_RATIO * box
    draw.line(pts, fill=color, width=int(round(w)), joint="curve")
    r = w / 2
    for x, y in (pts[0], pts[-1]):
        draw.ellipse([x - r, y - r, x + r, y + r], fill=color)


def tile(size, ss=4, bg=GREEN, radius_ratio=RADIUS_RATIO, check_ratio=CHECK_RATIO):
    """Rounded square with the check, transparent outside the square."""
    canvas = size * ss
    img = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    r = int(round(radius_ratio * canvas))
    d.rounded_rectangle([0, 0, canvas - 1, canvas - 1], radius=r, fill=bg)
    draw_check(d, canvas / 2, canvas / 2, check_ratio * canvas, WHITE, ss)
    return img.resize((size, size), Image.LANCZOS)


def flat(size, color, radius_ratio=0.0, check_ratio=CHECK_RATIO, ss=4):
    """Square with optional rounding, check drawn on top."""
    canvas = size * ss
    img = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if radius_ratio:
        d.rounded_rectangle([0, 0, canvas - 1, canvas - 1], radius=int(round(radius_ratio * canvas)), fill=color)
    else:
        d.rectangle([0, 0, canvas - 1, canvas - 1], fill=color)
    draw_check(d, canvas / 2, canvas / 2, check_ratio * canvas, WHITE, ss)
    return img.resize((size, size), Image.LANCZOS)


def monochrome(size, ss=4):
    """One-colour silhouette for Android themed icons: square with the check cut out."""
    canvas = size * ss
    base = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    d = ImageDraw.Draw(base)
    side = int(round(0.66 * canvas))
    off = (canvas - side) // 2
    d.rounded_rectangle([off, off, off + side - 1, off + side - 1], radius=int(round(RADIUS_RATIO * side)), fill=WHITE)
    hole = Image.new("L", (canvas, canvas), 0)
    hd = ImageDraw.Draw(hole)
    draw_check(hd, canvas / 2, canvas / 2, CHECK_RATIO * side, 255, ss)
    base.putalpha(Image.composite(Image.new("L", (canvas, canvas), 0), base.getchannel("A"), hole))
    return base.resize((size, size), Image.LANCZOS)


def save(img, path):
    img.save(path)
    print(f"{path}: {img.size[0]}x{img.size[1]} {img.mode}")


# 1. launcher icon (legacy) and the app's own logo: the tile fills the square
save(tile(1024, ss=3), "assets/icon.png")
# 2. adaptive foreground: the tile inside the 66% safe zone, transparent around it
save(tile(1024, ss=3, check_ratio=CHECK_RATIO), "assets/adaptive-icon.png")
# keep the foreground tile smaller so launcher masks never clip the check
fg = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
inner = tile(676, ss=3)
fg.alpha_composite(inner, ((1024 - 676) // 2, (1024 - 676) // 2))
save(fg, "assets/adaptive-icon.png")
# 3. the adaptive layers at the size the manifest asks for
save(tile(512, ss=4), "assets/android-icon-foreground.png")
fg512 = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
fg512.alpha_composite(tile(338, ss=4), ((512 - 338) // 2, (512 - 338) // 2))
save(fg512, "assets/android-icon-foreground.png")
save(Image.new("RGBA", (512, 512), BG), "assets/android-icon-background.png")
save(monochrome(432), "assets/android-icon-monochrome.png")
# 4. Play listing icon: 32-bit PNG, no transparency, square, full bleed
play = Image.new("RGB", (512, 512), GREEN[:3])
pd = ImageDraw.Draw(play)
draw_check(pd, 256, 256, CHECK_RATIO * 512, WHITE[:3], 4)
save(play, "play/icon-512.png")
# 5. favicon and splash
save(tile(196, ss=4), "assets/favicon.png")
splash = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
splash.alpha_composite(tile(512, ss=3), (256, 256))
save(splash, "assets/splash-icon.png")
# 6. web icons
save(tile(192, ss=4), "site/icon-192.png")
save(tile(512, ss=4), "site/icon-512.png")
save(flat(512, GREEN, check_ratio=0.40), "site/icon-maskable-512.png")
# 7. previews for a human eye: 48 px on a phone-sized scale, and the launcher composite
tile(1024, ss=3).resize((48, 48), Image.LANCZOS).save("/tmp/icon-48.png")
big = Image.new("RGBA", (512, 512), BG)
big.alpha_composite(tile(338, ss=4), (87, 87))
big.save("/tmp/adaptive-composite.png")
print("previews: /tmp/icon-48.png /tmp/adaptive-composite.png")
