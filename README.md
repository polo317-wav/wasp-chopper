<p align="center"><img src="emulator/media/wasp_chopper_graffiti.gif" alt="Das WASP CHOPPER Graffiti von DJ Poloch 23" width="520"></p>

<h1 align="center">WASP CHOPPER</h1>
<p align="center"><b>Firmware für das M-VAVE FM-1 von DJ Poloch 23</b><br>
Hardcore-Kicks, gechoppte Breaks und deine eigenen Vocals im Takt.<br>
<b>Bang Corrupt Music. Make Firmware Not War.</b><br>
Basiert auf <a href="https://github.com/FLEXOR-R/loaf-breaker">LOAF BREAKER</a> von FLEXOR.</p>

<p align="center">
<a href="https://polo317-wav.github.io/wasp-soundsystem-choppah-1/emulator/"><b>Im Browser ausprobieren</b></a> ·
<a href="https://polo317-wav.github.io/wasp-soundsystem-choppah-1/emulator/#wasp-flash"><b>Aufs FM-1 spielen</b></a> ·
<a href="https://github.com/polo317-wav/wasp-soundsystem-choppah-1/releases/latest/download/wasp-chopper.fwsc"><b>Firmware herunterladen</b></a> ·
<a href="firmware/ANLEITUNG.md">Anleitung</a>
</p>

<p align="center">
<img src="emulator/media/shot_logo.png" width="200" alt="Startbild">
<img src="emulator/media/shot_perform.png" width="200" alt="PERFORM: der Break in 16 Slices">
<img src="emulator/media/shot_voice.png" width="200" alt="VOICE: eigene Vocals in 16 Slices">
<img src="emulator/media/shot_voicefx.png" width="200" alt="VOICE FX: Slicer, Delay, Filter, Crush">
<img src="emulator/media/shot_hot.png" width="200" alt="HOT DRIVE in der FX-Kette">
</p>

---

## Inhalt

