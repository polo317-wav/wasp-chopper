#!/usr/bin/env python3
"""Setzt das Aussehen und die Skripte aus src/ in index.html ein, zwischen die Marken `/* >>> src/NAME */` und `/* <<< */`.
Nach jeder Änderung an fenster.css, seite.css, fenster.js, seite.js, i18n.js, live.css, live.js, gaeste.css oder gaeste.js:  python3 src/einsetzen.py
Das HTML der Fenster steht nur in index.html."""
import pathlib, re
hier = pathlib.Path(__file__).resolve().parent
seite = hier.parent / "index.html"
def setze(m): return f"/* >>> src/{m[1]} */\n{(hier / m[1]).read_text(encoding='utf-8').rstrip()}\n/* <<< */"
text, n = re.subn(r"/\* >>> src/([\w.]+) \*/\n.*?/\* <<< \*/", setze, seite.read_text(encoding="utf-8"), flags=re.S)
assert n == 9, f"{n} Marken statt 9"
seite.write_text(text, encoding="utf-8")
