#!/usr/bin/env python3
"""The page's flasher: fm1-base's web installer (web/installer.html, MPL-2.0, Felucca's by way of X0X and FoMni-1) as a
file-picking flasher: any fm1-base firmware's .fwsc (WASP CHOPPER's once built, or another) or M-VAVE's
stock FM-1.fwsc, written over USB (Web MIDI, Chrome / Edge). In the WASP look. -> flasher.html"""
import json
import re
from pathlib import Path

BASE = Path("/home/wasp/wasp-soundsystem-choppah-1/firmware/base")
NAME = "WASP CHOPPER"


def strip_module(src):
    src = re.sub(r"^export\s+", "", src, flags=re.M)
    return re.sub(r"^import .*?;\n", "", src, flags=re.M)


def once(s, a, b):
    assert s.count(a) == 1, a[:80]
    return s.replace(a, b)


html = (BASE / "web" / "installer.html").read_text(encoding="utf-8")
lib = "\n".join(strip_module((BASE / "web" / f).read_text(encoding="utf-8")) for f in ("fm1ports.js", "fm1pkg.js", "fm1ota.js"))
meta = json.dumps({"version": "", "product": "", "pkg": None, "backup": False, "res": None, "boot": None})
repo = "https://github.com/polo317-wav/wasp-chopper"
for key, val in (("RES", NAME + "'s data"), ("RES_JA", NAME + " のデータ"), ("NAME", NAME), ("REPO", repo),
                 ("REPO_SHORT", re.sub(r"^https?://", "", repo)), ("LICENSE", "MPL-2.0"),
                 ("CREDITS", " By DJ Poloch 23, based on LOAF BREAKER by FLEXOR, built on CHOPPAH.")):
    html = html.replace("{{" + key + "}}", val)
html = html.replace("/*LIB*/", lib).replace("/*META*/", meta).replace("/*APP*/", "null")
# the package from a file, not from the site
html = once(html, '''  try {
    const r = await fetch(meta.pkg);
    if (!r.ok) throw new Error(`${meta.pkg}: HTTP ${r.status}`);
    const pkg = new Uint8Array(await r.arrayBuffer());
    if (productOf(pkg) !== meta.product) { sayK("badpkg"); return; }
    image = logicalImage(pkg);
    try { checkUfw(image); } catch (_) { image = null; sayK("badpkg"); return; }
    say(`''' + NAME + ''' ${meta.version}`);
    $("go").disabled = false;
  } catch (e) { sayK("loadfail", e.message); }''', '''  sayK("choose");''')
