import json, base64, re
B = '/home/claude/vox/'
src = open(B + 'base.html', encoding='utf-8').read()
def once(s, a, b):
    assert s.count(a) == 1, (a[:80], s.count(a))
    return s.replace(a, b)
out = src
# 1. the worklet: the emulator's parts "midi" (SysEx to the app) and "data" (the flash kept)
lines = out.split('\n')
i = [k for k, l in enumerate(lines) if l.startswith('const WORKLET_SRC = "')]
assert len(i) == 1
m = re.match(r'const WORKLET_SRC = (".*");\s*$', lines[i[0]])
wsrc = json.loads(m.group(1))
for part in ('midi_worklet.js', 'data_worklet.js'):
    wsrc += '\n' + open('/home/claude/fm1base/web/emu/parts/' + part).read()
# (WASP: the vocals still to load, laid into the data area before the device starts: vox_ui.js beforeEmu; after snap, so the page keeps them)
wsrc = once(wsrc, '''  load(fm1, kept) {
    if (!fm1.ex.web_data) return;        // (built without FM1B_EMU_DATA)
''', '''  load(fm1, { kept, put }) {
    if (!fm1.ex.web_data) return;        // (built without FM1B_EMU_DATA)
''')
wsrc = once(wsrc, '''    snap = now.slice();
  },''', '''    snap = now.slice();
    for (const p of put) { now.fill(0xFF, p.off, p.off + p.cap); now.set(p.img, p.off); }
  },''')
lines[i[0]] = 'const WORKLET_SRC = ' + json.dumps(wsrc) + ';'
# 2. the firmware
j = [k for k, l in enumerate(lines) if l.startswith('const WASM_FW_B64 = "')]
assert len(j) == 1
lines[j[0]] = 'const WASM_FW_B64 = "' + base64.b64encode(open('/home/claude/wasp-soundsystem-choppah-1/firmware/app/build/emu/app.wasm', 'rb').read()).decode() + '";'
lines[j[0] - 1] = ('// WASP CHOPPER, based on LOAF BREAKER 0.9.137 by FLEXOR (MPL-2.0, source: https://github.com/FLEXOR-R/loaf-breaker), built on CHOPPAH\n'
                   '// and fm1-base, modified: a slot\'s BANK_VOICE (rsv bit 2) plays at its own pitch (dsp brk.c brk_tempo_k); emulator parts midi, data')
out = '\n'.join(lines)
# 3. its name
out = once(out, 'loaf: { name: "LOAF BREAKER", store: "loafbreaker-emu-store",\n                            credit: "LOAF BREAKER 0.9.137 by FLEXOR, built on CHOPPAH. MPL-2.0, source on GitHub: FLEXOR-R/loaf-breaker." } };',
           'loaf: { name: "WASP CHOPPER", store: "loafbreaker-emu-store",\n                            credit: "von DJ Poloch 23 · basiert auf LOAF BREAKER 0.9.137 von FLEXOR, das auf CHOPPAH aufbaut (MPL-2.0, Quelle: github.com/FLEXOR-R/loaf-breaker)." } };')
