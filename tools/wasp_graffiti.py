#!/usr/bin/env python3
"""(FREETEKNO VOX / WASP SOUNDSYSTEM CHOPPAH, tools/make_wasp_boot.py reads its boot_export.npz)
WASP SOUNDSYSTEM: a sprayer puts up the piece, yellow outlines on black, glitching (frames -> GIF with ffmpeg).

The piece: dynamic, bouncing block letters with arrows, a 3D extrusion, shines and stars; a cartoon wasp peeking from
behind the W; SOUNDSYSTEM as a quick handstyle tag under it; drips. The sprayer (outlines too) walks along under it,
his arm following the can. The picture glitches now and then (rows jumping, red and green split apart, as the FM-1's
start-up logo), hard at the end."""
import math
import os
import subprocess
import sys

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from skimage.morphology import skeletonize

W, H = 640, 400
YEL = np.array([0, 212, 255], np.uint8)          # (BGR) the FM-1's yellow, 255 212 0
FONT = "/usr/share/fonts/truetype/google-fonts/ofl/anton/Anton-Regular.ttf"
OUT = sys.argv[1] if len(sys.argv) > 1 else "wasp_soundsystem_graffiti.gif"
FPS = 15
rng = np.random.default_rng(7)


# ---------------------------------------------------------------- the piece's shapes (masks), then its lines (strokes)
def letter_mask(ch, size):
    f = ImageFont.truetype(FONT, size)
    b = f.getbbox(ch)
    im = Image.new("L", (b[2] - b[0] + 40, b[3] - b[1] + 40), 0)
    ImageDraw.Draw(im).text((20 - b[0], 20 - b[1]), ch, font=f, fill=255)
    return np.array(im)


def place(canvas, m, cx, cy, ang, sx, sy, shear):
    h, w = m.shape
    a = math.radians(ang)
    # (around the glyph's centre: scale, shear, turn, then to cx, cy)
    S = np.array([[sx, shear * sx, 0], [0, sy, 0], [0, 0, 1]], float)
    R = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]], float)
    T0 = np.array([[1, 0, -w / 2], [0, 1, -h / 2], [0, 0, 1]], float)
    T1 = np.array([[1, 0, cx], [0, 1, cy], [0, 0, 1]], float)
    M = (T1 @ R @ S @ T0)[:2]
    out = cv2.warpAffine(m, M, (W, H), flags=cv2.INTER_LINEAR)
    return np.maximum(canvas, out)


def bez(p, n=60):                                 # a cubic curve through 4 points
    p = np.array(p, float)
    t = np.linspace(0, 1, n)[:, None]
    return ((1 - t) ** 3 * p[0] + 3 * (1 - t) ** 2 * t * p[1] + 3 * (1 - t) * t ** 2 * p[2] + t ** 3 * p[3])


def arrow_mask(canvas, pts, w0, w1, head):
    """a band along the curve pts, w0 wide at its start, w1 at its end, an arrowhead head long"""
    c = bez(pts, 80)
    d = np.gradient(c, axis=0)
    nrm = np.stack([-d[:, 1], d[:, 0]], 1)
    nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-9
    wv = np.linspace(w0, w1, len(c))[:, None] / 2
    poly = np.concatenate([c + nrm * wv, (c - nrm * wv)[::-1]])
    m = canvas.copy()
    cv2.fillPoly(m, [poly.astype(np.int32)], 255)
    tip_d = d[-1] / (np.linalg.norm(d[-1]) + 1e-9)
    tn = np.array([-tip_d[1], tip_d[0]])
    e = c[-1]
    tri = np.array([e + tn * head * 0.75, e + tip_d * head * 1.3, e - tn * head * 0.75])
    cv2.fillPoly(m, [tri.astype(np.int32)], 255)
    return m


