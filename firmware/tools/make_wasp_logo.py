#!/usr/bin/env python3
# SPDX-License-Identifier: MPL-2.0
"""WASP CHOPPER: DJ Poloch 23's own graffiti (art/wasp_chopper.jpg) as the start-up picture and, small, the start
screen's lettering: 16 colours of its own, both range coded as LOAF BREAKER's splash (make_egg.py --ac).

  python3 tools/make_wasp_logo.py art/wasp_chopper.jpg app/splash_data.h app/start_data.h [PREVIEW.png]"""
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import make_egg  # noqa: E402

W, H, LH = 240, 228, 120                 # the splash; the start screen's lettering, rows
KEY = np.array([(0, 0, 0), (174, 144, 0), (251, 210, 0), (255, 115, 50), (255, 247, 215)], np.float32)
PAD = 26


def art(path):
    im = cv2.cvtColor(cv2.imread(path), cv2.COLOR_BGR2RGB).astype(np.float32)
    split = 632                                                               # (WASP above, the sprayed CHOPPER under)
    top = cv2.medianBlur(im[:split].astype(np.uint8), 5).astype(np.float32)
    k = ((top[:, :, None] - KEY) ** 2).sum(3).argmin(2)                       # (flat colours again: no JPEG, no specks)
    tag = np.clip(im[:, :, 1] / 200 * 1.35, 0, 1)
    tag[:600] = 0
    tag = cv2.GaussianBlur(tag, (0, 0), 3)
    # the picture ends inside the W on the left: each piece rounded off there, with its shine
    ext = np.zeros((split, PAD), k.dtype)
    col = np.where(k[:, 1] > 0)[0]
    for run in np.split(col, np.where(np.diff(col) > 3)[0] + 1):
        if len(run) < 25:
            continue
        a, b = run[0], run[-1]
        for y in range(a, b + 1):
            t = (y - (a + b) / 2) / ((b - a) / 2 + 1)
            n = int((PAD - 4) * max(0.0, 1 - abs(t) ** 2.6) ** 0.5)
            ext[y, PAD - n:] = k[y, 1] if k[y, 1] != 4 else 2
            if n > 5:
                ext[y, PAD - n:PAD - n + 5] = 4
    k = np.concatenate([ext, k], 1)
    out = np.zeros((im.shape[0], im.shape[1] + PAD, 3), np.float32)
    out[:split] = KEY[k]
    t = np.zeros(out.shape[:2], np.float32)
    t[:, PAD:] = tag
    return out, t


def place(a, t, w, h, up, gain):         # (up: CHOPPER moved nearer; gain: thin strokes brighter when small)
    hh = a.shape[0]
    m = np.float32([[1, 0, 0], [0, 1, -up]])
    t = cv2.warpAffine(t, m, (a.shape[1], hh))
    full = np.maximum(a, t[:, :, None] * KEY[2])
    ys, xs = np.where(full.max(2) > 60)
    full = full[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    s = min(w / full.shape[1], h / full.shape[0])
    sw, sh = int(full.shape[1] * s), int(full.shape[0] * s)
    lin = cv2.resize((full / 255) ** 1.6, (sw, sh), interpolation=cv2.INTER_AREA)
    r = np.clip(lin, 0, 1) ** (1 / 1.6 / gain) * 255
    return r


def main(src, splash_h, start_h, look=None):
    a, t = art(src)
    big, small = place(a, t, W - 2, H - 4, 30, 1.0), place(a, t, 200, LH, 48, 1.12)
    px = np.concatenate([big.reshape(-1, 3), small.reshape(-1, 3)]).astype(np.float32)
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
    s = idx(small)
    for name, q, f in (("SPLASH", pic, splash_h), ("START", s, start_h)):
        h, w = q.shape
        flat = [int(v) for v in q.flatten()]
        buf = make_egg.ac_pack(flat, w, h)
        assert make_egg.ac_unpack(buf, w, h) == flat
        body = ",".join(("\n    " if i % 24 == 0 else " ") + f"0x{v:02X}" for i, v in enumerate(buf))
        o = ["/* SPDX-License-Identifier: MPL-2.0 */",
             f"/* WASP CHOPPER: {name}, DJ Poloch 23's graffiti, made by tools/make_wasp_logo.py from art/wasp_chopper.jpg:",
             f" * {w} x {h}, 16 colours, range coded in {len(buf)} bytes. Regenerate it, don't edit it */",
             "#pragma once", "#include <stdint.h>", f"#define {name}_W {w}", f"#define {name}_H {h}"]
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