# (23 Dec 2026, DJ Poloch 23: WASP CHOPPER alone in the emulator, no list to pick from)
m = re.search(r'const FIRMWARE = \(\(\) => \{.*?\}\)\(\);', out); out = out.replace(m.group(0), 'const FIRMWARE = "loaf";')
out = once(out, '{ basefw: { name: "BASEFW", store: "wasp-emu-store" },', '{')
m = re.search(r'\{\n  const fw = document\.getElementById\("firmware"\);.*?\n\}\n', out, re.S); out = out.replace(m.group(0), '')
m = re.search(r'// the buttons the drum firmware leaves unused.*?\n\}\n', out, re.S); out = out.replace(m.group(0), '')
m = re.search(r'const WASM_B64 = "[^"]*";', out); out = out.replace(m.group(0), '')
out = once(out, 'atob(FIRMWARE === "loaf" ? WASM_FW_B64 : WASM_B64)', 'atob(WASM_FW_B64)')
out = once(out, '# BASEFW emulator session', '# WASP CHOPPER emulator session')
out = once(out, '  <h1>BASEFW</h1>', '  <h1>WASP CHOPPER</h1>')
m = re.search(r'<meta name="description" content="[^"]*">', out); out = out.replace(m.group(0), '<meta name="description" content="WASP CHOPPER von DJ Poloch 23: Firmware für das M-VAVE FM-1. Im Browser ausprobieren, eigene Vocals choppen, aufs Gerät spielen."><link rel="canonical" href="https://polo317-wav.github.io/wasp-chopper/emulator/"><meta property="og:type" content="website"><meta property="og:title" content="WASP CHOPPER"><meta property="og:description" content="Firmware für das M-VAVE FM-1 von DJ Poloch 23: Hardcore-Kicks, gechoppte Breaks und deine eigenen Vocals."><meta property="og:url" content="https://polo317-wav.github.io/wasp-chopper/emulator/"><meta property="og:image" content="https://raw.githubusercontent.com/polo317-wav/wasp-chopper/main/firmware/docs/img/wasp_card.png"><meta name="twitter:card" content="summary">')
out = once(out, '<label class="keys">Firmware <select id="firmware"><option value="basefw">BASEFW</option><option value="loaf">LOAF BREAKER 0.9.137</option></select></label>', '')
# the panel on a phone held upright (phone_panel.js)
out = once(out, 'Turn your phone sideways for bigger controls.', 'Turn your phone sideways to see the FM-1 as it is.')
_w = 'WHITE_K.forEach((n) => hit(keys[n], gWhite, { role: "button", "aria-label": keys[n].name, "aria-pressed": "false" }));'
out = once(out, _w, _w + '\n' + open(B + 'phone_panel.js', encoding='utf-8').read().rstrip())
# (fm1-reader is not on this site: asking for its words was a 404 on every visit)
out = once(out, 'import("./reader/words.js").then((m) => { spoken = m.spoken; return m; }).catch(() => null)', 'Promise.resolve(null)')
# the rack's look (rack_look.js, rack_look.css)
out = once(out, 'function buildRackUI(root, state, hooks) {', open(B + 'rack_look.js').read() + '\nfunction buildRackUI(root, state, hooks) {')
out = once(out, '    input.addEventListener("dblclick", () => state.set(key, c.def));', '    input.addEventListener("dblclick", () => state.set(key, c.def));\n    const knob = rackKnob(input, c);')
out = once(out, 'if (Math.abs(+input.value - p) > 0.5) input.value = p;', 'if (Math.abs(+input.value - p) > 0.5) input.value = p;\n      knob.draw();')
out = once(out, 'c.label), input, out);', 'c.label), knob, out);')
out = once(out, 'const card = h("section", { class: "mod", ', 'const card = h("section", { class: m.on === null ? "mod always" : "mod", "data-m": m.id, ')
out = once(out, 'card.append(head, h("p", { class: "sub" }, m.sub), grid);', 'const pic = rackScreen(m.id, get);\n    if (pic) pics[m.id] = pic;\n    card.append(head, h("p", { class: "sub" }, m.sub), ...(pic ? [pic] : []), grid);')
out = once(out, '  const byKey = {}, whens = [];', '  const byKey = {}, whens = [], pics = {};')
out = once(out, '(byKey[k] || []).forEach((f) => f(v)); whens.forEach((f) => f()); });', '(byKey[k] || []).forEach((f) => f(v)); whens.forEach((f) => f()); pics[k.split(".")[0]]?.draw(); if (k.endsWith(".on")) tabLeds(); });\n  const tabLeds = () => { for (const t of TABS) tabBtns[t.id].classList.toggle("has-on", t.modules.some((m) => m.on !== null && get(m.id + ".on"))); };\n  tabLeds();')
out = once(out, '"Reset rack")', '"Zurücksetzen")')
out = once(out, '"Presets…")', '"Preset wählen")')
out = once(out, '"Follow the synth\'s tempo")', '"Folgt dem Tempo des FM-1")')
out = once(out, '"Bypass rack")', '"Bypass")')
out = once(out, 'h("div", { class: "grp" }, h("label", { for: "rk-bpm" }, "Tempo"), bpmIn, h("span", null, "BPM"), tapBtn,', 'h("div", { class: "grp bpm" }, h("label", { class: "sr", for: "rk-bpm" }, "Tempo"), bpmIn, h("span", null, "BPM"), tapBtn,')
m = re.search(r'"Das Rack sitzt hinter der Firmware[^"]*"', out); out = out.replace(m.group(0), '"Das Rack sitzt hinter der Firmware und bearbeitet ihren fertigen Mix. Es läuft nur hier im Browser, nicht auf dem FM-1. Gelbe Module sind an, graue aus, cremefarbene arbeiten immer mit."')
out = once(out, '"Doppelklick auf einen Schieber setzt ihn auf den Startwert zurück.', '"Regler: mit der Maus hoch und runter ziehen (mit Umschalttaste feiner), mit dem Finger nach links und rechts. Doppelklick setzt auf den Startwert zurück.')
out = once(out, 'nicht auf Off steht', 'nicht auf „Aus“ steht')
out = once(out, '<h2 id="rack-h">FX Rack: Filter, Envelopes und Effekte</h2>', '<h2 id="rack-h">FX-Rack</h2>\n  <p class="rack-lead">Filter, Envelopes und Effekte hinter dem Emulator. Erst oben „Einschalten“ drücken und PLAY, dann hier drehen.</p>')
out = once(out, '<title>BASEFW in the browser</title>', '<title>WASP CHOPPER im Browser</title>\n<meta name="theme-color" content="#000000">\n<script>document.documentElement.classList.add("has3d")</script>')
# (23 Dec 2026: a tap shorter than the firmware's look at its keys was lost, on a phone busy for a moment any tap: held 60 ms)
out = once(out, '''function pointerUp(e) {
  const id = "p" + e.pointerId;
  if (btnHeldBy.delete(id)) syncButtons();
  if (keyHeldBy.delete(id)) syncKeys();
}
const device = $("device");
''', '''const TAP_MS = 60, tapAt = new Map(), tapEnd = new Map();
function tapRelease(id) {
  clearTimeout(tapEnd.get(id)); tapEnd.delete(id);
  if (btnHeldBy.delete(id)) syncButtons();
  if (keyHeldBy.delete(id)) syncKeys();
}
function pointerUp(e) {
  const id = "p" + e.pointerId;
  if (tapEnd.has(id) || !(btnHeldBy.has(id) || keyHeldBy.has(id))) return;
  const left = TAP_MS - (performance.now() - (tapAt.get(id) || 0));
  if (left > 0) tapEnd.set(id, setTimeout(tapRelease, left, id));
  else tapRelease(id);
}
const device = $("device");
device.addEventListener("pointerdown", (e) => { const id = "p" + e.pointerId; if (tapEnd.has(id)) tapRelease(id); tapAt.set(id, performance.now()); }, true);
''')
out = once(out, '<div class="device" id="device">', '<div class="device" id="device" data-lenis-prevent>')
# 4. the flash kept in IndexedDB, the SysEx both ways, the voice panel told
out = once(out, 'let appPart = null;', '''let appPart = null;
/* the emulator's data area (its flash: your breaks and voices) kept in this browser, one record a firmware */
const vxData = {
  frozen: false,
  db() { return new Promise((res, rej) => { const r = indexedDB.open("loaf-vox-emu", 1); r.onupgradeneeded = () => r.result.createObjectStore("data");
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  async get(k) { const d = await this.db(); return new Promise((res, rej) => { const q = d.transaction("data").objectStore("data").get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); },
  async put(k, v) { if (this.frozen) return; const d = await this.db(); d.transaction("data", "readwrite").objectStore("data").put(v, k); },
  async del(k) { this.frozen = true; const d = await this.db(); return new Promise((res) => { const t = d.transaction("data", "readwrite"); t.objectStore("data").delete(k); t.oncomplete = res; t.onerror = res; }); },
};''')
out = once(out, '        } else if (m.type === "app" && appPart && appPart.message) appPart.message(m);',
           '''        } else if (m.type === "app" && m.part === "data" && m.data) {
          vxData.put(STORE_KEY, m.data).catch(() => showAlert("This browser could not keep the emulator's samples."));
        } else if (m.type === "app" && m.part === "midi" && m.msgs) {
          for (const x of m.msgs) VOXUI.fromEmu(x);
        } else if (m.type === "app" && appPart && appPart.message) appPart.message(m);''')
