# WASP SOUNDSYSTEM CHOPPAH

von DJ Poloch 23, basiert auf LOAF BREAKER (bisheriger Arbeitsname: LOAF BREAKER VOX).

LOAF BREAKER 0.9.137 von FLEXOR (MPL-2.0, https://github.com/FLEXOR-R/loaf-breaker) mit allen Funktionen, plus eine
eigene Menüseite **VOICE** für eigene Voice-Samples, gechoppt in 16 Slices wie die Amen-Breaks.

## Neue Effekte: HOT DRIVE und LOUD DIST

- **Wo:** In der FX-Kette (FX drücken, PRESETS dreht den Effekt des Slots). Sie stehen hinter CLIP, vor MAGIC EQ und
  MAGIC MBC; auch auf den Kick-FX-Slots.
- **HOT DRIVE:** Zwei warme, schiefe Sättigungsstufen hintereinander, davor ein Schub in den Mitten und Höhen,
  1,5-mal so viel Gain wie DRIVE. Im Geist des Hot Drive der Korg Electribe 2 nachempfunden, kein Nachbau.
- **LOUD DIST:** Eine harte Wand: dreimal so viel Gain, hart abgeschnitten, danach die Präsenz angehoben. Der Pegel bleibt gehalten.
- **Knöpfe:** wie bei DRIVE: GAIN, TONE, LEVEL, MIX (dazu MORE: Low Cut). Gespeichert wird die Sorte im Slot
  (`rsv[0]`), alte Saves bleiben gültig.
- **FX-Rack der Webseite:** Distortion → Type „Hot Drive (Electribe-Stil)“ und „Loud Distortion“.

## Design: WASP (Gelb auf Schwarz)

- **Firmware:** Die ganze Firmware läuft im Skin **WASP**: Gelb auf Schwarz, wie die VOICE-Seite. WASP ist der
  Standard und sitzt an der Stelle des früheren Skins RED (SYSTEM › SETUP, K1 SKIN; die anderen Skins bleiben wählbar).
  Die farbigen Wellenformen (RGB, SERATO, …) bleiben als Information; unter SYSTEM › DISPLAY gibt es GREY, das jetzt gelb ist.
- **VOICE-Seite:** Das Oszilloskop ist gelb statt grün.
- **Bootlogo:** die Graffiti-Animation aus dem GIF. Ein Sprayer (Mütze, Brille, große Nase) sprüht in 2,4 s
  WASP SOUNDSYSTEM in Straight Letters an die Wand, er verdeckt dabei, was hinter ihm ist. Danach glitcht das Bild
  0,8 s (der Glitch von LOAF BREAKER), dann steht es mit leichtem Rot-Versatz. Der Splash dauert damit 3,9 s statt 1,5 s.
  Das Startbild danach zeigt den Schriftzug, darunter die Wellenform und „BY DJ POLOCH 23 - BASED ON LOAF BREAKER“.
  Daten: `app/splash_data.h` (das fertige Bild, 3,0 KB) und `app/boot_anim.h` (wann jeder Pixel gesprüht wird 1,6 KB,
  der Sprayer 1,4 KB, seine Positionen), erzeugt mit `tools/wasp_graffiti.py` und `tools/make_wasp_boot.py`.
  Im Host-Simulator läuft die Animation nicht (die Test-Szenarien behalten ihr Timing).
- **Emulator-Seite:** WASP SOUNDSYSTEM CHOPPAH von DJ Poloch 23, basiert auf LOAF BREAKER. Oben ein animiertes
  Graffiti (der Sprayer sprüht WASP SOUNDSYSTEM), dann der Emulator, „So geht's“ in vier Bildern, „Was ist anders“
  mit Karten und Vergleichstabelle, Voice Chop, FX-Rack und der Flasher. Alles im Stil des Voice-Teils: schwarz,
  Monospace-Schrift, Gelb; die Lichter des FM-1 leuchten gelb.

## Flasher

Auf der Webseite steckt der Web-Installer von fm1-base (MPL-2.0): FM-1 per USB anschließen, **„WASP-Firmware laden
(neueste)“** drücken, dann **Install** (Chrome oder Edge, MIDI erlauben). Der Knopf holt die Firmware, die GitHub zuletzt
gebaut hat (Branch `wasp-firmware`). Man kann auch eine eigene .fwsc-Datei wählen; im unteren Teil schreibt er die
Original-Firmware von M-VAVE zurück. Gebaut wird die .fwsc bei jeder Änderung in `firmware/` automatisch
(Workflow „WASP Firmware“, Release „WASP SOUNDSYSTEM CHOPPAH“).

## Die VOICE-Seite am FM-1

- **Hinkommen:** HOME drücken, bis der Tab **VOICE** leuchtet (gleich nach PERFORM; im Anfänger-Modus und im Tutorial ebenso).
- **Bildschirm (Design C):** Oben stehen Name, Länge, Abtastrate und Spielart. Darunter zeigt ein Oszilloskop die
  Stimme mit ihren 16 Slices. Der gespielte Slice leuchtet, der Abspielkopf läuft mit, unten stehen Nummer und Länge des Slices.
- **Im Takt, auf jedes Tempo gestreckt:** Jede Stimme kennt ihre eigene BPM (die Seite bestimmt sie beim Laden). Das
  FM-1 streckt sie live auf das Tempo des Tracks, die Tonhöhe bleibt dabei gleich (Granular-Stretch, 40-ms-Körner). Eine
  Stimme mit 150 BPM in einem 170er-Track läuft also 13 % schneller, ohne höher zu klingen. Ändert sich das Tempo, folgt sie sofort.
- **Wie beim Drum Chopping auf PERFORM:**
  - **PLAY:** Die Stimme läuft im Takt mit, Slice 1 auf dem ersten Schlag. Jeder Slice kommt auf der 16tel, auf der er in
    der Stimme liegt. Die Silben werden dabei auf die nächste 16tel gezogen (quantisiert).
  - **Weiße Taste halten:** Ihr Slice kommt auf der nächsten 16tel und wiederholt sich im Abstand seiner Länge, solange du hältst.
  - **Loslassen:** Die Stimme läuft dort weiter, wo sie ohne dich gerade wäre.
  - **Gestoppt:** Eine Taste spielt ihren Slice sofort.
  - Die Tasten-LEDs zeigen den Slice der Stimme. Der Break läuft unverändert weiter.
- **ALGORITHM:** wählt zwischen den geladenen Stimmen.
- **K1 GATE:** kürzt jeden Slice auf einen Teil seiner Länge (OFF = ganz), wie GATE auf PERFORM.
- **K2 PITCH:** −12 bis +12 Halbtöne, unabhängig vom Tempo.
- **Kopfzeile:** Länge, BPM der Stimme, Zahl der Slices, Spielart.
- **K3 MODE:**
  - CHOP: läuft mit PLAY mit, die Tasten springen (wie oben)
  - KEYS: still, nur gedrückte Tasten spielen, im 16tel-Raster
  - FREE: Tasten spielen sofort, ohne Raster
- **K4 LEVEL:** Lautstärke der Stimme.
- **Effekte:** Die Stimme läuft durch dieselben Filter und Effekte wie der Break.
- **Speichern:** Die Einstellungen werden mit SAVE gespeichert.

Stimmen erscheinen nur auf der VOICE-Seite, nicht in der Break-Liste.

## Samples laden

Auf der Emulator-Seite unter dem Gerät, im Abschnitt „VOICE CHOP / 16 SLICES“:

1. Sample wählen oder auf die Fläche ziehen. Die Seite bestimmt die BPM der Stimme (ihr erster Laut ist Schlag 1) und
   schneidet sie an den Silben, jede Silbe auf ihre 16tel. Das Bild zeigt das Beat-Raster (Takte hell, Schläge mittel, 16tel dunkel).
2. **BPM prüfen:** „Mit Klick anhören“ spielt die Stimme mit einem Klick auf jedem Schlag. Liegt der Klick nicht auf den
   Silben: ÷2 oder ×2, die Zahl eintippen oder mit „Tap“ mittippen (ab 4 Taps). Bei kurzen Samples ist die Erkennung
   oft unsicher; die Seite sagt das dann.
3. Die Felder spielen die Stücke vorab so, wie das FM-1 sie spielt; unter jedem steht, wo er liegt (Takt.Schlag.16tel).
4. „In den Emulator laden“ oder „Aufs FM-1 senden (USB)“ (Chrome oder Edge; am Gerät vorher STOP drücken).

Platz: bis zu 8 eigene Samples in zwei Speicherbereichen (140 und 92 KB), geteilt mit eigenen Breaks. Ein Sample darf
bis 18 s lang sein (dann mit 11 kHz) und bis zu 16 Takte haben.

## Mitgelieferte Voices

Die Seite bringt drei Voices mit, jede mit ihrem angegebenen Tempo:

| Name | Länge | BPM | Takte | Größe |
|---|---|---|---|---|
| REGGAE | 2,75 s | 188 | 2 | 29,8 KB |
| AUTOTUNE | 13,0 s (11 kHz) | 160 | 9 | 70,4 KB |
| DANCING | 2,4 s (Stille am Ende weggeschnitten) | 160 | 2 | 25,9 KB |

Zusammen 126 von 232 KB. Sie werden beim Start des Emulators automatisch geladen (einmal pro Browser; nach „Factory
reset“ wieder). Dabei werden die früher mitgelieferten Voices (GAME OVER, EXTA SI NO, EYH EYHA, BREAK DOWN) aus dem
Speicher genommen; eigene Voices bleiben. Über „In den Emulator“ und „Aufs FM-1 (USB)“ geht das jederzeit. Ein Klick
auf einen Namen holt die Voice ins Fenster zum Anhören und Nachschneiden.

## Tutorial

Das Tutorial gibt es nur in der Version mit Tutorial (Branch `tutorial`, Schalter `WASP_TUT 1` in `app/lb_custom.h`).
Auf `main` ist es entfernt (`WASP_TUT 0`), die Modusfrage bietet dort nur BEGINNER und EXPERT. Das Tutorial hat
21 statt 18 Schritte. Nach dem Break-Teil kommt die Lektion THE VOICE mit drei Schritten:

- HOME: der Tab VOICE
- weiße Tasten: die Slices der Stimme
- KNOB 2: ihre Tonhöhe

Ist noch keine Stimme geladen, sagt die Seite, wo man eine lädt.

## Dateien

- `WASP-SOUNDSYSTEM-CHOPPAH-Emulator.html`: Emulator mit der geänderten Firmware, Voice-Manager, FX-Rack und Flasher.
- `wasp_soundsystem_graffiti.gif`: das Graffiti-GIF (ein Sprayer mit Mütze, Brille und großer Nase sprüht WASP SOUNDSYSTEM in Straight Letters; gelbe Outlines, Glitch).
- `loaf-breaker-vox.patch`: alle Änderungen gegen den Tag `loaf-v0.9.137`:
  - neue Stimm-Engine `app/dsp/vox.c` / `vox.h` (mit Granular-Stretch)
  - VOICE-Seite in `ui/main.c` und `ui/screen.c`
  - Tutorial in `ui/tutor.c`
  - Voice-Slots in `app.c`
  - angepasste Test-Szenarien
  - HOT DRIVE / LOUD DIST (`dsp/brk_fx.c`, `dsp/brk_fx.h`, `ui/fx.c`), Test `magic.txt` angepasst
  - Skin WASP (`ui/common.c`), Bootlogo (`app/splash_data.h`, `art/wasp_soundsystem.png`, `tools/make_wasp_splash.py`)
- `vox_core.js`: Silben-Schnitt, ADPCM, Bank-Format und SysEx-Upload.
- `voices/*.bank`: die vier mitgelieferten Voices als fertige Bänke.
- `loaf-breaker-vox-emu.wasm`: der Browser-Build der Firmware.

## Geprüft

- **Engine-Tests:** Die Engine-Tests von LOAF BREAKER laufen durch (374 Checks).
- **Takt:** Im Emulator gemessen, auf das Sample genau: jeder Slice auf seiner eigenen 16tel ab PLAY, eine gehaltene Taste
  auf der nächsten 16tel mit Wiederholung, nach dem Loslassen die richtige Stelle, KEYS still ohne Taste, gestoppt sofort.
- **Stretch:** Ein künstliches Vocal (330-Hz-Pulse auf einem Rhythmus bei 150 BPM) wird als 150 BPM erkannt. In einem
  170er-Track kommen seine Pulse genau auf die 170er-16tel, die Tonhöhe bleibt bei 329 Hz.
- **BPM-Erkennung:** Künstliche Rhythmen von 140 bis 225 BPM werden auf 0,1 BPM genau erkannt. Echte Vocals sind
  schwieriger; deshalb gibt es Klick, ÷2/×2, Eingabe und Tap.
- **Szenarien:** Von den 216 Test-Szenarien laufen 215. `backup` scheitert auch im unveränderten LOAF BREAKER.
  Fünf Szenarien zur HOME-Navigation und zum Tutorial sind an den neuen Tab und die neuen Schritte angepasst.
- **Simulator:** In der flachen Tab-Runde des Simulators fehlt VOICE absichtlich, damit die alten Tests ihre Tabs weiter abzählen können.
- **Nicht getestet:** Auf echter FM-1-Hardware ist nichts getestet. Die Stimme wird während des Abspielens direkt aus
  dem Flash dekodiert, so wie LOAF BREAKER es schon mit importierten Drum-Samples macht. Der Stretch braucht dafür
  etwa dreimal so viele Dekodier-Schritte wie normales Abspielen; ob das FM-1 dabei Luft hat, zeigt erst das Gerät.
- **Ältere Voices:** Voices ohne BPM (aus der vorigen Version) laufen wie vorher, ohne Stretch, gleichmäßig über ihre Takte.

## Firmware fürs FM-1 bauen (.fwsc)

```sh
git clone https://github.com/FLEXOR-R/loaf-breaker && cd loaf-breaker
git checkout loaf-v0.9.137
git apply ../loaf-breaker-vox.patch
scripts/bootstrap.sh          # einmal: fm1-base, JieLi-Toolchain, SDK-Dateien (Linux; macOS mit Docker)
./build.sh                    # -> app/build/loaf-breaker.fwsc
./build.sh flash              # installieren über USB
```

Alternativ in einem eigenen Fork auf GitHub: Patch auf einen Branch `perso/vox` legen und pushen; der Workflow
`loaf.yml` baut daraus einen Entwurf „LOAF BREAKER PERSO vox“ mit der .fwsc-Datei.
