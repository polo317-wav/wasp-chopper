#!/usr/bin/env python3
"""The page's flasher: fm1-base's web installer (web/installer.html, MPL-2.0, Felucca's by way of X0X and FoMni-1) as a
file-picking flasher: any fm1-base firmware's .fwsc (WASP SOUNDSYSTEM CHOPPAH's once built, or another) or M-VAVE's
stock FM-1.fwsc, written over USB (Web MIDI, Chrome / Edge). In the WASP look. -> flasher.html"""
import json
import re
from pathlib import Path

BASE = Path("/home/claude/loaf/base")
NAME = "WASP SOUNDSYSTEM CHOPPAH"


def strip_module(src):
    src = re.sub(r"^export\s+", "", src, flags=re.M)
    return re.sub(r"^import .*?;\n", "", src, flags=re.M)


def once(s, a, b):
    assert s.count(a) == 1, a[:80]
    return s.replace(a, b)


html = (BASE / "web" / "installer.html").read_text(encoding="utf-8")
lib = "\n".join(strip_module((BASE / "web" / f).read_text(encoding="utf-8")) for f in ("fm1ports.js", "fm1pkg.js", "fm1ota.js"))
meta = json.dumps({"version": "", "product": "", "pkg": None, "backup": False, "res": None, "boot": None})
repo = "https://github.com/polo317-wav/wasp-soundsystem-choppah-1"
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
  } catch (e) { sayK("loadfail", e.message); }''', '''  say("Firmware-Datei (.fwsc) wählen, dann Install.");''')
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
  say(`${label}: ${product}, ${(raw.length / 1024).toFixed(0)} KB. Bereit: jetzt Install drücken.`);
  return true;
}
$("pkgfile").addEventListener("change", async (e) => {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  try { takeRaw(new Uint8Array(await f.arrayBuffer()), f.name); } catch (err) { sayK("error", err && err.message); }
});
/* WASP: the newest firmware, built by GitHub at every push (the branch wasp-firmware; raw.githubusercontent.com
 * answers any page), else the copy next to this page */
const WASP_FW = ["https://raw.githubusercontent.com/polo317-wav/wasp-soundsystem-choppah-1/wasp-firmware/wasp-soundsystem-choppah.fwsc",
                 "fw/wasp-soundsystem-choppah.fwsc"];
$("wasp").addEventListener("click", async () => {
  $("wasp").disabled = true;
  say("Lade die neueste WASP-Firmware ...");
  for (const u of WASP_FW) {
    try {
      const r = await fetch(u + "?t=" + Date.now(), {cache: "no-store"});
      if (!r.ok) continue;
      let ver = "";
      try { const j = await (await fetch(u.replace(/[^/]*$/, "firmware.json") + "?t=" + Date.now())).json(); ver = j.version ? " " + j.version : ""; } catch (_) {}
      if (takeRaw(new Uint8Array(await r.arrayBuffer()), "WASP SOUNDSYSTEM CHOPPAH" + ver)) { $("wasp").disabled = false; return; }
    } catch (_) {}
  }
  say("Konnte die Firmware nicht laden. Lade sie bei GitHub herunter (Releases) und wähle die Datei unten.");
  $("wasp").disabled = false;
});
$("go").addEventListener("click", () => image && run(image, pkgProduct, false));''')
html = once(html, '''  <p><button type="button" id="go" disabled data-t="install">Install</button></p>''',
            '''  <p><button type="button" id="wasp" class="wasp">WASP-Firmware laden (neueste)</button></p>
  <p class="pick"><label for="pkgfile">Oder eine Firmware-Datei (.fwsc) wählen:</label><br><input type="file" id="pkgfile" accept=".fwsc"></p>
  <p><button type="button" id="go" disabled data-t="install">Install</button></p>''')
html = once(html, '''  <h1>Install ''' + NAME + '''</h1>''', '''  <h1>FLASHER</h1>
  <p class="de">FM-1 per USB anschließen, „WASP-Firmware laden“ drücken (oder eine .fwsc-Datei wählen), dann Install (Chrome oder Edge, MIDI erlauben). Beim
  Schreiben das Kabel nicht ziehen. Zurück zur Original-Firmware: unten.</p>''')
html = once(html, '''  <p><a href="../" data-t="manual">Back to ''' + NAME + '''</a></p>\n''', "")
# the WASP look
html = once(html, "<style>", """<style>
  :root, :root:not([data-theme="light"]), :root[data-theme="dark"] { --bg: #070602; --fg: #f6efd6; --dim: #c8b67a;
    --accent: #ffd400; --on-accent: #120e03; --bad: #ff6a3d; --focus: #ffffff; color-scheme: dark; }""")
html = once(html, "</style>", """  body { font: 500 14px/1.6 "JetBrains Mono", ui-monospace, Menlo, Consolas, monospace !important; background: var(--bg) !important; }
  main { max-width: none !important; padding: 18px 20px 0 !important; }
  footer { max-width: none !important; padding: 12px 20px 20px !important; }
  h1, h2 { color: var(--accent); letter-spacing: .04em; font-weight: 800 !important; }
  h1 { font-size: 1.15rem !important; margin: 0 0 12px !important; }
  h2 { font-size: 1rem; }
  button { border-radius: 4px !important; text-transform: uppercase; font-weight: 700; letter-spacing: .03em; }
  input[type="file"] { color: var(--fg); }
  button.wasp { background: var(--accent) !important; color: var(--on-accent) !important; font-size: 1rem; padding: 10px 16px !important; }
  .pick label { color: var(--dim); font-weight: 700; }
  #log { border-color: #3b3109 !important; }
</style>""")
Path("/home/claude/vox/flasher.html").write_text(html, encoding="utf-8")
print(len(html))