out = once(out, '    node.port.postMessage({ type: "load", wasm, store: loadStore(), master }, [wasm]);',
           '''    let kept;
    try { kept = await vxData.get(STORE_KEY); } catch { /* none kept */ }
    node.port.postMessage({ type: "load", wasm, store: loadStore(), master, parts: { data: { kept, put: VOXUI.beforeEmu(kept) } } }, [wasm]);''')
out = once(out, '    readerOn();\n    knobs.MASTER.hit.focus();',
           '    readerOn();\n    VOXUI.attachEmu((b) => node.port.postMessage({ type: "app", part: "midi", data: b }), FIRMWARE === "loaf");\n    knobs.MASTER.hit.focus();')
out = once(out, '    try { localStorage.removeItem(STORE_KEY); } catch {}\n    location.reload();',
           '    try { localStorage.removeItem(STORE_KEY); localStorage.removeItem("vx.pre.auto"); localStorage.removeItem("vx.pre.auto2"); localStorage.removeItem("vx.pre.auto3"); localStorage.removeItem("vx.set"); } catch {}\n    vxData.del(STORE_KEY).catch(() => {}).finally(() => location.reload());')
# 4b. the rack's DISTORTION: HOT DRIVE and LOUD DIST as the firmware's (WASP)
out = once(out, '[["hard", "Hard clip"], ["fuzz", "Fuzz"], ["fold", "Wavefold"], ["rect", "Rectifier (octave up)"]], "hard")',
           '[["hard", "Hard clip"], ["fuzz", "Fuzz"], ["fold", "Wavefold"], ["rect", "Rectifier (octave up)"], ["hot", "Hot Drive (Electribe-Stil)"], ["loud", "Loud Distortion"]], "hard")')
