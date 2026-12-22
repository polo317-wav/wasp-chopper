# firmware/: die Firmware

Der Quellcode von WASP SOUNDSYSTEM CHOPPAH, auf Basis von LOAF BREAKER 0.9.137
([README von LOAF BREAKER](README-LOAF-BREAKER.md)).

- **Anleitung (Deutsch):** [ANLEITUNG.md](ANLEITUNG.md)
- **Neu gegenüber LOAF BREAKER:** `app/dsp/vox.c` (die VOICE-Engine), `app/ui/screen.c` und `app/ui/main.c` (VOICE-Seite,
  Boot-Animation), `app/dsp/brk_fx.*` und `app/ui/fx.c` (HOT DRIVE, LOUD DIST), `app/ui/common.c` (WASP-Skin),
  `app/boot_anim.h` und `app/splash_data.h` (aus `tools/make_wasp_boot.py`)
- **Bauen:** `scripts/bootstrap.sh`, dann `./build.sh` (siehe die README im Hauptordner)

`CLAUDE.md` und `docs/` sind die Notizen und Dokumente von LOAF BREAKER und bleiben zum Nachschlagen erhalten.
