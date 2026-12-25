#!/usr/bin/env python3
# SPDX-License-Identifier: MPL-2.0
"""WASP CHOPPER: DJ Poloch 23's own graffiti (art/wasp_chopper.jpg) as the start-up picture and, small: 16 colours of its own, both range coded as UPSTREAM's splash (make_egg.py --ac).
The start screen's WASP is the start-up picture's own rows (25 Dec 2026, for room: it was kept twice, 3.9 KB): only its
small CHOPPER, a corner, is kept beside it.

  python3 tools/make_wasp_logo.py art/wasp_chopper.jpg app/splash_data.h app/start_data.h [PREVIEW.png]"""
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import make_egg  # noqa: E402

W, H = 240, 228
SPLIT, TOP = 632, 14                     # (WASP above, the sprayed CHOPPER under; the first row used)
KEY = np.array([(0, 0, 0), (174, 144, 0), (251, 210, 0), (255, 115, 50), (255, 247, 215)], np.float32)
R0, ROWS, CUT = 7, 144, (62, 145)      # the start screen: the start-up picture's rows from R0, ROWS of them; CUT: left of its
                                         # x, from its y, the big CHOPPER's tops, black there
TX, TY = 136, 125                        # the small CHOPPER's corner, down to the right
TAG = 0.56                               # the start screen: CHOPPER this much smaller, under WASP on the right


def art(path):
    """the drawing as it is, its flat colours again (no JPEG, no specks); its sides are the screen's sides"""
    im = cv2.cvtColor(cv2.imread(path), cv2.COLOR_BGR2RGB).astype(np.float32)
    top = cv2.medianBlur(im[:SPLIT].astype(np.uint8), 5).astype(np.float32)
    k = ((top[:, :, None] - KEY) ** 2).sum(3).argmin(2)
    a = np.zeros_like(im)
    a[:SPLIT] = KEY[k]
    t = np.clip(im[:, :, 1] / 200 * 1.35, 0, 1)
    t[:600] = 0
    t[:645, 360:520] = 0                                                      # (the S's tail, not the tag)
    a[596:, :330] = 0                                                         # (the tag's tops, not WASP)
    return a, cv2.GaussianBlur(t, (0, 0), 3)


def small(full, gain):                   # to the screen's width
    s = W / full.shape[1]
    lin = cv2.resize((full / 255) ** 1.6, (W, int(round(full.shape[0] * s))), interpolation=cv2.INTER_AREA)
    return np.clip(lin, 0, 1) ** (1 / 1.6 / gain) * 255


def main(src, splash_h, start_h, look=None):
    a, t = art(src)
    big = small(np.maximum(a, t[:, :, None] * KEY[2]), 1.0)
    ys, xs = np.where(t > .3)
    tag = t[ys.min() - 4:ys.max() + 5, xs.min() - 4:xs.max() + 5]
    tag = cv2.resize(tag, None, fx=TAG, fy=TAG, interpolation=cv2.INTER_AREA)
    th, tw = tag.shape
    f = np.zeros((545 + th, a.shape[1], 3), np.float32)
    f[:SPLIT] = a[:SPLIT]
    x = a.shape[1] - tw - 6
    f[545:, x:x + tw] = np.maximum(f[545:, x:x + tw], np.clip(tag * 1.25, 0, 1)[:, :, None] * KEY[2])
    small2 = small(f[TOP:], 1.1)

    px = np.concatenate([big.reshape(-1, 3), small2.reshape(-1, 3)]).astype(np.float32)
    px = px[px.max(1) > 24]
    cv2.setRNGSeed(7)
    _, _, c = cv2.kmeans(px, 15 - 4, None, (3, 60, 0.2), 3, cv2.KMEANS_PP_CENTERS)
    c = np.concatenate([KEY, c])
    c = c[np.argsort(c @ np.array([.3, .59, .11]))]
    pal = ["0x%04Xu" % ((int(r) >> 3) << 11 | (int(g) >> 2) << 5 | int(b) >> 3) for r, g, b in np.clip(c, 0, 255)]
    idx = lambda im: ((im[:, :, None] - c) ** 2).sum(3).argmin(2).astype(np.uint8)
    pic = np.zeros((H, W), np.uint8)
    b = idx(big)
    y0, x0 = (H - b.shape[0]) // 2, (W - b.shape[1]) // 2
    pic[y0:y0 + b.shape[0], x0:x0 + b.shape[1]] = b
    s = idx(small2)
    st = np.zeros_like(s)                                                     # (as the FM-1 puts it together)
    st[:ROWS] = pic[R0:R0 + ROWS]
    st[CUT[1] - R0:, :CUT[0]] = 0
    st[TY:, TX:] = s[TY:, TX:]
    sh = s.shape[0]
    s = st
    for name, q, f in (("SPLASH", pic, splash_h), ("START", s[TY:, TX:], start_h)):
        h, w = q.shape
        flat = [int(v) for v in q.flatten()]
        buf = make_egg.ac_pack(flat, w, h)
        assert make_egg.ac_unpack(buf, w, h) == flat
        body = ",".join(("\n    " if i % 24 == 0 else " ") + f"0x{v:02X}" for i, v in enumerate(buf))
        o = ["/* SPDX-License-Identifier: MPL-2.0 */",
             f"/* WASP CHOPPER: {name}, DJ Poloch 23's graffiti, made by tools/make_wasp_logo.py from art/wasp_chopper.jpg:",
             f" * {w} x {h}, 16 colours, range coded in {len(buf)} bytes. Regenerate it, don't edit it */",
             "#pragma once", "#include <stdint.h>"]
        if name == "START":
            o += [f"#define START_H {sh}", f"#define START_R0 {R0}", f"#define START_ROWS {ROWS}", f"#define START_CX {CUT[0]}",
                  f"#define START_CY {CUT[1]}", f"#define START_TX {TX}", f"#define START_TY {TY}", f"#define START_TW {w}",
                  f"#define START_TH {h}"]
        else:
            o += [f"#define SPLASH_W {w}", f"#define SPLASH_H {h}"]
        if name == "SPLASH":
            o.append(f"static const uint16_t SPLASH_PAL[16] = {{{', '.join(pal)}}};")
        o.append(f"static const uint8_t {name}_AC[{len(buf)}] = {{{body}\n}};")
        Path(f).write_text("\n".join(o) + "\n")
        print(name, w, h, len(buf), "B")
    if look:
        v = np.zeros((H, W * 2 + 10, 3), np.uint8)
        v[:, :W] = c[pic]
        v[:s.shape[0], W + 10:W + 10 + s.shape[1]] = c[s]
        cv2.imwrite(look, cv2.cvtColor(cv2.resize(v, None, fx=3, fy=3, interpolation=cv2.INTER_NEAREST), cv2.COLOR_RGB2BGR))


if __name__ == "__main__":
    main(*sys.argv[1:])
