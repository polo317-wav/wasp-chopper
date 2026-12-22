# emulator/: die Webseite

Die Webseite von WASP SOUNDSYSTEM CHOPPAH: <https://polo317-wav.github.io/wasp-soundsystem-choppah-1/emulator/>

- **Emulator:** die Firmware im Browser (`fw/wasp.wasm`), dazu FREETEKNO zum Vergleich (`fw/freetekno.wasm`)
- **Voice Chop:** eigene Vocals in 16 Slices schneiden, das Tempo erkennen und sie in den Emulator oder aufs FM-1 schicken
- **FX-Rack:** Effekte im Browser ausprobieren
- **Flasher:** die Firmware per USB aufs FM-1 spielen (Chrome oder Edge); „WASP-Firmware laden (neueste)“ holt den
  letzten Build vom Branch `wasp-firmware`, `fw/wasp-soundsystem-choppah.fwsc` ist die Reserve

| Ordner | Inhalt |
|---|---|
| `index.html` | die Seite (von `src/build_page.py` erzeugt) |
| `fw/` | Emulatoren (WebAssembly) und eine Kopie der Firmware |
| `media/` | Bildschirmfotos, Graffiti-GIF und -Video |
| `voices/` | die mitgelieferten Vocals (REGGAE, AUTOTUNE, DANCING) als FM-1-Bank |
| `src/` | die Werkzeuge: Seite, Voice-Engine (`vox_core.js`, `vox_ui.js`), Flasher (`mkflasher.py`), Design |