out = once(out, '    case "rect": c = mkCurve((x) => Math.tanh(3 * Math.abs(x))); break;\n',
           '    case "rect": c = mkCurve((x) => Math.tanh(3 * Math.abs(x))); break;\n'
           '    case "hot": { const s = (v) => v / (1 + Math.abs(v)), f = (v) => s(2.2 * (s(v + 0.25) - s(0.25))) * 0.92; c = mkCurve((x) => f(1.5 * x)); break; }   // (WASP: two lopsided warm stages)\n'
           '    case "loud": c = mkCurve((x) => Math.max(-0.95, Math.min(0.95, 1.45 * (1.8 * x) / (1 + Math.abs(1.8 * x))))); break;   // (WASP: a hard wall)\n')
out = once(out, '  if (type === "fold") return [0.106 + drive * 0.894, 1];\n',
           '  if (type === "fold") return [0.106 + drive * 0.894, 1];\n'
           '  if (type === "loud") { const g = dBlin(12 + drive * 44); return [g, 0.95]; }\n')
# 5. the panel
out = once(out, '</style>\n</head>', open(B + 'vox.css').read() + open(B + 'wasp_theme.css').read() + open(B + 'rack_look.css').read() + open(B + 'tasten.css').read() + '</style>\n</head>')
import html as _h
NM = 'stage/node_modules/@fontsource/'
FONTS = (('F_DELA', NM + 'dela-gothic-one/files/dela-gothic-one-latin-400-normal.woff2'), ('F_H4', NM + 'hanken-grotesk/files/hanken-grotesk-latin-400-normal.woff2'), ('F_H5', NM + 'hanken-grotesk/files/hanken-grotesk-latin-600-normal.woff2'))
def _data(f, mime):
    return 'data:' + mime + ';base64,' + base64.b64encode(open(B + f, 'rb').read()).decode()
