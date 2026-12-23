# firmware/: die Firmware

Der Quellcode von WASP CHOPPER.

- **Anleitung (Deutsch):** [ANLEITUNG.md](ANLEITUNG.md), alles zu VOICE, VOICE FX und den Verzerrern
- **Handbuch (Englisch):** [MANUAL.md](MANUAL.md), alle übrigen Seiten, Regler und Tastenkürzel
- **Bauen:** `scripts/bootstrap.sh`, dann `./build.sh` (siehe die README im Hauptordner)

| Ordner | Inhalt |
|---|---|
| `app/` | der Code: `app/dsp/` die Klangerzeugung (`vox.c` die Stimme), `app/ui/` die Seiten |
| `art/` | das Graffiti; daraus machen `tools/make_wasp_logo.py` und `tools/make_wasp_icons.py` die Bilder der Firmware |
| `breaks/` | die Breaks |
| `base/` | fm1-base und felucca-bsp, die Plattform |
| `tests/` | die Engine-Tests und die Szenarien für den Simulator |

Woher der Code kommt, steht in [NOTICE.md](NOTICE.md).
