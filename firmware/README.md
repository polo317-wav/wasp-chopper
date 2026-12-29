# firmware/: die Firmware

Der Quellcode von WASP CHOPPER.

- **Anleitung:** [ANLEITUNG.md](ANLEITUNG.md) (Englisch: [GUIDE.md](GUIDE.md)), alles zu VOICE, VOICE FX und den Verzerrern
- **Handbuch:** [HANDBUCH.md](HANDBUCH.md) (Englisch: [MANUAL.md](MANUAL.md)), alle übrigen Seiten, Regler und Tastenkürzel
- **Bauen:** `scripts/bootstrap.sh`, dann `./build.sh` (siehe die README im Hauptordner)

| Ordner | Inhalt |
|---|---|
| `app/` | der Code: `app/dsp/` die Klangerzeugung (`vox.c` die Stimme), `app/ui/` die Seiten |
| `art/` | das Graffiti; `tools/make_wasp_icons.py` macht daraus die Wespen, das Startbild kommt aus `tools/make_boot_picture.py` |
| `breaks/` | die Breaks |
| `base/` | fm1-base und felucca-bsp, die Plattform |
| `tests/` | die Engine-Tests und die Szenarien für den Simulator |

Woher der Code kommt, steht in [NOTICE.md](NOTICE.md).
