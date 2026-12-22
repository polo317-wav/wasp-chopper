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
repo = "https://github.com/FLEXOR-R/loaf-breaker"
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
$("pkgfile").addEventListener("change", async (e) => {
  image = null;
  pkgProduct = "";
  $("go").disabled = true;
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  try {
    const raw = new Uint8Array(await f.arrayBuffer());
    const product = productOf(raw);
    if (!/^FM-1_/.test(product) || IS_STOCK(product)) { sayK("badpkg"); return; }
    const img = logicalImage(raw);
    try { checkUfw(img); } catch (_) { sayK("badpkg"); return; }
    image = img;
    pkgProduct = product;
    $("go").disabled = writing;
    say(`${f.name}: ${product}, ${(raw.length / 1024).toFixed(0)} KB. Bereit zum Install.`);
  } catch (err) { sayK("error", err && err.message); }
});
$("go").addEventListener("click", () => image && run(image, pkgProduct, false));''')
html = once(html, '''  <p><button type="button" id="go" disabled data-t="install">Install</button></p>''',
            '''  <p class="pick"><label for="pkgfile">Firmware-Datei (.fwsc):</label><br><input type="file" id="pkgfile" accept=".fwsc"></p>
  <p><button type="button" id="go" disabled data-t="install">Install</button></p>''')
html = once(html, '''  <h1>Install ''' + NAME + '''</h1>''', '''  <h1>FLASHER</h1>
  <p class="de">FM-1 per USB anschließen, die .fwsc-Datei wählen, Install drücken (Chrome oder Edge, MIDI erlauben). Beim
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
  .pick label { color: var(--dim); font-weight: 700; }
  #log { border-color: #3b3109 !important; }
</style>""")
Path("/home/claude/vox/flasher.html").write_text(html, encoding="utf-8")
print(len(html))