_sec = open(B + 'wasp_sections.html').read()
for k, f, m in (('ART', 'assets/graffiti.webp', 'image/webp'), ('LOGO', 'assets/shot_logo.png', 'image/png'),
                ('PERFORM', 'assets/shot_perform.png', 'image/png'), ('VOICE', 'assets/shot_voice.png', 'image/png'),
                ('HOT', 'assets/shot_hot.png', 'image/png'), ('VFX', 'assets/shot_voicefx.png', 'image/png'), ('WASPS', 'assets/shot_wasps.png', 'image/png'), ('TRIBE', 'assets/wasptribe.png', 'image/png')):
    _sec = _sec.replace('{{' + k + '}}', _data(f, m))
_sec = _sec.replace('{{FLASHER}}', _h.escape(open(B + 'flasher.html').read(), quote=True))
for k, f in FONTS: out = once(out, '{{' + k + '}}', _data(f, 'font/woff2'))
_part = lambda n: _sec.split('<!--' + n + '-->')[1].split('<!--')[0]
out = once(out, '<main>\n', '<main>\n' + _part('HERO'))
out = once(out, '<header>\n', _part('NAV') + '<header>\n')
out = once(out, '<h2 class="sr">The FM-1</h2>', '<section class="emu" id="emulator" aria-label="Emulator">\n<h2 class="sr">Emulator</h2>')
out = once(out, 'document.title = FIRMWARES[FIRMWARE].name + " in the browser";', 'document.title = FIRMWARES[FIRMWARE].name + " im Browser";')
out = once(out, '<section class="rack" id="rack"', '</section>\n' + _part('TAPE') + _part('VIDEO') + _part('TASTEN') + _part('DIFF') + open(B + 'vox_section.html').read() + '\n' + _part('BANG') + '<section class="rack" id="rack"')
out = once(out, '<details class="speak" id="speak">', _part('TUTV') + _part('FLASH') + _part('NEWS') + _part('MELDEN') + _part('TRIBE') + _part('OUTRO') + _part('BETA') + '<details class="speak" id="speak">')
# the screen reader's panel under the emulator it reads, not at the page's end
_sp = re.search(r'<details class="speak" id="speak">.*?</details>\n', out, re.S).group(0)
out = once(out, _sp, '')
out = once(out, '</section>\n' + _part('TAPE'), _sp + '</section>\n' + _part('TAPE'))
# fm1-base's backup protocol, from its page (between its markers), filled in for this firmware (app.h, fm1.toml)
_base = '/home/claude/wasp-soundsystem-choppah-1/firmware/base/web/'
_strip = lambda s: re.sub(r"^import .*?;\n", "", re.sub(r"^export\s+", "", s, flags=re.M), flags=re.M)
PB = re.search(r'// --- backup protocol: begin[^\n]*\n(.*?)// --- backup protocol: end', open(_base + 'backup/index.html').read(), re.S).group(1)
for k, v in (('NAME', 'WASP CHOPPER'), ('ID', 'FM-1_2317'), ('MAGIC', 'LBRK'), ('BACKUP_VERSION', '1'), ('EXT', 'wasp'), ('PORTS_JS', _strip(open(_base + 'fm1ports.js').read()))):
    PB = PB.replace('{{' + k + '}}', v)
assert '{{' not in PB
PB = 'const PB = (() => {\n' + PB.replace('const PB =', 'const PB_ =', 1) + '\nreturn PB_;\n})();\n'
js = 'const VOX_PRESETS = ' + open(B + 'presets/presets.json').read().strip() + ';\n' + open(B + 'vox_core.js').read() + '\n' + open(B + 'vox_fx.js').read() + '\n' + open(B + 'vox_ui.js').read() + '\nconst TASTEN_B64 = "' + base64.b64encode(open(B + 'media_tasten.bin', 'rb').read()).decode() + '";\n' + open(B + 'tasten.js').read() + '\nVOXUI.init();\nTASTEN.init();\n' + PB + open(B + 'sichern.js').read() + 'SICH.init();\nMELDEN.init();\n'
assert '</script' not in js
out = once(out, 'FT_RACK.mount(document.getElementById("rack-root"));\n', 'FT_RACK.mount(document.getElementById("rack-root"));\n' + js)
out = once(out, 'cpu.textContent = `BASEFW uses ${m.load}% of this computer\'s time`', 'cpu.textContent = `${FIRMWARES[FIRMWARE].name} uses ${m.load}% of this computer\'s time`')
I18N = open(B + 'i18n.js', encoding='utf-8').read()
assert '</script' not in I18N
i = out.rindex('</body>'); out = out[:i] + '<script>\n' + I18N + '</script>\n' + out[i:]
STAGE = '<script>' + open(B + 'stage/stage.min.js', encoding='utf-8').read().replace('</script', '<\\/script') + '</script>\n'
i = out.rindex('</body>'); out = out[:i] + STAGE + out[i:]
open(B + 'out.html', 'w', encoding='utf-8').write(out)
print(len(out))

