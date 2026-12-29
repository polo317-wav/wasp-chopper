#!/usr/bin/env python3
# SPDX-License-Identifier: MPL-2.0
"""WASP CHOPPER: the start-up picture, the website's title of 1997 as a still: DJ Poloch 23's graffiti (../emulator/media/
graffiti.webp) as a golden body over a chequered floor, from the website's own ray tracer (../emulator/src/titelbild), under
it CHOPPER in the website's pixel font. 240 x 228, 16 colours, range coded (make_egg.py's ac_pack). The start screen shows
its rows START_R0.. (the graffiti and CHOPPER), the "crashed" window at power-on a piece of it (app/ui/screen.c).

  python3 tools/make_boot_picture.py app/splash_data.h [PREVIEW.png]      (gcc, numpy, scipy, Pillow, fonttools, brotli)"""
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import make_egg  # noqa: E402

SITE = HERE.parents[1] / "emulator"
W, H = 240, 228
FIXED = [(0, 0, 0), (251, 210, 0), (168, 24, 0)]         # (black, the wasps' yellow, CHOPPER's shadow: exactly these)


def body(tmp):
    """the word WASP of the graffiti as the ray tracer wants it: its distance field, its back plate's, its colours"""
    a = np.array(Image.open(SITE / "media/graffiti.webp").convert("RGB")).astype(int)[:600]
    dist = lambda m: (nd.distance_transform_edt(~m) - nd.distance_transform_edt(m)).astype(np.float32)

    def parts(m, keep):
        lab, n = nd.label(m)
        return np.isin(lab, [i + 1 for i, v in enumerate(nd.sum(m, lab, range(1, n + 1))) if keep(v)])
    m = parts(a[..., 0] >= 212, lambda v: v > 9000)
    m |= parts(~m, lambda v: v < 260)
    y, x = np.where(m)
    q = np.s_[y.min():y.max() + 1, x.min():x.max() + 1]
    big = np.pad(m[q], 40)
    s = nd.gaussian_filter(dist(big), 3)
    t = np.full(big.shape + (3,), FIXED[1], np.uint8)
    t[40:-40, 40:-40] = np.where(m[q][..., None], a[q], FIXED[1])
    s.tofile(tmp / "ch.sdf")
    (s - 11).astype(np.float32).tofile(tmp / "ch.plt")
    t.tofile(tmp / "ch.rgb")
    return big.shape


def title(im, tmp, text="CHOPPER", px=4, top=156, gap=2):
    f = TTFont(SITE / "lib/wasp-pixel.woff2")
    f.flavor = None
    f.save(tmp / "wp.ttf")
    font = ImageFont.truetype(str(tmp / "wp.ttf"), 10 * px)
    mask = Image.new("L", im.size)
    d = ImageDraw.Draw(mask)
    d.fontmode = "1"
    x = (im.width - sum(int(font.getlength(c)) + gap for c in text) + gap - px) // 2
    for c in text:
        d.text((x, top), c, font=font, fill=255)
        x += int(font.getlength(c)) + gap
    m = np.asarray(mask) > 127
    at = lambda dx, dy: np.roll(m, (dy * px, dx * px), (0, 1))
    rim = np.any([at(dx, dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1)], 0)
    back = np.any([at(*k) for k in ((2, 2), (2, 1), (1, 2), (0, 2), (2, 0), (-1, 2), (2, -1))], 0)
    a = np.asarray(im).copy()
    a[back & ~rim], a[rim], a[m] = FIXED[2], FIXED[0], FIXED[1]
    return Image.fromarray(a)


def main(out, look=None):
    tmp = Path(tempfile.mkdtemp())
    (tmp / "out").mkdir()
    sh, sw = body(tmp)
    subprocess.run(["gcc", "-O3", "-ffast-math", "-w", "-o", tmp / "ray", SITE / "src/titelbild/ray.c", "-lm"], check=True)
    subprocess.run(["./ray", "0", str(sw), str(sh), "240", "240", "0", "24", "10.6", "0.42", "2.2", "8.15", "2.93", "2"], cwd=tmp, check=True)
    im = title(Image.open(tmp / "out/ch_240_02.ppm").convert("RGB").crop((0, 0, W, H)), tmp)
    a = np.asarray(im).astype(np.float32)
    flat = a.reshape(-1, 3)
    far = np.min([((flat - np.array(f)) ** 2).sum(1) for f in FIXED], 0) > 200
    n = 16 - len(FIXED)
    free = Image.fromarray(flat[far][None].astype(np.uint8)).quantize(n, method=0, kmeans=4).getpalette()[:3 * n]
    c = np.concatenate([np.array(FIXED, np.float32), np.array(free, np.float32).reshape(-1, 3)])
    c = c[np.argsort(c @ np.array([.3, .59, .11]))]
    assert not c[0].any()                                   # (0 is black: not drawn)
    pic = ((a[:, :, None] - c) ** 2).sum(3).argmin(2).astype(np.uint8)
    px = [int(v) for v in pic.flatten()]
    buf = make_egg.ac_pack(px, W, H)
    assert make_egg.ac_unpack(buf, W, H) == px
    pal = ", ".join("0x%04Xu" % (int(r) >> 3 << 11 | int(g) >> 2 << 5 | int(b) >> 3) for r, g, b in c)
    data = ",".join(("\n    " if i % 24 == 0 else " ") + f"0x{v:02X}" for i, v in enumerate(buf))
    Path(out).write_text(f"""/* SPDX-License-Identifier: MPL-2.0 */
/* WASP CHOPPER: the start-up picture, the website's title as a still, DJ Poloch 23's graffiti in it, made by
 * tools/make_boot_picture.py: {W} x {H}, 16 colours, range coded in {len(buf)} bytes. Regenerate it, don't edit it */
#pragma once
#include <stdint.h>
#define SPLASH_W {W}
#define SPLASH_H {H}
static const uint16_t SPLASH_PAL[16] = {{{pal}}};
static const uint8_t SPLASH_AC[{len(buf)}] = {{{data}
}};
""")
    print(f"{W} x {H}: {len(buf)} B")
    if look:
        Image.fromarray(c[pic].astype(np.uint8)).resize((W * 3, H * 3), 0).save(look)


if __name__ == "__main__":
    main(*sys.argv[1:])