html = once(html, '''$("go").addEventListener("click", () => run(image, meta.product, false));''',
            '''/* WASP: the firmware chosen as a file: an fm1-base firmware's package (not M-VAVE's own: below) */
let pkgProduct = "";
function takeRaw(raw, label) {
  image = null;
  pkgProduct = "";
  $("go").disabled = true;
  const product = productOf(raw);
  if (!/^FM-1_/.test(product) || IS_STOCK(product)) { sayK("badpkg"); return false; }
  const img = logicalImage(raw);
  try { checkUfw(img); } catch (_) { sayK("badpkg"); return false; }
  image = img;
  pkgProduct = product;
  $("go").disabled = writing;
  say(`${label}: ${product}, ${(raw.length / 1024).toFixed(0)} KB. ${lang === "en" ? "Ready: now press Install." : "Bereit: jetzt Install drücken."}`);
  return true;
}
$("pkgfile").addEventListener("change", async (e) => {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  try { takeRaw(new Uint8Array(await f.arrayBuffer()), f.name); } catch (err) { sayK("error", err && err.message); }
});
/* WASP: the newest firmware, built by GitHub at every push (the branch wasp-firmware; raw.githubusercontent.com
 * answers any page), else the copy next to this page */
const RAW = "https://raw.githubusercontent.com/polo317-wav/wasp-chopper/";
const WASP_FW = {wasp: [RAW + "wasp-firmware/wasp-chopper.fwsc", "fw/wasp-chopper.fwsc"]};
const WASP_NAME = {wasp: "WASP CHOPPER"};
for (const id of ["wasp"]) $(id).addEventListener("click", async () => {
  $(id).disabled = true;
  sayK("waspload");
  for (const u of WASP_FW[id]) {
    try {
      const r = await fetch(u + "?t=" + Date.now(), {cache: "no-store"});
      if (!r.ok) continue;
      let ver = "";
      try { const j = await (await fetch(u.replace(/[^/]*$/, "firmware.json") + "?t=" + Date.now())).json(); ver = j.version ? " " + j.version : ""; } catch (_) {}
      if (takeRaw(new Uint8Array(await r.arrayBuffer()), WASP_NAME[id] + ver)) { $(id).disabled = false; return; }
    } catch (_) {}
  }
  sayK("waspfail");
  $(id).disabled = false;
});
$("go").addEventListener("click", () => image && run(image, pkgProduct, false));''')
html = once(html, '''  <p><button type="button" id="go" disabled data-t="install">Install</button></p>''',
            '''  <p><button type="button" id="wasp" class="wasp" data-t="wasp">WASP-Firmware laden (neueste)</button></p>
  <p class="pick"><label for="pkgfile" data-t="picklabel">Oder eine Firmware-Datei (.fwsc) wählen:</label><br><input type="file" id="pkgfile" accept=".fwsc"></p>
  <p><button type="button" id="go" disabled data-t="install">Install</button></p>''')
html = once(html, '''  <h1>Install ''' + NAME + '''</h1>''', '''  <h1>FLASHER</h1>''')
html = once(html, '''  <p><a href="../" data-t="manual">Back to ''' + NAME + '''</a></p>\n''', "")
# the WASP look
html = once(html, "</style>", """  /* der Look der Seite: graues Fenster, Pixelschrift, Knöpfe mit Kante (src/fenster.css) */
  @font-face { font-family: "Wasp Pixel"; src: url(lib/wasp-pixel.woff2) format("woff2"); }
  @font-face { font-family: "VT323"; src: url(lib/vt323-latin-400-normal.woff2) format("woff2"); }
  :root, :root:not([data-theme="light"]), :root[data-theme="dark"] { --bg: #c0c0c0; --fg: #000; --dim: #1c1c1c; --accent: #fbd200; --on-accent: #000; --bad: #a01800; --focus: #0000c8; color-scheme: light; }
  body { background: #c0c0c0; color: #000; font: 400 22px/1.2 "VT323", "Courier New", monospace; } main { max-width: none; padding: 14px 14px 0; } footer { max-width: none; padding: 10px 14px 16px; }
  :is(p, ol, ul, .small, label, input, pre, footer .small) { font-size: 22px; color: #000; max-width: 74ch; } .small { font-size: 19px; } p { margin: 0 0 12px; } a { color: #0000c8; }
  h1 { display: none; } h2, dialog h2 { font: 400 20px/1.15 "Wasp Pixel", "VT323", monospace; margin: 24px 0 10px; padding: 18px 0 0; border-top: 2px groove #fff; } dialog h2 { border: 0; padding: 0; margin: 0 0 12px; }
  button, button.wasp, button.wasp2, button.plain, input[type="file"]::file-selector-button { font: 400 18px/1.15 "Wasp Pixel", "VT323", monospace; min-height: 44px; margin: 0 8px 8px 0; padding: 6px 16px; background: #c0c0c0; color: #000; border: 2px solid; border-color: #fff #404040 #404040 #fff; border-radius: 0; box-shadow: inset -1px -1px 0 #808080, inset 1px 1px 0 #dfdfdf; cursor: pointer; }
  button.wasp, #go:not(:disabled), #stockgo:not(:disabled) { background: #fbd200; } button:active { border-color: #808080 #fff #fff #808080; box-shadow: inset 1px 1px 0 #202020; } button:disabled { color: #5e5e5e; text-shadow: 1px 1px 0 #fff; opacity: 1; cursor: default; }
  .backup { background: #fff; border: 2px solid; border-color: #808080 #fff #fff #808080; border-radius: 0; box-shadow: inset 1px 1px 0 #202020; padding: 12px; max-width: none; } .backup strong { color: #000; }
  progress { appearance: none; -webkit-appearance: none; display: block; width: 100%; height: 26px; margin: 14px 0; box-sizing: border-box; padding: 3px; background: #fff; border: 2px solid; border-color: #808080 #fff #fff #808080; box-shadow: inset 1px 1px 0 #202020; } progress::-webkit-progress-bar { background: none; } progress::-webkit-progress-value { background: repeating-linear-gradient(90deg, #fbd200 0 14px, #fff 14px 16px); } progress::-moz-progress-bar { background: repeating-linear-gradient(90deg, #fbd200 0 14px, #fff 14px 16px); }
  #log, textarea { background: #fff; color: #000; border: 2px solid; border-color: #808080 #fff #fff #808080; border-radius: 0; font: 400 18px/1.2 "VT323", monospace; } dialog { background: #c0c0c0; border: 2px solid; border-color: #fff #404040 #404040 #fff; border-radius: 0; box-shadow: none; }
  .lang { display: none; } input[type="checkbox"] { width: 22px; height: 22px; accent-color: #000; }
</style>
""")
Path("/home/wasp/vox/flasher.html").write_text(html, encoding="utf-8")
print(len(html))