# ---------------------------------------------------------------- the GitHub Pages build: a small page, its files beside it
# (site/: index.html ~0.5 MB; the firmwares, the pictures and the film as files: a page served from a site, not opened
# from a folder: fetch needs http)
import os, re, shutil
SITE = B + 'site/'
shutil.rmtree(SITE, ignore_errors=True)
os.makedirs(SITE + 'fw'); os.makedirs(SITE + 'media'); os.makedirs(SITE + 'voices')
site = out
def _cut_const(src, name, file):
    m = re.search(r'const ' + name + r' = "([A-Za-z0-9+/=]*)";', src)
    open(SITE + 'fw/' + file, 'wb').write(base64.b64decode(m.group(1)))
    return src[:m.start()] + 'const ' + name + ' = "";' + src[m.end():]
site = _cut_const(site, 'WASM_FW_B64', 'wasp.wasm')
site = _cut_const(site, 'TASTEN_B64', 'tasten.bin')
site = once(site, 'function wasmBytes() { const b = atob(WASM_FW_B64), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; }',
            'async function wasmBytes() { const f = "fw/wasp.wasm", r = await fetch(f); if (!r.ok) throw new Error(f + ": HTTP " + r.status); return await r.arrayBuffer(); }')
site = once(site, '    const wasm = wasmBytes();', '    const wasm = await wasmBytes();')
for k, f, m in (('LOGO', 'assets/shot_logo.png', 'image/png'), ('PERFORM', 'assets/shot_perform.png', 'image/png'),
                ('VOICE', 'assets/shot_voice.png', 'image/png'), ('HOT', 'assets/shot_hot.png', 'image/png'),
                ('VFX', 'assets/shot_voicefx.png', 'image/png'), ('WASPS', 'assets/shot_wasps.png', 'image/png'), ('TRIBE', 'assets/wasptribe.png', 'image/png')):
    name = os.path.basename(f)
    shutil.copy(B + f, SITE + 'media/' + name)
    site = site.replace(_data(f, m), 'media/' + name)
shutil.copy(B + 'assets/graffiti.webp', SITE + 'media/graffiti.webp')
site = once(site, _data('assets/graffiti.webp', 'image/webp'), 'media/graffiti.webp')
shutil.copy(B + 'gif/wasp_chopper_graffiti.gif', SITE + 'media/wasp_chopper_graffiti.gif')   # (the README's)
os.makedirs(SITE + 'lib')
for k, f in FONTS:
    shutil.copy(B + f, SITE + 'lib/' + os.path.basename(f)); site = once(site, _data(f, 'font/woff2'), 'lib/' + os.path.basename(f))
shutil.copy(B + 'stage/stage.min.js', SITE + 'lib/stage.js')
site = once(site, STAGE, '<script defer src="lib/stage.js"></script>\n')
for f in os.listdir(B + 'presets'):
    if f.endswith('.bank'):
        shutil.copy(B + 'presets/' + f, SITE + 'voices/' + f)
open(SITE + 'index.html', 'w', encoding='utf-8').write(site)
open(SITE + '.nojekyll', 'w').close()
print('site', len(site), {f: os.path.getsize(SITE + 'fw/' + f) for f in os.listdir(SITE + 'fw')})
