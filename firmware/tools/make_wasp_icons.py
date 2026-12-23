#!/usr/bin/env python3
# SPDX-License-Identifier: MPL-2.0
"""WASP CHOPPER's small pictures: the wasp's head for SCREEN FX's WASPS (32 x 32, 15 colours) and for VINYL BREAK's
label (64 x 64, 16 greys, 0 the label's own colour), and DJ Poloch 23's graffiti for the update loader (16 colours, runs).

  python3 tools/make_wasp_icons.py art/wasp_chopper.jpg app/wasp_icon.h app/face_data.h app/loader/ldr_wasp.h [PREVIEW.png]"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).parent))
from make_egg import ac_pack, ac_unpack  # noqa: E402

BLACK, YEL, DARK, ORG, CREAM = (8, 6, 2), (251, 210, 0), (174, 144, 0), (255, 115, 50), (255, 247, 215)


def head(n, k=8):
    """the head, facing you: (colour, alpha) at n x n, drawn k times as large"""
    s = n * k
    im, a = Image.new("RGB", (s, s), BLACK), Image.new("L", (s, s), 0)
    d, m = ImageDraw.Draw(im), ImageDraw.Draw(a)
    P = lambda *p: [(x * s, y * s) for x, y in p]
    lw = .055 * s                                                   # the outline

    def shape(pts, c, w=lw):
        q = P(*pts)
        m.polygon(q, fill=255); m.line(q + q[:2], fill=255, width=int(2 * w), joint="curve")
        d.line(q + q[:2], fill=BLACK, width=int(2 * w), joint="curve"); d.polygon(q, fill=c)
    mir = lambda pts: [(1 - x, y) for x, y in pts]
    curve = lambda a0, b, c0, t=12: [((1 - u) ** 2 * a0[0] + 2 * u * (1 - u) * b[0] + u * u * c0[0], (1 - u) ** 2 * a0[1] + 2 * u * (1 - u) * b[1] + u * u * c0[1]) for u in np.linspace(0, 1, t)]
    for f in (lambda p: p, mir):
        q = P(*f(curve((.42, .36), (.36, .1), (.13, .12))))          # the feelers
        for dr, c in ((m, 255), (d, BLACK)):
            dr.line(q, fill=c, width=int(.085 * s), joint="curve")
            x, y = q[-1]; r = .06 * s; dr.ellipse((x - r, y - r, x + r, y + r), fill=c)
        shape(f([(.36, .82), (.24, .9), (.33, .965), (.47, .93), (.46, .84)]), ORG)   # the jaws
    face = curve((.5, .25), (.86, .22), (.9, .46)) + curve((.9, .46), (.88, .7), (.64, .88)) + [(.5, .9)]
    shape(face + mir(face)[::-1], YEL)
    d.polygon(P((.5, .27), (.6, .29), (.5, .5), (.4, .29)), fill=ORG)                 # its brow
    d.polygon(P(*curve((.88, .5), (.86, .7), (.62, .86)), (.56, .84), *curve((.6, .8), (.78, .68), (.82, .5))), fill=DARK)   # the shade
    for f in (lambda p: p, mir):                                     # the eyes, angry
        e = curve((.44, .56), (.3, .36), (.13, .36)) + curve((.13, .36), (.12, .68), (.33, .7)) + [(.42, .66)]
        d.polygon(P(*f(e)), fill=BLACK)
        d.polygon(P(*f(curve((.2, .46), (.3, .47), (.36, .56)) + curve((.35, .59), (.24, .56), (.2, .46)))), fill=CREAM)
    d.line(P((.42, .77), (.58, .77)), fill=BLACK, width=int(.045 * s))
    return im.resize((n, n), Image.BOX), a.resize((n, n), Image.BOX)


def quant(px, n, seed=()):
    """n colours for these pixels, the seeds kept"""
    im = Image.fromarray(px.reshape(1, -1, 3).astype(np.uint8)).quantize(max(1, n - len(seed)), Image.Quantize.MEDIANCUT)
    c = np.array(im.getpalette()[:3 * max(1, n - len(seed))], float).reshape(-1, 3)
    return np.concatenate([np.array(seed, float).reshape(-1, 3), c])[:n]


near = lambda px, c: ((px[..., None, :] - c) ** 2).sum(-1).argmin(-1)
c565 = lambda c: "0x%04Xu" % ((int(c[0]) >> 3) << 11 | (int(c[1]) >> 2) << 5 | int(c[2]) >> 3)
TOP = "/* SPDX-License-Identifier: MPL-2.0 */\n/* %s, made by tools/make_wasp_icons.py: regenerate it, don't edit it */\n#pragma once\n#include <stdint.h>\n"


def hexes(b, u="u"):
    return "".join(("\n    " if i % 16 == 0 else " ") + "0x%02X%s," % (v, u) for i, v in enumerate(b))


def main(art, icon, label, loader, look=None):
    im, a = head(32)
    px, al = np.asarray(im, float), np.asarray(a) > 110
    pal = quant(px[al], 15, (BLACK, YEL, ORG, CREAM)); pal = np.pad(pal, ((0, 15 - len(pal)), (0, 0)))
    ix = np.where(al, near(px, pal) + 1, 0)
    Path(icon).write_text(TOP % "WASP CHOPPER: the wasp's head, 32 x 32, 4 bits a pixel (0 none), the left pixel the low bits" +
                          "static const uint16_t WASP_PAL[15] = {%s};\n" % ", ".join(map(c565, pal)) +
                          "static const uint8_t WASP_PX[512] = {%s\n};\n" % hexes([int(ix[y, x] | ix[y, x + 1] << 4) for y in range(32) for x in range(0, 32, 2)]))
    im2, a2 = head(56)
    g, al2 = np.asarray(im2, float), np.asarray(a2) > 110
    f = np.zeros((64, 64), int)
    v = np.clip(np.rint(g @ [.3, .59, .11] * 15 / 245), 1, 15).astype(int)
    f[2:58, 4:60] = np.where(al2 & (np.abs(g - YEL).sum(-1) > 60), v, 0)
    yy, xx = np.mgrid[:64, :64]; f[(yy - 31.5) ** 2 + (xx - 31.5) ** 2 > 1024] = 0
    flat = [int(q) for q in f.flatten()]; buf = ac_pack(flat, 64, 64); assert ac_unpack(buf, 64, 64) == flat
    Path(label).write_text(TOP % "WASP CHOPPER: the wasp on VINYL BREAK's label, 64 x 64, 16 greys (0 the label's colour), range coded" +
                           "#define FACE_N 64\nstatic const uint8_t FACE_AC[%d] = {%s\n};\n" % (len(buf), hexes(buf, "")))
    w, h = 158, 144                                                 # (the loader's room: no more runs than its 6.9 KB before)
    src = Image.open(art).convert("RGB")
    s = np.asarray(src.resize((w, h), Image.LANCZOS), float); s[s.max(-1) < 60] = 0; s[:, -5:] = 0
    pal3 = quant(s[s.max(-1) > 40], 9, ((0, 0, 0), YEL, DARK, ORG, CREAM)); pal3 = np.pad(pal3, ((0, 16 - len(pal3)), (0, 0)))
    q = near(s, pal3); q[s.max(-1) < 60] = 0
    runs, i, fl = [], 0, q.flatten()
    while i < len(fl):
        n = 1
        while n < 16 and (i + n) % w and fl[i + n] == fl[i]:       # (a run ends with its row: scr_wasp sends whole rows)
            n += 1
        runs.append(int((n - 1) << 4 | fl[i])); i += n
    Path(loader).write_text(TOP % ("WASP CHOPPER: the graffiti on the update loader's screen, %d x %d, 16 colours, %d runs" % (w, h, len(runs))) +
                            "#define LDR_WASP_W %d\n#define LDR_WASP_H %d\nstatic const uint16_t LDR_WASP_PAL[16] = {%s};\n" % (w, h, ", ".join(map(c565, pal3))) +
                            "static const uint8_t LDR_WASP_RLE[%d] = {%s\n};\n" % (len(runs), hexes(runs)))
    print("label", len(buf), "B; loader", len(runs), "B")
    if look:
        o = Image.new("RGB", (700, 260), (40, 40, 60))
        z = np.concatenate([[[40, 40, 60]], pal])[ix].astype(np.uint8)
        o.paste(Image.fromarray(z).resize((192, 192), 0), (10, 10)); o.paste(Image.fromarray(z), (210, 10))
        y = np.where(f[..., None] == 0, np.array(YEL), f[..., None] * 16).astype(np.uint8)
        o.paste(Image.fromarray(y).resize((192, 192), 0), (260, 10)); o.paste(Image.fromarray(pal3[q].astype(np.uint8)), (480, 10)); o.save(look)


if __name__ == "__main__":
    main(*sys.argv[1:])
