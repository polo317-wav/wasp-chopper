#!/usr/bin/env python3
"""Rechnet das Titelbild einer WASP-Seite wie ein Raytracer der 90er (ray.c): ein GIF mit 24 Bildern, breit und hoch, dazu je ein Standbild.
  python3 titelbild.py                     WASP CHOPPER, nach media/titel/
  python3 titelbild.py PFAD/wasp-Tribe-    Wasptribe, nach site/lib/titel/
Braucht gcc, ffmpeg, numpy, scipy und Pillow."""
import pathlib, subprocess, sys, tempfile
import numpy as np
from PIL import Image
from scipy import ndimage as nd
HIER = pathlib.Path(__file__).resolve().parent
TRIBE = pathlib.Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else None
ZIEL = TRIBE / "site/lib/titel" if TRIBE else HIER.parents[1] / "media/titel"
TMP = pathlib.Path(tempfile.mkdtemp()); NAME = "tr" if TRIBE else "ch"; (TMP / "out").mkdir()

def abstand(m): return (nd.distance_transform_edt(~m) - nd.distance_transform_edt(m)).astype(np.float32)   # innen negativ
def teile(m, test):
    lab, n = nd.label(m); return np.isin(lab, [i + 1 for i, v in enumerate(nd.sum(m, lab, range(1, n + 1))) if test(v)])
if TRIBE:      # das Startbild, ein Klotz je Pixel des Displays
    l = teile(np.array(Image.open(TRIBE / "docs/logo.png").convert("L").resize((128, 64), 0)) > 127, lambda v: v > 3)
    M = np.pad(np.kron(l, np.ones((8, 8), bool)), 40); S = nd.gaussian_filter(abstand(M), 1.2)
    F = nd.binary_fill_holes(nd.binary_closing(M, iterations=10)); F[:170, 300:780] &= nd.binary_dilation(M, iterations=1)[:170, 300:780]
    P = nd.gaussian_filter(abstand(F | M), 1.2) - 7; T = np.full(M.shape + (3,), (225, 228, 235), np.uint8)
else:          # das Graffiti, nur der Schriftzug WASP
    a = np.array(Image.open(HIER.parents[1] / "media/graffiti.webp").convert("RGB")).astype(int)[:600]
    m = teile(a[..., 0] >= 212, lambda v: v > 9000); m |= teile(~m, lambda v: v < 260)
    y, x = np.where(m); q = np.s_[y.min():y.max() + 1, x.min():x.max() + 1]; M = np.pad(m[q], 40); S = nd.gaussian_filter(abstand(M), 3); P = S - 11
    T = np.full(M.shape + (3,), (251, 210, 0), np.uint8); T[40:-40, 40:-40] = np.where(m[q][..., None], a[q], (251, 210, 0))
S.tofile(TMP / f"{NAME}.sdf"); P.astype(np.float32).tofile(TMP / f"{NAME}.plt"); T.tofile(TMP / f"{NAME}.rgb")

subprocess.run(["gcc", "-O3", "-ffast-math", "-fopenmp", "-o", TMP / "ray", HIER / "ray.c", "-lm"], check=True); ZIEL.mkdir(parents=True, exist_ok=True)
for name, w, h, blick in (("breit", 480, 145, ("8.6", "0.36", "2.0") + (("8.6", "2.55") if TRIBE else ("8.0", "2.62"))), ("hoch", 195, 200, ("11.5", "0.42", "2.35") + (("8.7", "3.3") if TRIBE else ("8.3", "3.35")))):
    subprocess.run(["./ray", str(int(bool(TRIBE))), str(M.shape[1]), str(M.shape[0]), str(w), str(h), "0", "24", *blick], cwd=TMP, check=True)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-framerate", "10", "-i", TMP / f"out/{NAME}_{w}_%02d.ppm", "-vf", "split[a][b];[a]palettegen=max_colors=22:reserve_transparent=0:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle", "-loop", "0", ZIEL / f"{name}.gif"], check=True)
    i = Image.open(ZIEL / f"{name}.gif"); i.seek(0); i.convert("RGB").quantize(22, dither=0).save(ZIEL / f"{name}.png", optimize=True)
