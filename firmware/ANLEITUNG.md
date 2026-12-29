# WASP CHOPPER

von DJ Poloch 23. Hier steht, was es mit den Vocals und den neuen Effekten auf sich hat; alle übrigen Seiten erklärt das
[Handbuch](HANDBUCH.md). ([English](GUIDE.md)) Basiert auf LOAF BREAKER von FLEXOR (siehe [NOTICE.md](NOTICE.md)).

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
  Standard (SYSTEM › SETUP, K1 SKIN; die anderen Skins bleiben wählbar).
  Die farbigen Wellenformen (RGB, SERATO, …) bleiben als Information; unter SYSTEM › DISPLAY gibt es GREY, das jetzt gelb ist.
- **VOICE-Seite:** Das Oszilloskop ist gelb statt grün.
- **Bootlogo:** Das FM-1 startet wie ein PC von 1997, der abstürzt: Ein Fenster „LOADING“ hängt und zieht Kopien über den
  Bildschirm, dann kommt Datenmüll, daraus setzt sich das Titelbild der Webseite zusammen, mit dem Graffiti von DJ Poloch 23.
  Nach 2,4 s steht es oben auf dem Startbildschirm, darunter Wellenform und Text. Das Bild: `app/splash_data.h`, erzeugt mit
  `tools/make_boot_picture.py`; der Absturz: `splash_step` in `app/ui/screen.c`.

## Flasher

Auf der Webseite steckt der Web-Installer von fm1-base (MPL-2.0): FM-1 per USB anschließen, **„WASP-Firmware laden
(neueste)“** drücken, dann **Install** (Chrome oder Edge, MIDI erlauben). Der Knopf holt die Firmware, die GitHub zuletzt
gebaut hat (Branch `wasp-firmware`). Man kann auch eine eigene .fwsc-Datei wählen; im unteren Teil schreibt er die
Original-Firmware von M-VAVE zurück. Gebaut wird die .fwsc bei jeder Änderung in `firmware/` automatisch
(Workflow „WASP Firmware“, Release „WASP CHOPPER“).

## Die VOICE-Seite am FM-1

- **Hinkommen:** HOME drücken, bis der Tab **VOICE** leuchtet (gleich nach PERFORM; im Anfänger-Modus ebenso).
- **Bildschirm (Design C):** Oben stehen Name, Länge, Abtastrate und Spielart. Darunter zeigt ein Oszilloskop die
  Stimme mit ihren 16 Slices. Der gespielte Slice leuchtet, der Abspielkopf läuft mit, unten stehen Nummer und Länge des Slices.
- **Im Takt, auf jedes Tempo gestreckt:** Jede Stimme kennt ihre eigene BPM (die Seite bestimmt sie beim Laden). Das
  FM-1 streckt sie live auf das Tempo des Tracks, die Tonhöhe bleibt dabei gleich (Granular-Stretch, 40-ms-Körner). Eine
  Stimme mit 150 BPM in einem 170er-Track läuft also 13 % schneller, ohne höher zu klingen. Ändert sich das Tempo, folgt sie sofort.
- **Wie beim Drum Chopping auf PERFORM:**
  - **PLAY:** Die Stimme läuft im Takt mit, Slice 1 auf dem ersten Schlag. Jeder Slice kommt auf der 16tel, auf der er in
    der Stimme liegt. Die Silben werden dabei auf die nächste 16tel gezogen (quantisiert).
  - **Weiße Taste halten:** Ihr Slice kommt auf der nächsten 16tel und wiederholt sich im Abstand seiner Länge, solange du hältst.
    Ein kurzer Tipp spielt ihn einmal.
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
- **K4 LEVEL:** Lautstärke der Stimme. Alle Stimmen werden beim Laden auf eine ähnliche Lautheit gebracht.
- **Effekte:** Die Stimme läuft durch dieselben Filter und Effekte wie der Break.
- **GLITCH:** Die Taste GLT halten zerlegt auf VOICE die Stimme statt den Break. K1 bis K4 stellen GRID, AMOUNT, PATTERN und LATCH
  ein. Im WASP LAYOUT liegt sie auf SEL + der letzten schwarzen Taste, sonst legst du sie mit ARP › BLACK auf eine Taste.
- **Speichern:** Die Einstellungen werden mit SAVE gespeichert.
- **Slices am Gerät schneiden:** Im Stopp auf VOICE eine weiße Taste **gedrückt halten** und drehen: **K1 START**, **K2 END**
  (je 5 ms), **K3 FINE** (Start in 0,5-ms-Schritten), **K4 BACK** (wie zuletzt gespeichert). Der Slice klingt bei jeder Drehung
  neu. Das Ende eines Slices ist der Anfang des nächsten. Nach dem Loslassen speichert das FM-1 den Schnitt von selbst in
  der Stimme. Währenddessen das FM-1 nicht ausschalten. Beim Spielen bleiben die Regler GATE, PITCH, MODE und LEVEL.
- **Chops ins Pattern aufnehmen:** Auf VOICE **REC** drücken, dann **PLAY**, und auf den weißen Tasten spielen. Jeder Slice
  landet auf seinem 16tel, auch wie lange du die Taste hältst. Ein Pattern merkt sich 2 Takte. Neues Spielen legt sich
  über das alte; eine gehaltene Taste ersetzt, was darunter lag. Kleine weiße Striche unter der Wellenform zeigen die Aufnahme.