- [Update News](#update-news)
- [Was ist das?](#was-ist-das)
- [Zum ersten Mal Firmware wechseln?](#zum-ersten-mal-firmware-wechseln)
- [Zwei Versionen: normal und mit Tutorial](#zwei-versionen-normal-und-mit-tutorial)
- [Erster Start: so geht's](#erster-start-so-gehts)
- [Zurück zur Original-Firmware](#zurück-zur-original-firmware)
- [Hilfe bei Problemen](#hilfe-bei-problemen)
- [Die Bedienung in Kürze](#die-bedienung-in-kürze)
- [Was ist anders als bei LOAF BREAKER?](#was-ist-anders-als-bei-loaf-breaker)
- [Aufbau des Repos](#aufbau-des-repos)
- [Selbst bauen](#selbst-bauen)
- [Lizenz und Dank](#lizenz-und-dank)

## Update News

Was mit jedem Update dazukommt, das neueste oben. Die Firmware ist noch in der Alpha, deshalb tragen die Versionen
0.0.x. Der Knopf „WASP-Firmware laden (neueste)“ im Flasher holt immer die aktuelle
Version.

**0.0.16** (23. Dezember 2026)
- **Komplett eigenständig:** Namen, Dateien und Bilder sind jetzt überall die von WASP CHOPPER. Dass er auf LOAF BREAKER basiert, steht weiter auf dem Startbildschirm.
- **Es regnet Wespen:** Der Bildschirm-Effekt WASPS (SYSTEM › SCREEN FX) lässt Wespenköpfe über das Display fallen. Eine Wespe dreht sich auch auf der Platte von VINYL BREAK.
- **Neuer Update-Bildschirm:** Beim Aufspielen zeigt das FM-1 jetzt das WASP CHOPPER Graffiti.
- **Neue Namen:** Das Tasten-Layout heißt WASP LAYOUT, das ursprüngliche CLASSIC, und die Skins AMBER, CORAL und HONEY haben ihren Namen bekommen.

**Webseite** (23. Dezember 2026)
- Komplett neu gestaltet: Ein FM-1 in 3D zeigt beim Scrollen die vier ersten Schritte, direkt darunter kommt der Emulator.
- FX-Rack neu gebaut: Drehregler statt Schieber, und jedes Modul zeigt auf einem kleinen Bildschirm, was seine Einstellungen machen.
- Schalter oben rechts: die ganze Seite auf Deutsch oder Englisch.

**0.0.15** (23. Dezember 2026)
- Neuer Tab **VOICE FX** gleich neben VOICE: K1 SLICER, K2 DELAY, K3 FILTER, K4 CRUSH für die Stimme.
- Die Wellenform auf VOICE färbt sich nach der Lautstärke, wie bei einem XDJ.
- Jede Stimme ist höchstens 2 Takte lang. AUTOTUNE klingt dadurch besser (22 kHz statt 11 kHz).
- **Neuer Name:** Aus WASP SOUNDSYSTEM CHOPPAH wird WASP CHOPPER, die Firmware-Datei heißt `wasp-chopper.fwsc`.
- **Neues Bootlogo:** das WASP CHOPPER Graffiti, selbst gezeichnet von DJ Poloch 23.
- **Zwei Versionen:** Die normale Version kommt ohne Tutorial aus und bekommt jedes Update. Die Version mit Tutorial
  gibt es im Flasher über „Version mit Tutorial laden“; sie bekommt Design-Updates immer, neue Funktionen ab und zu.

**0.0.7** (22. Dezember 2026)
- REV streckt die Stimme rückwärts genauso aufs Tempo des Tracks wie vorwärts.

**0.0.6** (22. Dezember 2026)
- Auf der VOICE-Seite wirken die schwarzen Tasten auf die Stimme statt auf den Break.

**Webseite** (22. Dezember 2026)
- Neue Gestaltung, überarbeitete Graffiti-Animation, der Flasher auf Deutsch.

## Was ist das?

Das FM-1 von M-VAVE kann statt seiner eigenen Firmware auch Firmware aus der Community laden. **WASP CHOPPER** macht daraus eine Maschine für Hardcore, Gabber und Breakcore:

- **Breaks choppen:** Amen- und Funk-Breaks in 16 Slices, live auf den weißen Tasten gespielt.
- **Hardcore-Kicks:** zwanzig Kick-Speicher mit Distortion, Scream und KICK LAB.
- **Eigene Vocals im Takt (neu):** Auf der Seite **VOICE** werden deine Samples in 16 Slices geschnitten und live auf
  das Tempo des Tracks gestreckt, die Tonhöhe bleibt dabei gleich. Dabei sind REGGAE (188 BPM), AUTOTUNE und
  DANCING (160 BPM).
- **HOT DRIVE und LOUD DIST (neu)** in der Effektkette.
- **Der WASP-Look (neu):** Gelb auf Schwarz, mit dem WASP CHOPPER Graffiti beim Einschalten.

Keine Lust zu installieren? Auf der [Webseite](https://polo317-wav.github.io/wasp-soundsystem-choppah-1/emulator/)
läuft genau diese Firmware im Browser, ganz ohne FM-1.

## Zum ersten Mal Firmware wechseln?

Keine Angst: Man kann das FM-1 dabei nicht kaputt machen. Der Flasher kann jederzeit die Original-Firmware von M-VAVE
zurückspielen ([siehe unten](#zurück-zur-original-firmware)).

### Das brauchst du

- Einen **Computer** (Windows, Mac, Linux oder Chromebook). Handy und Tablet gehen nicht.
- **Google Chrome** oder **Microsoft Edge**. Safari und Firefox können das FM-1 nicht ansprechen.
- Ein **USB-Kabel, das Daten überträgt**, kein reines Ladekabel. Am besten das, das beim FM-1 dabei war.
- Dein **FM-1**, eingeschaltet.

### Schritt für Schritt

1. **Webseite öffnen:** [polo317-wav.github.io/wasp-soundsystem-choppah-1/emulator](https://polo317-wav.github.io/wasp-soundsystem-choppah-1/emulator/#wasp-flash)
   in Chrome oder Edge. Ganz unten ist der **FLASHER**.
2. **FM-1 anschließen:** Das FM-1 per USB direkt an den Computer anschließen, ohne Hub, und einschalten.
3. **Firmware laden:** Auf den gelben Knopf **„WASP-Firmware laden (neueste)“** drücken. Er holt automatisch die
   aktuelle Version.
4. **Install drücken:** Der Browser fragt einmal nach dem Zugriff auf **MIDI-Geräte**. Das musst du **erlauben**.
5. **Warten:** Auf dem FM-1 erscheinen **UPDATING** und ein Balken. Das dauert etwa eine Minute.
   **Währenddessen das Kabel nicht ziehen** und den Computer nicht in den Ruhezustand schicken.
6. **Fertig:** Das FM-1 startet neu und zeigt das WASP CHOPPER Graffiti. Weiter geht's mit dem
   [ersten Start](#erster-start-so-gehts).

> **Lieber mit Datei?** Lade [wasp-chopper.fwsc](https://github.com/polo317-wav/wasp-soundsystem-choppah-1/releases/latest/download/wasp-chopper.fwsc)
> herunter und wähle sie im Flasher unter „Oder eine Firmware-Datei wählen“ aus. Der Rest bleibt gleich.

> **Tipp:** Was du in der vorherigen Firmware gespeichert hast, kann beim Wechsel verloren gehen.

## Zwei Versionen: normal und mit Tutorial

| | Normale Version | Version mit Tutorial |
|---|---|---|
| Tutorial (21 geführte Schritte, die Tasten blinken) | – | ja |
| Neue Funktionen | mit jedem Update | ab und zu |
| Design-Updates | ja | ja |
| Im Flasher | „WASP-Firmware laden (neueste)“ | „Version mit Tutorial laden“ |
| Als Datei | [wasp-chopper.fwsc](https://github.com/polo317-wav/wasp-soundsystem-choppah-1/releases/latest/download/wasp-chopper.fwsc) | [wasp-chopper-tutorial.fwsc](https://github.com/polo317-wav/wasp-soundsystem-choppah-1/releases/download/wasp-tutorial/wasp-chopper-tutorial.fwsc) |

In der normalen Version ist das Tutorial entfernt, damit Platz für neue Funktionen bleibt. Du kannst jederzeit
zwischen beiden wechseln: einfach die andere im Flasher aufspielen.

## Erster Start: so geht's

1. Nach der Animation fragt das FM-1 nach dem **Modus**. Mit einem Knopf auswählen, mit **PLAY** bestätigen:
   - **BEGINNER:** nur das Wichtigste, sofort losspielen. **Für den Anfang empfohlen.**
   - **EXPERT:** alles, jede Einstellung.
2. **PLAY** drücken: Der Break läuft.
3. Die **weißen Tasten** spielen die 16 Slices des Breaks.
4. **ALGORITHM** drehen: ein anderer Break.
5. **HOME** mehrmals drücken, bis **VOICE** leuchtet: Dort sind deine Vocals. Die weißen Tasten spielen ihre Slices.

Den Modus kannst du später jederzeit ändern: **GLO → SETUP → K3 MODE**.

## Zurück zur Original-Firmware

Im selben Flasher, im unteren Teil: **„Back to the stock firmware“**. Alternativ geht es mit M-VAVEs eigenem
Programm **M-UPGRADE** ([m-vave.com/download](https://www.m-vave.com/download)).

## Hilfe bei Problemen

<details>
<summary><b>Der Flasher findet mein FM-1 nicht</b></summary>

- Nimm **Chrome oder Edge**, nicht Safari oder Firefox.
- Hast du den **MIDI-Zugriff erlaubt**? Wenn nicht: Links in der Adresszeile auf das Schloss klicken, MIDI erlauben,
  die Seite neu laden.
- Probier ein **anderes USB-Kabel**. Viele Kabel laden nur und übertragen keine Daten.
- Schließ das FM-1 **direkt** an, nicht über einen USB-Hub oder eine Docking-Station.
- Schließ andere Programme, die MIDI benutzen (DAW, M-UPGRADE), und lade die Seite neu.
</details>

<details>
<summary><b>Das Update wurde abgebrochen (Kabel gezogen, Computer eingeschlafen)</b></summary>

Kein Grund zur Panik. Startet das FM-1 zweimal nicht, kommt es in einen **Sicherheitsmodus**, den der Flasher
wieder findet. Einfach erneut anschließen und noch einmal installieren, oder die Original-Firmware zurückspielen.
</details>

<details>
<summary><b>Das FM-1 bleibt dunkel oder startet nicht</b></summary>

FM-1 ausschalten, ein paar Sekunden warten, wieder einschalten. Hilft das nicht: anschließen und im Flasher die
Original-Firmware zurückspielen. Auf dem Mac gibt es außerdem eine Anleitung, um ein FM-1 zu retten, das nicht mehr
startet (im Flasher verlinkt).
</details>

<details>
<summary><b>Kein Ton</b></summary>

Den **MASTER**-Knopf aufdrehen und **PLAY** drücken. Kopfhörer stecken? Dann kommt der Ton nur dort heraus.
</details>

<details>
<summary><b>Ich habe noch eine Frage oder einen Fehler gefunden</b></summary>

Schreib ein [Issue](https://github.com/polo317-wav/wasp-soundsystem-choppah-1/issues): was du gemacht hast, was
passiert ist und welche Version auf dem Startbild steht.
</details>

## Die Bedienung in Kürze

| Bedienelement | Was es macht |
|---|---|
| **PLAY** | Start und Stopp |
| **Weiße Tasten** | Die 16 Slices des Breaks (auf VOICE: die Slices deiner Vocals) |
| **Schwarze Tasten** | Live-Effekte wie Rolls, Kill, Filter (ab Werk belegt; auf VOICE auf der Stimme) |
| **ALGORITHM** | Den Break wechseln (auf VOICE: die Stimme) |
| **SELECT** | Das Tempo |
| **KNOB 1–4** | Die vier Werte der Seite, die unten auf dem Display stehen |
| **HOME** | Die Live-Seiten: PERFORM, VOICE, KICKS … |
| **EDIT** | Kick und Drums bearbeiten |
| **FX** | Die Effektkette (hier sind HOT DRIVE und LOUD DIST) |
| **SEQ** | Der Sequencer |
| **SAVE** | Alles speichern |
| **GLO** | Einstellungen: Modus, Aussehen, MIDI, Reset |

**Auf der VOICE-Seite:** K1 GATE (Slices kürzen), K2 PITCH (−12 bis +12 Halbtöne), K3 MODE (CHOP, KEYS, FREE),
K4 LEVEL. Mit PLAY läuft die Stimme im Takt mit. Eine gehaltene Taste wiederholt ihren Slice. Die schwarzen Tasten
spielen hier ihre Effekte auf der Stimme statt auf dem Break: Rolls (R8, R16, R32), REV, FRZ, HLF, VNL (Bandstopp),
GAT, RND, FLT und DUB. Der Break läuft dabei unverändert weiter.

Alles Weitere steht in der ausführlichen [Anleitung](firmware/ANLEITUNG.md). Alle übrigen
Seiten, Regler und Tastenkürzel erklärt das [Handbuch](firmware/MANUAL.md) (auf Englisch).

### Eigene Vocals aufs FM-1

Auf der [Webseite](https://polo317-wav.github.io/wasp-soundsystem-choppah-1/emulator/) unter **VOICE CHOP**:
Sample hineinziehen. Die Seite erkennt das Tempo und schneidet an den Silben. Dann **„Aufs FM-1 (USB)“** drücken.

## Was ist anders als bei LOAF BREAKER?

| | LOAF BREAKER | WASP CHOPPER |
|---|---|---|
| Eigene Vocals im Takt (VOICE) | – | 16 Slices, Time-Stretch, Tonhöhe bleibt |
| Effekte auf der Stimme | – | Die schwarzen Tasten wirken auf VOICE auf die Stimme |
| Mitgelieferte Vocals | – | REGGAE, AUTOTUNE, DANCING |
| HOT DRIVE / LOUD DIST | – | |
| Look | Rot | Gelb auf Schwarz (WASP) |
| Startbild | LOAF LORD | WASP CHOPPER Graffiti |
| Tutorial | | 21 Schritte mit VOICE, in der Version mit Tutorial |
| Kicks, Breaks, Drums, Sequencer, Songs | | alles übernommen |
| Fernsteuerung „Studio“ | | – (aus Platzgründen auf dem Gerät entfernt) |

## Aufbau des Repos

```
wasp-soundsystem-choppah-1/
├── README.md          diese Seite
├── fmhub.json         die Karte für The Firmware Hub
├── firmware.json      die Beschreibung der Firmware (für Hubs und Apps)
├── emulator/          die Webseite: Emulator, Voice Chop, FX-Rack, Flasher
│   ├── index.html
│   ├── fw/            der Emulator (WebAssembly) und eine Kopie der Firmware
│   ├── media/         Bilder und das Graffiti
│   ├── voices/        die mitgelieferten Vocals
│   └── src/           die Werkzeuge, mit denen die Seite gebaut wird
├── firmware/          alles zum Bauen der Firmware
│   ├── app/           der Code (VOICE: app/dsp/vox.c)
│   ├── base/          fm1-base und felucca-bsp (die Plattform)
│   ├── breaks/        die Breaks
│   ├── tools/, tests/, scripts/
│   ├── ANLEITUNG.md   die ausführliche Anleitung
│   ├── MANUAL.md      das Handbuch (Englisch)
│   └── NOTICE.md      die Herkunft des Codes
└── .github/workflows/
    └── firmware.yml   baut bei jeder Änderung in firmware/ automatisch die Firmware
```

Bei jeder Änderung im Ordner `firmware/` baut GitHub die Firmware neu und stellt sie als Release
**WASP CHOPPER** bereit:

| Datei | Wofür |
|---|---|
| `wasp-chopper.fwsc` | Die Firmware fürs FM-1 |
| `wasp-chopper.wasm` | Der Emulator im Browser |
| `wasp-chopper.rfm1` | Dieselbe Firmware für Host-Apps und Hubs (z. B. RemoteFM1) |

## Selbst bauen

Linux oder macOS (mit Docker/OrbStack), im Ordner `firmware/`:

```sh
scripts/bootstrap.sh     # einmal: fm1-base, JieLi-Toolchain, Python-Pakete
./build.sh               # die Firmware: app/build/wasp-chopper.fwsc
./build.sh --web         # der Emulator: app/build/emu/
./build.sh --host        # der Simulator für den Computer
./build.sh test          # die Engine-Tests
```

Die Webseite baut `emulator/src/build_page.py`.

## Lizenz und Dank

MPL-2.0, siehe [LICENSE](LICENSE). WASP CHOPPER ist von **DJ Poloch 23** und baut auf der Arbeit anderer auf:

- [LOAF BREAKER](https://github.com/FLEXOR-R/loaf-breaker) von FLEXOR
- [CHOPPAH](https://github.com/profikid/fm1-break-choppah) von Laurens Profittlich (profikid)
- [fm1-base](https://github.com/charlesvestal/fm1-base) von Charles Vestal, mit dem Web-Installer und dem Emulator
- [felucca-bsp](https://github.com/hugelton/felucca-bsp) und Felucca von Leo Kuroshita (Hügelton Instruments)

Die Breaks: Cyberworm's Amens sind lizenzfrei, die Rechte an den Funk-Klassikern liegen bei ihren Urhebern (siehe
[firmware/breaks](firmware/breaks)). Die Installation geschieht auf eigene Gefahr; die Original-Firmware lässt sich
jederzeit zurückspielen. Nicht verbunden mit M-VAVE.

Die Webseite nutzt [three.js](https://threejs.org) (MIT), [GSAP](https://gsap.com) (Standard-Lizenz von GreenSock),
[Lenis](https://github.com/darkroomengineering/lenis) (MIT) und die Schriften Dela Gothic One und Hanken Grotesk (SIL OFL 1.1).
Das orange Laufband ist eine Anpassung von ScrollVelocity aus [React Bits](https://reactbits.dev) (MIT + Commons Clause).
Die Gestaltung folgt [Unslop](https://github.com/heydamir/unslop) von Damir Sokolovsky (CC BY 4.0).
