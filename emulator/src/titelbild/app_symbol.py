#!/usr/bin/env python3
"""Das Symbol für den Startbildschirm (iPhone, iPad, Android): der ganze Wespenkopf aus Wasptribes Startbild
(media/wasptribe.png), die Fühler enger gelegt, damit er im Quadrat groß bleibt. -> lib/icons/app-180.png, app-192.png, app-512.png"""
from pathlib import Path

from PIL import Image

EMU = Path(__file__).resolve().parents[2]
N, GELB, SCHWARZ = 90, (251, 210, 0), (0, 0, 0)          # Raster des Symbols: 90 x 90 Pixel
kopf = Image.open(EMU / "media/wasptribe.png").convert("L").resize((128, 64), Image.NEAREST)
an = {(x - 17, y) for x in range(17, 111) for y in range(5, 64) if kopf.getpixel((x, y)) > 127}
an = {(x, y) for x, y in an if y > 14 or 28 < x < 65}      # ohne die alten Fühler-Punkte
for x0, y0 in ((25, 1), (21, -4), (16, -7), (11, -6), (8, -1)):   # die neuen, links; rechts gespiegelt
    an = {(x, y) for x, y in an if not (y < 5 and x in (x0, 93 - x0))}
    an |= {(x, y0 + j) for i in range(4) for j in range(4) for x in (x0 + i, 93 - x0 - i)}
top, bot = min(y for _, y in an), max(y for _, y in an)
dy = (N - (bot - top + 1)) // 2 - top
bild = Image.new("RGB", (N, N), SCHWARZ)
for x, y in an:
    bild.putpixel((x - 2, y + dy), GELB)                   # (94 Spalten der Vorlage, Mitte auf die 90)
for g in (180, 192, 512):
    k = g // N
    b = Image.new("RGB", (g, g), SCHWARZ)
    b.paste(bild.resize((N * k, N * k), Image.NEAREST), ((g - N * k) // 2,) * 2)
    b.quantize(2).save(EMU / f"lib/icons/app-{g}.png", optimize=True)
