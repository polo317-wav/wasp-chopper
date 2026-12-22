#!/usr/bin/env python3
# SPDX-License-Identifier: MPL-2.0
"""FREETEKNO VOX / WASP SOUNDSYSTEM CHOPPAH: the boot animation, from the graffiti GIF's film (tools/wasp_graffiti.py:
run it first in a folder, it leaves boot_export.npz there: the finished piece, when each pixel was sprayed, where the
can and the sprayer were).

  cd SOMEWHERE && python3 TOOLS/wasp_graffiti.py wasp.gif     # -> boot_export.npz
  python3 tools/make_wasp_boot.py SOMEWHERE/boot_export.npz app/splash_data.h app/boot_anim.h

The GIF's 640 x 400 at 3/8: 240 x 150, BOOT_OY rows down the splash's 228.
  splash_data.h  SPLASH: the finished piece (letters, 3D, shines), 16 yellows, range coded (make_egg.py --ac): the held
                 picture, the glitch's, and the start screen's lettering (its rows BOOT_LET_R0 .. + BOOT_LET_N)
  boot_anim.h    BOOT_T_AC: when each pixel of it is sprayed, 1..15 (0 not part of it), range coded the same way;
                 BOOT_SP_AC: the sprayer without his spraying arm, 0 clear, 1 black (he hides what is behind him),
                 2..15 his yellow lines; BOOT_POS: for each of the 16 steps where his hand (the can) and his hip are; his
                 shoulder against his hip (the screen draws the arm, shoulder to hand)"""
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import make_egg  # noqa: E402
import wasp_graffiti as g  # noqa: E402

S, OY, W, H = 3 / 8, 39, 240, 228


def window(y, x):
    return slice(int(y / S), max(int(y / S) + 1, int(np.ceil((y + 1) / S)))), slice(int(x / S), max(int(x / S) + 1, int(np.ceil((x + 1) / S))))


