"""
New Year's Reel - New Year countdown as a cinema film leader.

Draws every asset into assets/bip6/, writes the layout block in
watchface/index.js, and renders the preview*.png files.

    python tools/build.py Reel            (from the repo root)

Needs Bahnschrift and Segoe Script (ship with Windows 10+). On other systems
point FONT at a condensed DIN-style TTF (and drop set_variation_by_name) and
SCRIPT at any script TTF.
"""
import math
import os
import random
import sys

from PIL import Image, ImageChops, ImageDraw, ImageFont

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools"))
from zepp.draw import mask_screen, text_img  # noqa: E402
from zepp.project import Face, H, W  # noqa: E402

face = Face(__file__)
FONT = "C:/Windows/Fonts/bahnschrift.ttf"
SCRIPT = "C:/Windows/Fonts/segoescb.ttf"
SS = 3

CREAM = (228, 220, 198)
SWEPT = (178, 168, 144)
INK = (26, 23, 21)
RED = (222, 58, 34)
RED_SWEPT = (150, 28, 20)
FILM = (14, 12, 11)
AOD_FIG = (150, 144, 128)
AOD_DIM = (70, 66, 58)

STRIP = 30        # sprocket strip on each side
SLATE_Y = 352     # black bar with days / hours / minutes
STEPS = 9         # one per 100 ms tick; the closed circle holds until the next second
MAIN = (195, 196, 128)   # centre x, y and sweep radius
FINAL = (195, 225, 146)
COLS = (100, 195, 290)
COL_W = 90
BURST = 170       # firework sprite size
BURST_FRAMES = 9  # the last one is empty: the pause before the next burst
BURST_COLORS = ((255, 250, 225), (120, 236, 226), (255, 214, 84))
# centres; each of the 3 bursts alternates between entry i and i + 3
BURST_AT = ((96, 128), (300, 150), (190, 352), (292, 330), (86, 318), (196, 112))
LABELS = {"en": ("DAYS", "HOURS", "MIN"), "pt": ("DIAS", "HORAS", "MIN"),
          "es": ("DÍAS", "HORAS", "MIN")}
WISHES = {"en": "Happy New Year!", "pt": "Feliz Ano Novo!", "es": "¡Feliz Año Nuevo!"}


def font(cap_h):
    """Bahnschrift sized so digits are cap_h tall once scaled down by SS."""
    f = ImageFont.truetype(FONT, 200)
    f.set_variation_by_name("Bold Condensed")
    _, t, _, b = f.getbbox("0")
    f = ImageFont.truetype(FONT, round(200 * cap_h * SS / (b - t)))
    f.set_variation_by_name("Bold Condensed")
    return f


def word(s, cap_h, color):
    """Text cropped to its own ink."""
    big = Image.new("RGBA", (cap_h * SS * (len(s) + 1), cap_h * SS * 2), (*color, 0))
    ImageDraw.Draw(big).text((cap_h, cap_h), s, font=font(cap_h), fill=(*color, 255))
    big = big.crop(big.getbbox())
    return big.resize((round(big.width / SS), round(big.height / SS)), Image.LANCZOS)