- **Jedes Pattern hat seine eigene Stimme:** Mit dem Pattern kommt die Stimme, mit der du aufgenommen hast, auch in SONG
  und CHAIN. ALGORITHM gibt dem Pattern eine andere.
- **Löschen:** **SEL halten + REC** auf VOICE nimmt die Stimme aus dem Pattern, **SEL halten + SAVE** holt sie zurück.
  SEL + SEQ kopiert sie mit dem Pattern. SAVE speichert alles.
- **Nicht aufgenommen** werden die schwarzen Tasten und die Regler (GATE, PITCH, MODE, LEVEL, VOICE FX). In FREE
  spielen die Tasten während der Aufnahme und in Patterns mit Stimme auf den 16teln.

Stimmen erscheinen nur auf der VOICE-Seite, nicht in der Break-Liste.

## VOICE FX: Effekte und Filter für die Stimme

Der Tab gleich nach VOICE. Die Effekte wirken nur auf die Stimme und bleiben an, bis du sie zurückdrehst.

- **K1 SLICER:** zerhackt die Stimme im Takt (1/4 bis 1/32, auch Triolen).
- **K2 DELAY:** schickt sie ins Echo.
- **K3 FILTER:** wie stark der Filter wirkt. Ganz zurückgedreht (oder in der Mitte) ist er aus.
- **K4 CRUSH:** weniger Bits, niedrigere Abtastrate.
- **ALGORITHM:** wählt den Filter. Jeder ist beim Anwählen sofort zu hören, danach stellst du ihn mit K3 nach. Die
  Stimme selbst wechselst du auf dem Tab VOICE.

| Filter | Was er macht | K3 |
|---|---|---|
| SWEEP | der klassische DJ-Filter | links Tiefpass, rechts Hochpass |
| LOW CUT | nimmt Rumpeln weg und macht Platz für den Kick | Grenze von 60 bis 500 Hz |
| BODY | der Bauch der Stimme um 250 Hz | links weniger Mulm (bis −12 dB), rechts wärmer (bis +9 dB) |
| CLEAR | die Verständlichkeit um 3,5 kHz | links weicher (bis −12 dB), rechts klarer (bis +9 dB) |
| DE-ESS | dämpft scharfe S- und T-Laute über 5,5 kHz, nur wenn sie hervorstechen | wie stark |
| PHONE | Telefonstimme, bei 60 % etwa 300 bis 3400 Hz | je weiter, desto enger |
| MEGA | Megafon: harte Mitten, verzerrt | mehr Verzerrung |
| VOWEL | formt die Stimme wie ein Mund | fährt durch A, E, I, O, U |

## Samples laden

Auf der Emulator-Seite unter dem Gerät, im Abschnitt „Voice Chop“ unter „Sample schneiden“:

1. Sample wählen oder auf die Fläche ziehen. Die Seite bestimmt die BPM der Stimme (ihr erster Laut ist Schlag 1) und
   schneidet sie an den Silben, jede Silbe auf ihre 16tel. Das Bild zeigt das Beat-Raster (Takte hell, Schläge mittel, 16tel dunkel).
2. **BPM prüfen:** „Mit Klick anhören“ spielt die Stimme mit einem Klick auf jedem Schlag. Liegt der Klick nicht auf den
   Silben: ÷2 oder ×2, die Zahl eintippen oder mit „Tap“ mittippen (ab 4 Taps). Bei kurzen Samples ist die Erkennung
   oft unsicher; die Seite sagt das dann.
3. Die Felder spielen die Stücke vorab so, wie das FM-1 sie spielt; unter jedem steht, wo er liegt (Takt.Schlag.16tel).
4. „In den Emulator laden“ oder „Aufs FM-1 senden (USB)“ (Chrome oder Edge; am Gerät vorher STOP drücken).

Platz: bis zu 8 eigene Samples in zwei Speicherbereichen (140 und 92 KB), geteilt mit eigenen Breaks. Jede Stimme ist
höchstens 2 Takte lang; was darüber hinausgeht, wird abgeschnitten.

## Mitgelieferte Voices

| Name | Länge | BPM | Takte |
|---|---|---|---|
| REGGAE | 2,55 s | 188 | 2 |
| AUTOTUNE | 3,00 s | 160 | 2 |
| DANCING | 2,39 s | 160 | 2 |

Sie werden beim ersten Start des Emulators geladen. Auf der Webseite unter **Deine Vocals** kannst du jede anhören, durch
ein eigenes Sample ersetzen oder löschen, im Emulator und auf dem FM-1. „Mitgelieferte zurückholen“ lädt sie wieder.

## Geprüft

- **Takt:** Im Emulator gemessen, auf das Sample genau: jeder Slice auf seiner eigenen 16tel ab PLAY, eine gehaltene Taste
  auf der nächsten 16tel mit Wiederholung, nach dem Loslassen die richtige Stelle.
- **Stretch:** Ein künstliches Vocal (330-Hz-Pulse bei 150 BPM) kommt in einem 170er-Track genau auf die 170er-16tel, die
  Tonhöhe bleibt bei 329 Hz.
- **BPM-Erkennung:** Künstliche Rhythmen von 140 bis 225 BPM werden auf 0,1 BPM genau erkannt. Echte Vocals sind
  schwieriger; deshalb gibt es Klick, ÷2/×2, Eingabe und Tap.
- **Bei jedem Build:** die Engine-Tests, über 200 Szenarien im Simulator und die Kontrolle, dass jeder Text in seinem Feld sitzt.
- **Nicht getestet:** Auf echter FM-1-Hardware sind diese Punkte nicht gemessen.