def main(npz, splash_h, boot_h):
    d = np.load(npz)
    art, first, track, n = d["art"], d["first"], d["track"], int(d["n"])
    lum = art[:, :, 1].astype(np.float32) / 212.0                         # (the yellow's green: 212 at full)
    small = cv2.resize(lum, (W, int(400 * S)), interpolation=cv2.INTER_AREA)
    grey = np.clip(np.round(np.power(np.clip(small * 1.6, 0, 1), 0.8) * 15), 0, 15).astype(np.uint8)
    tm = np.zeros_like(grey)
    big = np.where(first >= 0, first, 1 << 20)
    for y in range(grey.shape[0]):
        for x in range(W):
            if not grey[y, x]:
                continue
            ys, xs = window(y, x)
            f = int(big[ys, xs].min())
            if f >= 1 << 20:                                                  # (an edge's grey only: its neighbours')
                y0, y1, x0, x1 = max(0, int(y / S) - 3), int((y + 1) / S) + 3, max(0, int(x / S) - 3), int((x + 1) / S) + 3
                f = int(big[y0:y1, x0:x1].min())
            tm[y, x] = 15 if f >= 1 << 20 else 1 + min(14, f * 15 // max(1, n + 1))
    pic = np.zeros((H, W), np.uint8)
    tpl = np.zeros((H, W), np.uint8)
    pic[OY:OY + grey.shape[0]] = grey[:H - OY]
    tpl[OY:OY + grey.shape[0]] = tm[:H - OY]
    rows = np.where(pic.max(axis=1) > 0)[0]
    let_r0, let_n = int(rows.min()), int(rows.max() - rows.min() + 1)
    # the splash: the finished piece
    pal = []
    for i in range(16):
        r, gg, b = 255 * i // 15, 212 * i // 15, 0
        pal.append("0x%04Xu" % (((r >> 3) << 11) | ((gg >> 2) << 5) | (b >> 3)))
    rle = bytearray()
    for row in pic:
        x = 0
        while x < W:
            v, k = row[x], 1
            while x + k < W and row[x + k] == v and k < 16:
                k += 1
            rle.append(int(v) | (k - 1) << 4)
            x += k
    hdr, nb = make_egg.ac_header("SPLASH", "wasp_graffiti.py's last frame", W, H, 16, ", ".join(pal), bytes(rle))
    hdr = hdr.replace("GLOUPI BREAKS: SPLASH, made by tools/make_egg.py from", "WASP SOUNDSYSTEM CHOPPAH: SPLASH, made by tools/make_wasp_boot.py (make_egg.py's coder) from")
    hdr = hdr.replace("16 greys,", "16 yellows,")
    Path(splash_h).write_text(hdr)
    tbuf = make_egg.ac_pack([int(v) for v in tpl.flatten()], W, H)
    assert make_egg.ac_unpack(tbuf, W, H) == [int(v) for v in tpl.flatten()]
    # the sprayer without his spraying arm, at hip x 320, on a ground no colour has
    REF = 320
    img = np.full((400, 640, 3), (255, 0, 255), np.uint8)
    g.sprayer(img, REF, None, arm=False)
    clear = np.all(img == (255, 0, 255), axis=2)
    lumi = np.where(clear, 0, img[:, :, 1].astype(np.float32) / 212.0)
    op = cv2.resize((~clear).astype(np.float32), (W, int(400 * S)), interpolation=cv2.INTER_AREA)
    li = cv2.resize(lumi.astype(np.float32), (W, int(400 * S)), interpolation=cv2.INTER_AREA)
    li = np.where(op > 0, li / np.maximum(op, 1e-6), 0)
    sp = np.where(op < 0.5, 0, 1 + np.clip(np.round(np.power(np.clip(li * 1.5, 0, 1), 0.8) * 14), 0, 14)).astype(np.uint8)
    ys, xs = np.where(sp > 0)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    spc = sp[y0:y1, x0:x1]
    sbuf = make_egg.ac_pack([int(v) for v in spc.flatten()], int(x1 - x0), int(y1 - y0))
    assert make_egg.ac_unpack(sbuf, int(x1 - x0), int(y1 - y0)) == [int(v) for v in spc.flatten()]
    sp_dx = int(x0 - round(REF * S))                                          # (his sprite's left against his hip)
    sp_y = int(y0) + OY
    K = 1.18
    sh_dx = int(round(K * -26 * S))
    sh_y = int(round((400 + K * -184) * S)) + OY
    # where he is at each of the 16 steps: the last frame of each step (step 0: before the first line)
    pos = []
    for b in range(16):
        fr = [track[0]] if b == 0 else [t for t in track if 1 + min(14, int(t[0]) * 15 // max(1, n + 1)) == b]
        t = fr[-1] if fr else (pos and None)
        if t is None:
            pos.append(pos[-1])
            continue
        pos.append((int(round(t[3] * S)), int(round(t[4] * S)) + OY, int(round(t[5] * S)), 0))
    body = lambda buf: ",".join(("\n    " if i % 24 == 0 else " ") + f"0x{b:02X}" for i, b in enumerate(buf))
    out = ["/* SPDX-License-Identifier: MPL-2.0 */",
           "/* WASP SOUNDSYSTEM CHOPPAH: the boot animation (a sprayer puts up WASP SOUNDSYSTEM), made by",
           f" * tools/make_wasp_boot.py from tools/wasp_graffiti.py's film: {len(tbuf)} + {len(sbuf)} bytes. Regenerate it, don't edit it */",
           "#pragma once", "#include <stdint.h>",
           f"#define BOOT_OY {OY}                    /* (the piece's first row in the splash) */",
           f"#define BOOT_LET_R0 {let_r0}               /* (its lettering's rows: the start screen's) */",
           f"#define BOOT_LET_N {let_n}",
           f"#define BOOT_SP_W {int(x1 - x0)}", f"#define BOOT_SP_H {int(y1 - y0)}",
           f"#define BOOT_SP_DX {sp_dx}                /* (his sprite's left, from his hip's x) */",
           f"#define BOOT_SP_Y {sp_y}                  /* (its top row in the splash) */",
           f"#define BOOT_SH_DX {sh_dx}                 /* (his shoulder, from his hip's x; its row) */",
           f"#define BOOT_SH_Y {sh_y}",
           f"static const uint8_t BOOT_T_AC[{len(tbuf)}] = {{{body(tbuf)}\n}};",
           f"static const uint8_t BOOT_SP_AC[{len(sbuf)}] = {{{body(sbuf)}\n}};",
           "static const int16_t BOOT_POS[16][4] = {   /* each step: his hand x, y (splash rows), his hip x, 0 */"]
    out.append("    " + ", ".join("{%d, %d, %d, %d}" % p for p in pos) + "};")
    Path(boot_h).write_text("\n".join(out) + "\n")
    print(f"splash {nb} B, time {len(tbuf)} B, sprite {len(sbuf)} B ({x1 - x0} x {y1 - y0}), lettering rows {let_r0}..{let_r0 + let_n}")
    prev = np.zeros((H, W, 3), np.uint8)                                      # (a look: the steps as the FM-1 draws them)
    shots = []
    for b in (0, 5, 10, 15):
        f = np.zeros((H, W, 3), np.uint8)
        on = (tpl > 0) & (tpl <= b)
        pi = pic.astype(np.int32)
        f[on] = (np.stack([np.zeros_like(pi), pi * 212 // 15, pi * 255 // 15], 2))[on]
        hx, hy, bx, _ = pos[b]
        for yy in range(spc.shape[0]):
            for xx in range(spc.shape[1]):
                v = spc[yy, xx]
                X, Y = bx + sp_dx + xx, sp_y + yy
                if v and 0 <= X < W and 0 <= Y < H:
                    f[Y, X] = (0, 0, 0) if v == 1 else (0, (int(v) - 1) * 212 // 14, (int(v) - 1) * 255 // 14)
        cv2.line(f, (bx + sh_dx, sh_y), (hx, hy), (0, 212, 255), 7)
        cv2.line(f, (bx + sh_dx, sh_y), (hx, hy), (0, 0, 0), 3)
        shots.append(f)
    cv2.imwrite(str(Path(boot_h).with_suffix(".png")), np.concatenate(shots, 1))


if __name__ == "__main__":
    main(*sys.argv[1:4])