def digits(cap_h, color):
    """0-9 centred in equal cells: TEXT_IMG gives every digit the same width."""
    f = font(cap_h)
    cell = max(f.getbbox(c)[2] - f.getbbox(c)[0] for c in "0123456789")
    _, top, _, bottom = f.getbbox("0")
    out = []
    for c in "0123456789":
        l, _, r, _ = f.getbbox(c)
        big = Image.new("RGBA", (cell, bottom - top), (*color, 0))
        ImageDraw.Draw(big).text(((cell - r + l) // 2 - l, -top), c, font=f, fill=(*color, 255))
        out.append(big.resize((round(cell / SS), cap_h), Image.LANCZOS))
    return out


def grain(im, seed=27):
    """Film grain plus a few dust specks."""
    r = random.Random(seed)
    noise = Image.frombytes("L", (W, H), r.randbytes(W * H)).point(lambda v: 122 + v * 12 // 255)
    im = ImageChops.add(im, Image.merge("RGB", [noise] * 3), 1, -128)
    marks = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(marks)
    for _ in range(40):
        x, y = r.randrange(STRIP, W - STRIP), r.randrange(H)
        d.ellipse((x, y, x + r.randint(1, 2), y + r.randint(1, 3)), fill=(*INK, 110))
    im = im.convert("RGBA")
    im.alpha_composite(marks)
    return im.convert("RGB")


def strips(d, s):
    for x in (0, W - STRIP):
        d.rectangle((x * s, 0, (x + STRIP) * s, H * s), fill=FILM)
        for y in range(9, H, 48):
            d.rounded_rectangle(((x + 8) * s, y * s, (x + 22) * s, (y + 22) * s), 4 * s, fill=CREAM)


def leader(step, light, dark, geo, slate):
    """A whole film frame of the sweep; the last step closes the circle."""
    s = 2
    cx, cy, r = (v * s for v in geo)
    im = Image.new("RGB", (W * s, H * s), light)
    d = ImageDraw.Draw(im)
    box = (cx - r, cy - r, cx + r, cy + r)
    end = -90 + 360 * (step + 1) / STEPS
    d.pieslice(box, -90, end, fill=dark)
    d.line((0, cy, W * s, cy), fill=INK, width=2 * s)
    d.line((cx, 54 * s, cx, H * s), fill=INK, width=2 * s)  # starts below the time
    d.pieslice(box, end - 0.8, end + 0.8, fill=INK)  # the sweeping hand
    for grow in (0, 11):
        g = (r + (grow + 3) * s)
        d.ellipse((cx - g, cy - g, cx + g, cy + g), outline=INK, width=3 * s)
    strips(d, s)
    if slate:
        d.rectangle((0, SLATE_Y * s, W * s, H * s), fill=FILM)
    return grain(im.resize((W, H), Image.LANCZOS))


def title_card():
    """Midnight: the concentric rings of an old cartoon title card."""
    s = 2
    im = Image.new("RGB", (W * s, H * s), (248, 190, 70))
    d = ImageDraw.Draw(im)
    cx, cy = 195 * s, 215 * s
    rings = [(248, 190, 70), (240, 146, 44), (228, 98, 34), (204, 56, 32), (160, 30, 32), (92, 16, 30)]
    for i, c in enumerate(rings):
        r = (300, 235, 205, 182, 160, 138)[i] * s
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=c)
        d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=tuple(v * 3 // 4 for v in c), width=3 * s)
    return grain(im.resize((W, H), Image.LANCZOS))


def burst(step, color):
    """One firework frame: sparks fly out fast, slow down, droop and fade."""
    s = 3
    im = Image.new("RGBA", (BURST * s, BURST * s), (*color, 0))
    if step == BURST_FRAMES - 1:
        return im.resize((BURST, BURST))
    d = ImageDraw.Draw(im)
    c = BURST / 2
    t = (step + 1) / (BURST_FRAMES - 1)
    alpha = round(255 * min(1, 2.1 * (1 - t) + 0.12))

    def at(angle, reach, t):
        r = reach * (1 - (1 - max(0, t)) ** 2.4)
        return (c + r * math.cos(angle)) * s, (c + r * math.sin(angle) + 9 * t * t) * s

    for count, reach, turn in ((18, 72, 0), (11, 42, 0.2)):
        for i in range(count):
            a = turn + 2 * math.pi * i / count
            head = at(a, reach, t)
            d.line((*at(a, reach, t - 0.26), *head), fill=(*color, alpha * 2 // 3), width=2 * s)
            w = (3.2 - 1.6 * t) * s
            d.ellipse((head[0] - w, head[1] - w, head[0] + w, head[1] + w), fill=(*color, alpha))
    return im.resize((BURST, BURST), Image.LANCZOS)


def shadowed(im, o=5):
    """Hard drop shadow, so the year stays readable over the fireworks."""
    out = Image.new("RGBA", (im.width + o, im.height + o), (0, 0, 0, 0))
    out.paste((*INK, 255), (o, o), im)
    out.alpha_composite(im)
    return out


def wish(s):
    f = ImageFont.truetype(SCRIPT, 38)
    l, t, r, b = f.getbbox(s)
    im = Image.new("RGBA", (r - l + 4, b - t + 4), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.text((3 - l, 3 - t), s, font=f, fill=(*INK, 255))
    d.text((-l, -t), s, font=f, fill=(255, 244, 214, 255))
    return im


def aod_bg():
    s = 2
    im = Image.new("RGB", (W * s, H * s))
    d = ImageDraw.Draw(im)
    cx, cy = 195 * s, 225 * s
    d.line((cx, 40 * s, cx, 410 * s), fill=AOD_DIM, width=s)
    d.line((20 * s, cy, 370 * s, cy), fill=AOD_DIM, width=s)
    r = 146 * s
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(0, 0, 0), outline=AOD_DIM, width=2 * s)
    r = 157 * s
    d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=AOD_DIM, width=2 * s)
    im = im.resize((W, H), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    for y in (210, 240):
        d.ellipse((191, y - 4, 199, y + 4), fill=AOD_FIG)
    return im


def main():
    sets = {"sec": digits(164, INK), "val": digits(36, CREAM), "tag": digits(20, INK),
            "year": [shadowed(im) for im in digits(104, (255, 244, 214))], "aod": digits(88, AOD_FIG)}
    F = {k: [face.save(im, f"font/{k}/{i}.png") for i, im in enumerate(v)] for k, v in sets.items()}
    cell = {k: v[0].width for k, v in sets.items()}

    main_f = [leader(i, CREAM, SWEPT, MAIN, True) for i in range(STEPS)]
    final_f = [leader(i, RED, RED_SWEPT, FINAL, False) for i in range(STEPS)]

    def crop(im, geo):
        x, y, r = geo
        return im.crop((x - r, y - r, x + r, y + r))
    F["sweep"] = [face.save(crop(im, MAIN), f"sweep/main_{i}.png") for i, im in enumerate(main_f)]
    F["finalSweep"] = [face.save(crop(im, FINAL), f"sweep/final_{i}.png") for i, im in enumerate(final_f)]

    F["bg"] = {}
    for lang, labels in LABELS.items():
        bg = main_f[0].convert("RGBA")
        for x, s in zip(COLS, labels):
            im = word(s, 13, SWEPT)
            bg.alpha_composite(im, (x - im.width // 2, 429 - im.height))
        F["bg"][lang] = face.save(bg.convert("RGB"), f"bg/{lang}.png")
    F["finalBg"] = face.save(final_f[0], "bg/final.png")
    F["cardBg"] = face.save(title_card(), "bg/card.png")
    F["aodBg"] = face.save(aod_bg(), "bg/aod.png")

    colon = Image.new("RGBA", (4, 20), (0, 0, 0, 0))
    ImageDraw.Draw(colon).rectangle((0, 4, 3, 7), fill=(*INK, 255))
    ImageDraw.Draw(colon).rectangle((0, 13, 3, 16), fill=(*INK, 255))
    F["colon"] = face.save(colon, "font/colon.png")

    # 10..1, each on the same full-width canvas so the widget never changes size
    big = {n: word(str(n), 236, CREAM) for n in range(1, 11)}
    bw = max(im.width for im in big.values())
    F["final"] = []
    for n in range(1, 11):
        im = Image.new("RGBA", (bw + 6, 246), (0, 0, 0, 0))
        x, y = (bw - big[n].width) // 2, (240 - big[n].height) // 2
        im.paste((*INK, 255), (x + 6, y + 6), big[n])  # hard drop shadow
        im.alpha_composite(big[n], (x, y))
        F["final"].append(face.save(im, f"final/{n}.png"))

    F["burst"] = [[face.save(burst(i, c), f"burst/{n}_{i}.png") for i in range(BURST_FRAMES)]
                  for n, c in enumerate(BURST_COLORS)]

    F["wish"], L_wish = {}, {}
    for lang, s in WISHES.items():
        im = wish(s)
        F["wish"][lang] = face.save(im, f"wish/{lang}.png")
        L_wish[lang] = [(W - im.width) // 2, 286]

    t = cell["tag"]
    tx = (W - (4 * t + 15)) // 2  # HH:MM centred
    a = cell["aod"]
    L = {
        "sweep": [MAIN[0] - MAIN[2], MAIN[1] - MAIN[2]],
        "finalSweep": [FINAL[0] - FINAL[2], FINAL[1] - FINAL[2]],
        "sec": [MAIN[0] - 100, MAIN[1] - 82, 200],
        "cols": [[x - COL_W // 2, 370, COL_W] for x in COLS],
        "final": [FINAL[0] - bw // 2, FINAL[1] - 120],
        "hour": [tx, 28], "colon": [tx + 2 * t + 5, 28], "minute": [tx + 2 * t + 13, 28],
        "cardYear": [35, 158, 320],
        "wish": L_wish,
        "burst": [[x - BURST // 2, y - BURST // 2] for x, y in BURST_AT],
        "aodHour": [195 - 14 - 2 * a - 4, 181], "aodMinute": [195 + 14, 181],
    }
    icon = main_f[3].crop((53, 54, 337, 338)).convert("RGBA").resize((248, 248))
    ten = word("10", 130, INK)
    icon.alpha_composite(ten, (124 - ten.width // 2, 59))
    face.save(icon, "icon.png")
    face.write_layout(L=L, F=F)
    previews(L, F, sets)
    print("assets written to", face.assets)


def previews(L, F, sets):
    op = lambda r: Image.open(os.path.join(face.assets, r)).convert("RGBA")
    num = {k: {str(i): im for i, im in enumerate(v)} for k, v in sets.items()}

    def clock(im, hh, mm):
        text_img(im, *L["hour"], hh, num["tag"], 2)
        im.alpha_composite(op(F["colon"]), L["colon"])
        text_img(im, *L["minute"], mm, num["tag"], 2)

    def centred(im, pos, s, k, space=2):
        text_img(im, *pos[:2], s, num[k], space, pos[2], "center")

    im = op(F["bg"]["en"])
    im.alpha_composite(op(F["sweep"][4]), L["sweep"])
    centred(im, L["sec"], "42", "sec", 4)
    for pos, s in zip(L["cols"], ("0", "03", "17")):
        centred(im, pos, s, "val")
    clock(im, "20", "42")
    mask_screen(im).save(face.path("preview.png"))

    for n in (10, 7):
        im = op(F["finalBg"])
        im.alpha_composite(op(F["finalSweep"][6]), L["finalSweep"])
        im.alpha_composite(op(F["final"][n - 1]), L["final"])
        clock(im, "23", "59")
        mask_screen(im).save(face.path("preview_final.png" if n == 7 else "assets/preview_10.png"))

    im = op(F["cardBg"])
    for i, step in enumerate((5, 3, 4)):
        im.alpha_composite(op(F["burst"][i][step]), L["burst"][i])
    centred(im, L["cardYear"], "2027", "year", 4)
    im.alpha_composite(op(F["wish"]["en"]), L["wish"]["en"])
    clock(im, "00", "00")
    mask_screen(im).save(face.path("preview_midnight.png"))

    im = op(F["aodBg"])
    text_img(im, *L["aodHour"], "20", num["aod"], 4)
    text_img(im, *L["aodMinute"], "42", num["aod"], 4)
    mask_screen(im).save(face.path("preview_aod.png"))


if __name__ == "__main__":
    main()