# ---- German first (the page is German); English and Japanese stay a click away; missing keys fall back to English
N = "WASP CHOPPER"
DE = {
 "wasp": "WASP-Firmware laden (neueste)", "picklabel": "Oder eine Firmware-Datei (.fwsc) wählen:", "choose": "Firmware-Datei (.fwsc) wählen, dann Install.",
 "waspload": "Lade die neueste WASP-Firmware ...",
 "waspfail": "Konnte die Firmware nicht laden. Lade sie bei GitHub herunter (Releases) und wähle die Datei unten.",
 "intro": "FM-1 per USB anschließen, dann Install drücken. Geht in Chrome oder Edge; der Browser fragt einmal nach MIDI: erlauben.",
 "newtab": " (öffnet in einem neuen Tab)", "progress": "Fortschritt", "pct": ", {n} Prozent",
 "warn": "Während des Schreibens das USB-Kabel nicht ziehen.", "install": "Install", "other": "English",
 "manual": "Zurück zu " + N,
 "direct": "Das USB-Kabel direkt an den Computer stecken, ohne Hub. Ein Programmieradapter ist nicht nötig.",
 "brick": "Startet das FM-1 nicht mehr, kann ein Mac die Original-Firmware zurückspielen:",
 "bricklink": "ein FM-1 retten, das nicht mehr startet",
 "back": "Zurück zur Original-Firmware geht unten mit „Zurück zur Original-Firmware“ oder mit M-VAVEs eigenem Updater M-UPGRADE (Downloads → PC Software → M-UPGRADE).",
 "stockh": "Zurück zur Original-Firmware",
 "stockwhy": "Das schreibt M-VAVEs eigene FM-1-Firmware zurück, über dasselbe USB-Kabel. Was " + N + " gespeichert hat, kann verloren gehen.",
 "stock1": "M-VAVEs FM-1-Firmware herunterladen:", "stock2": "Die heruntergeladene Datei wählen:",
 "stock3": "Das FM-1 per USB anschließen und unten drücken.", "stockinstall": "Original-Firmware installieren",
 "stockok": "Das ist M-VAVEs FM-1-Firmware, die Prüfsumme stimmt. Zum Installieren drücken.",
 "stockbad": "Das ist nicht M-VAVEs FM-1-Firmware. Die Datei über den Link oben nehmen.",
 "stockdone": "Fertig. Das FM-1 ist mit seiner Original-Firmware neu gestartet.",
 "nomidi": "Dieser Browser kann das nicht. Die Seite in Chrome oder Edge am Computer öffnen.", "loadfail": "Konnte nicht laden: ",
 "start": "Start", "verify": "Prüfen", "loader": "Wechsel in den Update-Modus", "write": "Schreiben",
 "reboot": "Neustart", "done": "Fertig", "stopped": "Abgebrochen. USB-Kabel neu einstecken und noch einmal Install drücken.",
 "error": "Fehler: ",
 "denied": "MIDI-Zugriff (SysEx) wurde nicht erlaubt. In den Website-Einstellungen (Adressleiste) MIDI erlauben und noch einmal Install drücken.",
 "notfound": "Kein FM-1 gefunden. USB-Kabel prüfen (ein Datenkabel), andere Apps und Tabs mit MIDI schließen und noch einmal Install drücken.",
 "model": "Das angeschlossene Gerät ist kein FM-1.",
 "lost": "Die USB-Verbindung ist abgebrochen. Neu einstecken und noch einmal Install drücken.",
 "noloader": "Das FM-1 im Update-Modus wurde nicht gefunden. USB-Kabel neu einstecken und noch einmal Install drücken (es bleibt im Update-Modus, bis es fertig ist).",
 "noreturn": "Das FM-1 hat sich nicht zurückgemeldet. Aus- und wieder einschalten.",
 "mismatch": "Geschrieben, aber das FM-1 meldet eine andere Version: ",
 "badpkg": "Die Datei ist beschädigt. Die Seite neu laden.",
 "leave": "Schreibt. Die Seite nicht schließen.", "license": "MPL-2.0, ohne Gewähr. Quellcode:",
 "reporth": "Ein Problem melden",
 "reportwhy": "Ist das FM-1 abgestürzt, nicht ausschalten: per USB anschließen und unten drücken. Der Absturzbericht übersteht einen Neustart, aber kein Ausschalten. Kopieren und mit einer kurzen Beschreibung schicken.",
 "reportread": "Absturzbericht lesen", "reportcopy": "Kopieren", "reportlabel": "Absturzbericht",
 "reportwait": "Liest…", "reportnone": "Keine Antwort. Läuft auf dem FM-1 " + N + "?",
 "reportok": "Gelesen. Kopieren und schicken.", "reportcopied": "Kopiert.",
 "mboot": "Auch m-bootloader installieren: PLAY beim Einschalten halten öffnet ein Rettungsmenü, REC den Update-Modus, auch wenn eine Firmware nicht startet.",
 "mbootwhy": "Ein offener Bootloader von Julius Vitkauskas (MIT). Er ersetzt M-VAVEs Bootloader und bleibt bei Firmware-Updates; „Zurück zur Original-Firmware“ stellt M-VAVEs wieder her. WIPE USER DATA in seinem Menü löscht alles, was Firmwares gespeichert haben.",
 "confirmh": "Vor dem Installieren",
 "confirm1": "Beim Schreiben zeigt das FM-1 UPDATING und einen Balken oder bleibt dunkel. USB-Kabel nicht ziehen und nicht ausschalten, bis hier Fertig steht. Das kann ein paar Minuten dauern.",
 "confirmboot": "m-bootloader wird nach der Firmware geschrieben: das FM-1 startet dafür noch einmal neu.",
 "bakh": "Erst sichern.", "confirmbak": "Beim Installieren kann verloren gehen, was " + N + " gespeichert hat.",
 "bakok": "Ich habe gesichert oder nichts zu behalten.", "backuplink": N + " sichern",
 "confirmgo": "Install", "confirmcancel": "Abbrechen",
 "bootstart": "m-bootloader wird installiert", "bootwrite": "m-bootloader wird installiert: das FM-1 startet von selbst neu",
 "bootdone": "Fertig, mit m-bootloader",
 "stockdamaged": "Die Datei ist beschädigt. Noch einmal herunterladen.",
 "pickh": "Hat das FM-1 einen anderen Namen?",
 "pickwhy": "Ein Computer kann den Anschluss eines FM-1 unter einem anderen Namen zeigen. Steht dein FM-1 in dieser Liste, dort auf Versuchen drücken.",
 "tryport": "Versuchen", "pickwait": "Fragt…", "pickempty": "Keine anderen MIDI-Anschlüsse.",
 "picknone": "Auf {port} hat kein FM-1 geantwortet.",
 "pickok": "{id} auf {port} gefunden. Der Browser merkt es sich. Noch einmal drücken.",
 "res": "Daten von " + N + " werden geschrieben", "resdone": "Fertig, auch die Daten sind geschrieben.",
 "resother": "Fehlercode ",
}
import json as _j
html = Path("/home/wasp/vox/flasher.html").read_text(encoding="utf-8")
EN2 = {"wasp": "Load WASP firmware (latest)", "picklabel": "Or choose a firmware file (.fwsc):", "choose": "Choose a firmware file (.fwsc), then Install.",
 "waspload": "Loading the latest WASP firmware ...", "waspfail": "Could not load the firmware. Download it from GitHub (Releases) and choose the file below."}