def contours(mask):
    cs, _ = cv2.findContours((mask > 127).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    out = []
    for c in cs:
        c = c[:, 0, :].astype(float)
        if len(c) < 12:
            continue
        k = 5                                     # (smoothed a little: a hand's line, not pixel steps)
        cc = np.concatenate([c[-k:], c, c[:k]])
        ker = np.ones(2 * k + 1) / (2 * k + 1)
        sm = np.stack([np.convolve(cc[:, 0], ker, "valid"), np.convolve(cc[:, 1], ker, "valid")], 1)
        out.append(np.concatenate([sm, sm[:1]]))
    return out


def split_outside(path, mask, pad=2):
    """the parts of path outside mask (dilated by pad): a list of paths"""
    m = cv2.dilate((mask > 127).astype(np.uint8), np.ones((2 * pad + 1, 2 * pad + 1), np.uint8))
    segs, cur = [], []
    for x, y in path:
        xi, yi = int(round(x)), int(round(y))
        inside = 0 <= xi < W and 0 <= yi < H and m[yi, xi]
        if inside:
            if len(cur) > 3:
                segs.append(np.array(cur))
            cur = []
        else:
            cur.append((x, y))
    if len(cur) > 3:
        segs.append(np.array(cur))
    return segs


def ellipse_path(cx, cy, rx, ry, a0=0, a1=360, rot=0, n=None):
    n = n or max(16, int((abs(a1 - a0) / 360) * 2 * math.pi * max(rx, ry) / 3))
    t = np.radians(np.linspace(a0, a1, n))
    r = math.radians(rot)
    x, y = rx * np.cos(t), ry * np.sin(t)
    return np.stack([cx + x * math.cos(r) - y * math.sin(r), cy + x * math.sin(r) + y * math.cos(r)], 1)


def build():
    """-> strokes [(path, width, kind)], in the order sprayed, and the letters' mask"""
    letters = np.zeros((H, W), np.uint8)
    for word, size, top, track in (("WASP", 196, 22, 14), ("SOUNDSYSTEM", 60, 262, 7)):   # straight letters, upright
        f = ImageFont.truetype(FONT, size)
        ws = [f.getlength(c) for c in word]
        x = (W - (sum(ws) + track * (len(word) - 1))) / 2
        im = Image.new("L", (W, H), 0)
        d = ImageDraw.Draw(im)
        by = f.getbbox("H")[1]
        for c, cw in zip(word, ws):
            d.text((x, top - by), c, font=f, fill=255)
            x += cw + track
        letters = np.maximum(letters, np.array(im))
    strokes = []
    for c in sorted(contours(letters), key=lambda c: (c[:, 1].mean() > 240, c[:, 0].mean())):
        strokes.append((c, 3, "outline"))
    ext = np.zeros_like(letters)                  # the 3D block, down and right
    ext[8:, 8:] = letters[:-8, :-8]
    for c in contours(ext):
        for sg in split_outside(c, letters, 2):
            strokes.append((sg, 2, "extrude"))
    # the shines: a short stroke in each big letter's upper left
    n, lab, st, _ = cv2.connectedComponentsWithStats((letters > 127).astype(np.uint8))
    for i in range(1, n):
        x, y, w, h, area = st[i]
        if h < 120:
            continue
        sx, sy = x + w * 0.22, y + 24
        strokes.append((np.array([(sx, sy + 26), (sx, sy + 6), (sx + 14, sy)], float), 2, "shine"))
    return strokes, letters


# ---------------------------------------------------------------- the sprayer: a cartoon guy, side on, crouched
class Part:
    """one piece of him, solid: its shape a mask (so it hides whatever is behind it, itself folded over too), its
    outline traced round that mask, its details drawn inside it only. Painted back to front (commit)"""
    def __init__(self):
        self.m = np.zeros((H, W), np.uint8)
        self.det = []

    def poly(self, pts):
        cv2.fillPoly(self.m, [np.round(np.asarray(pts)).astype(np.int32)], 255, cv2.LINE_8)
        return self

    def tube(self, pts, w0, w1=None):           # a sleeve or a trouser leg: round all along, w0 to w1 wide
        pts = np.asarray(pts, float)
        if len(pts) < 3:
            pts = np.linspace(pts[0], pts[-1], 16)
        seg = np.linalg.norm(np.diff(pts, axis=0), axis=1)
        dense = [pts[0]]
        for i, sl in enumerate(seg):                    # (a circle every 2 px: no gaps)
            k = max(1, int(sl / 2))
            for t in range(1, k + 1):
                dense.append(pts[i] + (pts[i + 1] - pts[i]) * t / k)
        dense = np.array(dense)
        w1 = w0 if w1 is None else w1
        for i, (x, y) in enumerate(dense):
            r = (w0 + (w1 - w0) * i / max(1, len(dense) - 1)) / 2
            cv2.circle(self.m, (int(round(x)), int(round(y))), max(1, int(round(r))), 255, -1, cv2.LINE_8)
        return self

    def circle(self, c, r):
        cv2.circle(self.m, (int(round(c[0])), int(round(c[1]))), int(round(r)), 255, -1, cv2.LINE_8)
        return self

    def line(self, pts, lw=2):
        self.det.append((np.asarray(pts, float), lw))
        return self

    def commit(self, img, col, lw=3):
        if not self.m.any():
            return
        img[self.m > 0] = 0                              # what is behind it, hidden
        if self.det:                                     # its details, kept inside it
            lay = np.zeros_like(img)
            for pts, w in self.det:
                cv2.polylines(lay, [np.round(pts).astype(np.int32)], False, col, w, cv2.LINE_AA)
            inside = cv2.erode(self.m, np.ones((3, 3), np.uint8)) > 0
            img[inside] = np.maximum(img[inside], lay[inside])
        cs, _ = cv2.findContours(self.m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
        cv2.polylines(img, cs, True, col, lw, cv2.LINE_AA)


def _shoe(ox, oy, flip=1.0):
    """a fat sneaker, toes to the left (flip -1: to the right), its sole on oy"""
    P = lambda pts: [(ox + flip * x, oy + y) for x, y in pts]
    sh = Part().poly(P([(-34, 0), (-36, -10), (-26, -20), (-6, -26), (8, -34), (22, -34), (28, -22), (30, 0)]))
    sh.line(P([(-36, -6), (30, -6)]), 2).line(P([(-10, -24), (-2, -14)]), 2).line(P([(-2, -28), (6, -18)]), 2)
    sh.line(P([(-24, -14), (4, -12), (18, -22)]), 1)
    return sh


def sprayer(img, bx, hand, by=0, spraying=True, arm=True):
    """bx: where he crouches (his hip); hand: where the can is (x, y). Chunky: big head, beanie, glasses, a big nose,
    a baggy hoodie, track pants with stripes, fat sneakers. Back to front, each part hiding what is behind it"""
    col = tuple(int(v) for v in YEL)
    K = 1.18
    gy = 400 + by                                                    # the ground
    L = lambda x, y: (bx + K * x, gy + K * y)
    parts = []
    # the back leg: knee down near the ground, heel up; its shoe
    leg = bez([L(24, -104), L(52, -78), L(56, -36), L(86, -22)], 24)
    parts.append(Part().tube(leg, 58 * K, 36 * K).line(leg + np.array([6, -10]), 2).line(leg + np.array([12, -5]), 2))
    parts.append(_shoe(bx + K * 100, gy, flip=-1.0))
    # the other arm, down by his side, a second can in his fist
    arm2 = bez([L(30, -176), L(56, -150), L(58, -118), L(44, -100)], 16)
    parts.append(Part().tube(arm2, 38 * K, 28 * K))
    parts.append(Part().poly([L(34, -110), L(56, -110), L(56, -58), L(34, -58)]).line([L(34, -98), L(56, -98)], 1))
    parts.append(Part().circle(L(45, -104), 13 * K))
    # the hood, then the hoodie over it: wide, leaning to the wall
    parts.append(Part().poly([L(20, -210), L(50, -220), L(70, -198), L(64, -174), L(40, -170)]))
    tor = Part().poly([L(-52, -90), L(-20, -82), L(36, -88), L(62, -112), L(66, -164), L(54, -196), L(18, -210),
                       L(-24, -206), L(-54, -186), L(-62, -140)])
    tor.line([L(-16, -204), L(-26, -150), L(-34, -88)], 2).line([L(-48, -126), L(0, -120), L(10, -96)], 2)
    tor.line([L(-52, -98), L(36, -94)], 2).line([L(-40, -160), L(-30, -150)], 1).line([L(30, -150), L(44, -140)], 1)
    parts.append(tor)
    # the front leg: knee up, foot flat in front; its shoe
    leg = bez([L(-14, -100), L(-50, -112), L(-62, -82), L(-52, -22)], 24)
    parts.append(Part().tube(leg, 62 * K, 38 * K).line(leg + np.array([-8, 4]), 2).line(leg + np.array([-14, 9]), 2))
    parts.append(_shoe(bx - K * 60, gy))
    # the head: big; the ear, the glasses, a brow, the mouth; then the nose over it, the beanie over the top
    hx, hy = L(-14, -244)
    R = 36 * K
    hd = Part().poly(ellipse_path(hx, hy, R, R * 1.06))
    hd.line(ellipse_path(hx - R * 0.62, hy - R * 0.1, R * 0.3, R * 0.3), 2)
    hd.line(ellipse_path(hx - R * 0.7, hy - R * 0.08, 2, 2), 3)
    hd.line([(hx - R * 0.32, hy - R * 0.12), (hx + R * 0.36, hy - R * 0.05)], 2)
    hd.line(ellipse_path(hx + R * 0.42, hy + R * 0.06, R * 0.2, R * 0.3, -80, 120), 2)
    hd.line([(hx - R * 0.95, hy + R * 0.66), (hx - R * 0.55, hy + R * 0.6)], 2)
    hd.line([(hx - R * 0.95, hy - R * 0.5), (hx - R * 0.4, hy - R * 0.55)], 2)
    hd.line([(hx - R * 0.6, hy + R * 0.95), (hx - R * 0.1, hy + R * 1.02)], 1)
    parts.append(hd)
    parts.append(Part().poly(ellipse_path(hx - R * 1.22, hy + R * 0.22, R * 0.52, R * 0.38, rot=-12)))   # the nose
    bn = Part().poly([(hx - R * 1.02, hy - R * 0.28), (hx - R * 1.0, hy - R * 0.7), (hx - R * 0.6, hy - R * 1.22),
                      (hx, hy - R * 1.42), (hx + R * 0.62, hy - R * 1.2), (hx + R * 1.0, hy - R * 0.66),
                      (hx + R * 0.98, hy - R * 0.22)])
    bn.line([(hx - R * 1.02, hy - R * 0.5), (hx + R * 0.99, hy - R * 0.44)], 2)
    for k in range(-4, 5):
        bn.line([(hx + R * 0.22 * k, hy - R * 0.47), (hx + R * 0.22 * k + 2, hy - R * 0.27)], 1)
    parts.append(bn)
    # the spraying arm: shoulder, elbow, a puffy sleeve; the can; the fist round it (front of all; arm 0: none, the
    # FM-1's boot draws it itself)
    sx, sy = L(-26, -184)
    if not arm:
        for pt in parts:
            pt.commit(img, col, 3 if pt.m.sum() > 255 * 900 else 2)
        return
    hxp, hyp = hand
    dx, dy = hxp - sx, hyp - sy
    Ln = math.hypot(dx, dy) + 1e-6
    seg = 110
    if Ln < 2 * seg:
        a = math.atan2(dy, dx)
        b = math.acos(min(1.0, Ln / (2 * seg)))
        ex, ey = sx + seg * math.cos(a - b), sy + seg * math.sin(a - b)
    else:
        ex, ey = sx + dx / 2, sy + dy / 2
    arm = bez([(sx, sy), (sx + (ex - sx) * 0.8, sy + (ey - sy) * 0.8), (ex + (hxp - ex) * 0.25, ey + (hyp - ey) * 0.25), (hxp, hyp + 14)], 30)
    parts.append(Part().tube(arm, 44 * K, 26 * K).line([(ex - 8, ey - 6), (ex + 6, ey + 8)], 1))
    parts.append(Part().poly([(hxp - 10, hyp + 4), (hxp + 10, hyp + 4), (hxp + 10, hyp + 42), (hxp - 10, hyp + 42)])
                 .line([(hxp - 10, hyp + 13), (hxp + 10, hyp + 13)], 1))
    parts.append(Part().poly([(hxp - 4, hyp - 4), (hxp + 4, hyp - 4), (hxp + 4, hyp + 5), (hxp - 4, hyp + 5)]))   # its nozzle
    parts.append(Part().circle((hxp + 3, hyp + 24), 14).line([(hxp - 6, hyp + 16), (hxp - 6, hyp + 30)], 1)
                 .line([(hxp - 1, hyp + 14), (hxp - 1, hyp + 32)], 1))
    for pt in parts:
        pt.commit(img, col, 3 if pt.m.sum() > 255 * 900 else 2)


# ---------------------------------------------------------------- the glitch (the FM-1's start-up look, louder)
def glitch(img, amt, seed):
    """amt 0..1: rows jumping, red and green apart, blocks moved, noise"""
    if amt <= 0:
        return img
    r = np.random.default_rng(seed)
    out = img.copy()
    for _ in range(int(2 + amt * 10)):            # bands of rows jumping sideways
        y = int(r.integers(0, H - 4))
        h = int(r.integers(2, 6 + int(amt * 26)))
        dx = int(r.integers(-1, 2) * r.integers(4, 6 + int(amt * 60)))
        out[y:y + h] = np.roll(out[y:y + h], dx, axis=1)
    if amt > 0.4:                                 # a block moved
        for _ in range(int(amt * 3)):
            x, y = int(r.integers(0, W - 120)), int(r.integers(0, H - 60))
            w, h = int(r.integers(40, 160)), int(r.integers(10, 50))
            dx, dy = int(r.integers(-40, 40)), int(r.integers(-10, 10))
            src = out[y:y + h, x:x + w].copy()
            y2, x2 = max(0, min(H - h, y + dy)), max(0, min(W - w, x + dx))
            out[y2:y2 + h, x2:x2 + w] = src
    d = int(2 + amt * 9)                          # red one way, green the other (yellow splits in two)
    b, g, rr = cv2.split(out)
    rr = np.roll(rr, d, axis=1)
    g = np.roll(g, -d // 2, axis=1)
    out = cv2.merge([b, g, rr])
    n = int(amt * 900)                            # noise
    ys, xs = r.integers(0, H, n), r.integers(0, W, n)
    out[ys, xs] = np.array([(0, 212, 255), (0, 0, 255), (0, 255, 0), (255, 255, 255)], np.uint8)[r.integers(0, 4, n)]
    if amt > 0.6:                                 # scanlines
        out[::3] = (out[::3] * 0.55).astype(np.uint8)
    return out


def steady_split(img, d=2):                       # the held look: the red two pixels off (as the FM-1's logo)
    b, g, r = cv2.split(img)
    return cv2.merge([b, g, np.roll(r, d, axis=1)])


# ---------------------------------------------------------------- the film
def main():
    strokes, letters = build()
    lens = [float(np.sum(np.linalg.norm(np.diff(p, axis=0), axis=1))) for p, _, _ in strokes]
    total = sum(lens)
    n_draw = 120
    per = total / n_draw
    col = tuple(int(v) for v in YEL)
    art = np.zeros((H, W, 3), np.uint8)
    mist = np.zeros((H, W), np.float32)           # the overspray, faint, kept
    drips = []                                    # (x, y0, length now, length to reach)
    frames = []
    first = np.full((H, W), -1, np.int32)        # (the FM-1's boot animation: when each pixel was sprayed)
    track = []                                    # (and where the can and he were)
    bx = 520.0
    tmp = "frames"
    os.makedirs(tmp, exist_ok=True)

    def frame(img, hand=None, gl=0.0, seed=0, held=False, body=None):
        f = img.copy()
        m = np.clip(mist * 255, 0, 120).astype(np.uint8)
        f = np.maximum(f, (m[:, :, None].astype(np.float32) / 255 * YEL).astype(np.uint8))
        for x, y0, ln, _ in drips:
            if ln > 1:
                cv2.line(f, (int(x), int(y0)), (int(x), int(y0 + ln)), col, 2, cv2.LINE_AA)
                cv2.circle(f, (int(x), int(y0 + ln)), 2, col, -1, cv2.LINE_AA)
        if hand is not None:
            sprayer(f, int(body), hand)
        if held:
            f = steady_split(f)
        f = glitch(f, gl, seed)
        frames.append(f)

    # 1. the glitch first, out of black, the wall bare
    for i in range(8):
        frame(art, gl=max(0.0, 0.9 - i * 0.13), seed=100 + i)
    # 2. the spraying
    si, pos = 0, 0.0                              # stroke, how far along it
    fi = 0
    while si < len(strokes):
        budget = per
        nozzle = None
        while budget > 1e-3 and si < len(strokes):
            p, wdt, kind = strokes[si]
            seglen = np.linalg.norm(np.diff(p, axis=0), axis=1)
            cum = np.concatenate([[0], np.cumsum(seglen)])
            end = min(cum[-1], pos + budget)
            a = np.searchsorted(cum, pos, "right") - 1
            b = np.searchsorted(cum, end, "right")
            pts = p[max(0, a):min(len(p), b + 1)]
            if len(pts) >= 2:
                cv2.polylines(art, [np.round(pts).astype(np.int32)], False, col, wdt, cv2.LINE_AA)
                for x, y in pts[:: max(1, len(pts) // 6)]:      # the mist round the line
                    k = 14
                    xs = np.clip((x + rng.normal(0, 5, k)).astype(int), 0, W - 1)
                    ys = np.clip((y + rng.normal(0, 5, k)).astype(int), 0, H - 1)
                    mist[ys, xs] += 0.25
                nozzle = pts[-1]
                if kind == "outline" and rng.random() < 0.05 and pts[-1][1] > 150:   # a drip from the bottoms
                    drips.append([pts[-1][0], pts[-1][1], 0.0, float(rng.uniform(10, 34))])
            budget -= end - pos
            pos = end
            if pos >= cum[-1] - 1e-3:
                si += 1
                pos = 0.0
        if nozzle is None:
            continue
        for d in drips:                           # the drips run
            d[2] = min(d[3], d[2] + 1.6)
        target = float(np.clip(nozzle[0] + 150, 160, 680))   # he shuffles along under it, the can in reach
        if fi == 0:
            bx = target
        bx += (target - bx) * 0.3
        hand = (nozzle[0] + 14, nozzle[1] + 22)
        hot = frame_img = art.copy()
        for _ in range(60):                       # the spray going on now: a bright cloud at the nozzle
            x, y = nozzle + rng.normal(0, 4, 2)
            if 0 <= x < W and 0 <= y < H:
                hot[int(y), int(x)] = YEL
        gl = 0.0
        if fi % 23 in (11, 12):                   # now and then, a short glitch
            gl = 0.35 if fi % 23 == 11 else 0.15
        lit = art.max(axis=2) > 0
        first[lit & (first < 0)] = fi
        track.append((fi, float(nozzle[0]), float(nozzle[1]), float(hand[0]), float(hand[1]), float(bx)))
        frame(hot, hand=hand, gl=gl, seed=fi, body=bx)
        fi += 1
    np.savez_compressed("boot_export.npz", art=art, first=first, track=np.array(track), n=fi)
    # 3. he steps back and out to the right, the drips still running
    hand = (float(nozzle[0] + 18), float(nozzle[1] + 26))
    for i in range(16):
        for d in drips:
            d[2] = min(d[3], d[2] + 1.6)
        bx += 22
        hand = (hand[0] + 26, hand[1] + 10)
        frame(art, hand=hand, body=bx, seed=500 + i)
    # 4. the piece: glitching hard, settling (the FM-1's logo), held with the red off
    for i in range(14):
        frame(art, gl=max(0.0, 1.0 - i * 0.075), seed=700 + i, held=True)
    for i in range(22):
        gl = 0.25 if i in (9, 10, 17) else 0.0
        frame(art, gl=gl, seed=800 + i, held=True)

    for k, f in enumerate(frames):
        cv2.imwrite(f"{tmp}/f{k:04d}.png", f)
    pal = "palette.png"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", f"{tmp}/f%04d.png",
                    "-vf", "palettegen=max_colors=64:stats_mode=full", pal], check=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", f"{tmp}/f%04d.png", "-i", pal,
                    "-lavfi", "paletteuse=dither=none", "-loop", "0", OUT], check=True)
    print(OUT, len(frames), "frames", os.path.getsize(OUT) // 1024, "KB")


if __name__ == "__main__":
    main()
