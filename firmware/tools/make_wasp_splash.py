#!/usr/bin/env python3
# SPDX-License-Identifier: MPL-2.0
"""FREETEKNO VOX: the start-up picture, WASP SOUNDSYSTEM over a wasp's head, outlines only (white on black here; the
firmware draws its greys in yellow, SPLASH_PAL).

  tools/make_wasp_splash.py art/wasp_soundsystem.png
  tools/make_egg.py art/wasp_soundsystem.png app/splash_data.h --name SPLASH --fit 240x228 --ac
  python3 -c "import sys; sys.path.insert(0, 'tools'); import make_wasp_splash as m; m.yellow_pal('app/splash_data.h')"

240 x 228 (the splash's room under the version line). The lettering in rows 164.. (screen.c SPLASH_LOGO_ROW: the
start screen draws those rows alone). Drawn 4 times larger, then scaled down: the edges' greys smooth. Needs Pillow
and the Anton font (OFL)."""
import sys
from PIL import Image, ImageDraw, ImageFont

W, H, S = 240, 228, 4
FONT = "/usr/share/fonts/truetype/google-fonts/ofl/anton/Anton-Regular.ttf"
LINE = 2.6 * S                           # the outlines' width (2.6 px on the screen)
LOGO_ROW = 164


def P(pts):
    return [(x * S, y * S) for x, y in pts]


def mirror(pts):
    return [(W - x, y) for x, y in pts]


def bez(p0, p1, p2, n=24):               # a quadratic curve's points
    return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
             (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]) for t in (i / n for i in range(n + 1))]


def smooth(pts, n=6):                    # a closed outline through pts, rounded (Chaikin, n passes)
    for _ in range(n):
        q = []
        for i in range(len(pts)):
            a, b = pts[i], pts[(i + 1) % len(pts)]
            q += [(0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]), (0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1])]
        pts = q
    return pts


def outline(d, pts, w=LINE, closed=True, col=255):
    pts = P(pts)
    if closed:
        pts = pts + pts[:1]
    d.line(pts, fill=col, width=int(w), joint="curve")
    r = w / 2
    for x, y in (pts if not closed else []):
        pass
    if not closed:                       # (round ends)
        for x, y in (pts[0], pts[-1]):
            d.ellipse((x - r, y - r, x + r, y + r), fill=col)


def ring(d, cx, cy, r, w=LINE, col=255):
    d.ellipse(((cx - r) * S, (cy - r) * S, (cx + r) * S, (cy + r) * S), outline=col, width=int(w))