html = once(html, "  en: {\n", "  de: " + _j.dumps(DE, ensure_ascii=False) + ",\n  en: {\n    " + _j.dumps(EN2, ensure_ascii=False)[1:-1] + ",\n")
html = once(html, "\napplyLang();\n", "\napplyLang();\nwindow.waspLang = (l) => { if (TEXT[l]) { lang = l; applyLang(); } };      /* (the page's switch, top right) */\n")
html = html.replace("</style>\n", "  .lang { display: none !important; }\n</style>\n", 1)
html = once(html, 'other: "English",', 'other: "Deutsch",')        # the Japanese dict's button now leads to German
# (a backup first: the page's own section, #sichern)
html = once(html, "a.hidden = !meta.backup; });", """a.hidden = false; a.removeAttribute("target"); a.href = "#"; a.addEventListener("click", (e) => { e.preventDefault(); const d = a.closest("dialog"); if (d) d.close(); try { parent.document.getElementById("sichern").scrollIntoView(); } catch (_) {} }); });""")
html = html.replace('<span class="sr" data-t="newtab"> (opens in a new tab)</span></a></p>', '</a></p>')
html = once(html, 'let lang = "en";', 'let lang = "de";')
html = once(html, 'const t = (k) => TEXT[lang][k];', 'const t = (k) => TEXT[lang][k] ?? TEXT.en[k];')
html = once(html, '$("lang").lang = lang === "ja" ? "en" : "ja";', '$("lang").lang = ({ de: "en", en: "ja", ja: "de" })[lang];')
html = once(html, 'lang = lang === "ja" ? "en" : "ja"; applyLang();', 'lang = ({ de: "en", en: "ja", ja: "de" })[lang]; applyLang();')
html = once(html, '<h1>FLASHER</h1>', '<h1>Flasher</h1>')
html = once(html, '<button type="button" class="lang" id="lang" lang="ja">日本語</button>', '<button type="button" class="lang" id="lang" lang="en">English</button>')
Path("/home/wasp/vox/flasher.html").write_text(html, encoding="utf-8")
html = html.replace("Fonts: Barlow Semi Condensed (SIL OFL 1.1). ", "")
# (the credits stand at the page's end, in both languages: here the licence alone)
html = re.sub(r'(<footer>\n  <p class="small">).*?(<span data-t="license">)', r'\1\2', html, flags=re.S)
Path("/home/wasp/vox/flasher.html").write_text(html, encoding="utf-8")
print("de", len(html))
