# emulator/: die Webseite

Die Webseite von WASP CHOPPER: <https://polo317-wav.github.io/wasp-chopper/emulator/>

- **Emulator:** die Firmware im Browser (`fw/wasp.wasm`), die Seite auf Deutsch und Englisch
- **Voice Chop:** eigene Vocals in 16 Slices schneiden, das Tempo erkennen und sie in den Emulator oder aufs FM-1 schicken
- **Tasten zum Ausprobieren:** die schwarzen und weißen Tasten der VOICE-Seite, mit Klängen aus der echten Firmware (`src/tasten.js`, `fw/tasten.bin`)
- **Effekte fürs Sample:** fest eingerechnet, bevor es aufs Gerät geht (`src/vox_fx.js`)
- **FX-Rack:** Effekte im Browser ausprobieren
- **Sichern:** alles vom FM-1 in eine Datei und wieder zurück (`src/sichern.js`)
- **Fehler melden:** ein GitHub-Issue mit ausgefüllten Angaben
- **Flasher:** die Firmware per USB aufs FM-1 spielen (Chrome oder Edge); „WASP-Firmware laden (neueste)“ holt den
  letzten Build vom Branch `wasp-firmware`, `fw/wasp-chopper.fwsc` ist die Reserve

| Ordner | Inhalt |
|---|---|
| `index.html` | die Seite. Das HTML der Fenster steht nur hier; Aussehen und Skripte setzt `python3 src/einsetzen.py` aus `src/` ein |
| `fw/` | Emulatoren (WebAssembly) und eine Kopie der Firmware |
| `lib/` | Schriften und die Pixel-Symbole (`lib/icons/`) |
| `media/` | Titelbild (`titel/`), Bildschirmfotos, Graffiti-GIF und -Video |
| `voices/` | die mitgelieferten Vocals (REGGAE, AUTOTUNE, DANCING) als FM-1-Bank |
| `src/` | Aussehen (`fenster.css` für beide WASP-Seiten, `seite.css` nur für diese), Übersetzung (`i18n.js`), Voice-Engine (`vox_core.js`, `vox_ui.js`), Flasher (`mkflasher.py`), Titelbild und Symbole (`titelbild/titelbild.py`, `titelbild/symbole.py`) |