def head(d):
    # the head: wide over the eyes, narrowing to the jaw
    cap = smooth([(120, 26), (160, 28), (192, 44), (208, 72), (204, 104), (188, 134), (164, 156), (138, 170), (120, 172),
                  (102, 170), (76, 156), (52, 134), (36, 104), (32, 72), (48, 44), (80, 28)], 5)
    outline(d, cap)
    # the eyes: kidneys along the sides, notched inwards where the antennae sit
    eye = smooth([(82, 40), (60, 50), (46, 72), (42, 100), (50, 126), (66, 146), (82, 154), (90, 146), (86, 128),
                  (84, 114), (96, 102), (102, 92), (96, 80), (90, 66), (90, 50)], 5)
    for e in (eye, mirror(eye)):
        outline(d, e)
    # their facets' sheen: two arcs inside each
    for sgn in (1, -1):
        f = (lambda p: p) if sgn > 0 else mirror
        outline(d, f(bez((60, 70), (52, 98), (64, 130))), w=LINE * 0.6, closed=False, col=150)
        outline(d, f(bez((70, 60), (64, 80), (68, 96))), w=LINE * 0.6, closed=False, col=110)
    # the three simple eyes on top
    for cx, cy in ((120, 44), (108, 56), (132, 56)):
        ring(d, cx, cy, 4.2, w=LINE * 0.8)
    # the antennae: from their sockets, up and out, elbowed
    for sgn in (1, -1):
        f = (lambda p: p) if sgn > 0 else mirror
        ring(d, *(f([(110, 90)])[0]), 4.5, w=LINE * 0.8)
        outline(d, f([(108, 86), (100, 58)]), closed=False)
        outline(d, f(bez((100, 58), (84, 20), (44, 6))), closed=False)
        for t in (0.25, 0.45, 0.65, 0.85):   # (its segments)
            x, y = f(bez((100, 58), (84, 20), (44, 6), 20))[int(t * 20)]
            ring(d, x, y, 1.6, w=LINE * 0.5, col=170)
    # the face's mark (the anchor a wasp wears between its eyes) and the shield over the jaw
    outline(d, smooth([(120, 98), (128, 110), (124, 122), (132, 134), (120, 142), (108, 134), (116, 122), (112, 110)], 3), w=LINE * 0.8)
    outline(d, smooth([(94, 140), (120, 136), (146, 140), (142, 156), (120, 168), (98, 156)], 3))
    # the jaws: two hooks meeting under it
    for sgn in (1, -1):
        f = (lambda p: p) if sgn > 0 else mirror
        outline(d, f(bez((100, 162), (98, 184), (118, 190))), closed=False)
        outline(d, f(bez((108, 164), (110, 178), (118, 182))), closed=False, w=LINE * 0.7)


def text_fit(d, s, font, y, h, w_max, track=0):
    """s in font at a size whose capitals are h px (on the screen) tall, letters track px apart, centred, its top at y;
    as wide as w_max at most. Returns (x positions, size)"""
    size = h * S * 1.6
    while True:
        f = ImageFont.truetype(font, int(size))
        box = f.getbbox("H")
        ch = box[3] - box[1]
        ws = [f.getlength(c) for c in s]
        tw = sum(ws) + track * S * (len(s) - 1)
        if ch <= h * S and tw <= w_max * S:
            break
        size -= 1
    x = (W * S - tw) / 2
    xs = []
    for c, cw in zip(s, ws):
        xs.append(x)
        x += cw + track * S
    return f, xs, y * S - box[1]


def lettering(d):
    for s, y, h, track in (("WASP", 168, 38, 3), ("SOUNDSYSTEM", 211, 14, 3.2)):
        f, xs, ty = text_fit(d, s, FONT, y, h, 228, track)
        st = int(LINE * 0.9)
        for c, x in zip(s, xs):          # a black halo: the head's lines kept off the letters
            d.text((x, ty), c, font=f, fill=0, stroke_width=st * 4, stroke_fill=0)
        for c, x in zip(s, xs):          # the letters' outline: the stroke, the inside black again
            d.text((x, ty), c, font=f, fill=255, stroke_width=st, stroke_fill=255)
        for c, x in zip(s, xs):
            d.text((x, ty), c, font=f, fill=0)


def main(out):
    im = Image.new("L", (W * S, H * S), 0)
    d = ImageDraw.Draw(im)
    head(d)
    lettering(d)
    im = im.resize((W, H), Image.LANCZOS)
    im.save(out)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "art/wasp_soundsystem.png")


def yellow_pal(header):
    """the header's greys made yellow (black .. 255, 212, 0): python3 -c 'import tools.make_wasp_splash as m;
    m.yellow_pal("app/splash_data.h")' after make_egg.py"""
    import re
    c = []
    for i in range(16):
        r, g, b = 255 * i // 15, 212 * i // 15, 0
        c.append("0x%04Xu" % (((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3)))
    t = open(header).read()
    t = re.sub(r"SPLASH_PAL\[16\] = \{[^}]*\}", "SPLASH_PAL[16] = {" + ", ".join(c) + "}", t)
    t = t.replace("16 greys,", "16 yellows (tools/make_wasp_splash.py yellow_pal),", 1)
    open(header, "w").write(t)
