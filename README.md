<p align="center"><img src="emulator/media/wasp_soundsystem_graffiti.gif" alt="WASP SOUNDSYSTEM Graffiti" width="480"></p>

# WASP SOUNDSYSTEM CHOPPAH

Firmware für das **M-VAVE FM-1** von **DJ Poloch 23**, basiert auf [LOAF BREAKER](https://github.com/FLEXOR-R/loaf-breaker)
von FLEXOR (aufgebaut auf CHOPPAH und fm1-base). Hardcore-Kicks, gechoppte Breaks – und eigene Vocals, im Takt.

**[Webseite mit Emulator und Flasher](https://polo317-wav.github.io/wasp-soundsystem-choppah-1/emulator/)** ·
**[Firmware herunterladen (.fwsc)](https://github.com/polo317-wav/wasp-soundsystem-choppah-1/releases/latest/download/wasp-soundsystem-choppah.fwsc)** ·
[Alle Releases](https://github.com/polo317-wav/wasp-soundsystem-choppah-1/releases)

## Aufs FM-1 spielen

1. Die [Webseite](https://polo317-wav.github.io/wasp-soundsystem-choppah-1/emulator/) in **Chrome oder Edge** am Computer öffnen.
2. Das FM-1 per USB anschließen.
3. Unten im **FLASHER** auf **„WASP-Firmware laden (neueste)“** drücken, dann **Install**. MIDI-Zugriff erlauben.
4. Während des Schreibens das Kabel nicht ziehen. Zurück zur Original-Firmware geht im selben Flasher.

## Was ist neu gegenüber LOAF BREAKER

- **VOICE-Seite:** eigene Vocals in 16 Slices, gechoppt wie die Amen-Breaks, live auf das Tempo gestreckt (Tonhöhe bleibt).
  Dabei: REGGAE (188 BPM), AUTOTUNE und DANCING (160 BPM).
- **HOT DRIVE** (im Geist der Electribe 2) und **LOUD DIST** in der FX-Kette.
- **WASP-Look:** Gelb auf Schwarz, Graffiti-Bootanimation.

Alle Details: [firmware/ANLEITUNG.md](firmware/ANLEITUNG.md).

## Aufbau des Repos

| Ordner | Inhalt |
|---|---|
| [`emulator/`](emulator/) | Die Webseite: Emulator im Browser, Voice-Manager, FX-Rack, Flasher, Bilder und Video. `src/` enthält die Werkzeuge, mit denen sie gebaut wird. |
| [`firmware/`](firmware/) | Alles zum Bauen der Firmware: Code (`app/`), fm1-base (`base/`), Breaks, Werkzeuge, Tests. |
| [`.github/workflows/`](.github/workflows/) | „WASP Firmware“: baut bei jeder Änderung in `firmware/` die .fwsc und die Emulator-.wasm und legt sie ins Release. |

Selbst bauen: in `firmware/` erst `scripts/bootstrap.sh`, dann `./build.sh` (Firmware), `./build.sh --web` (Emulator).

## Lizenz und Dank

MPL-2.0 (siehe [LICENSE](LICENSE)). Dank an FLEXOR (LOAF BREAKER), profikid (CHOPPAH), Charles Vestal (fm1-base) und
hugelton (felucca-bsp). Hinweise zu den Breaks: [firmware/README-LOAF-BREAKER.md](firmware/README-LOAF-BREAKER.md).
