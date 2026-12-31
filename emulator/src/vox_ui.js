/* WASP CHOPPER: the page's voice manager. A sample in, cut into 16 slices at its syllables (the markers can be moved),
 * heard as the FM-1 will play it (the ADPCM decoded again), then written to the emulator's or a real FM-1's own
 * breaks over SysEx, beside what is there. */
const VOXUI = (() => {
  const $ = (id) => document.getElementById(id);
  const NS = VOX.NSL;
  let cur = null;           /* {name, pcm, rate, slices, steps (each slice's 16th), bpm, sure, seconds, cut, src: {chans, rate}} */
  let bank = null, heard = null, sel = 0;
  let emuSend = null, emuOk = false, midi = null, midiOut = null;
  const links = {};         /* "emu" / "usb" -> VOX.link */
  let ac = null, playing = null;

  const say = (t, bad) => { const s = $("vxStatus"); s.textContent = t; s.classList.toggle("bad", !!bad); };
  const fmtS = (s) => (s < 1 ? Math.round(s * 1000) + " ms" : s.toFixed(2) + " s");
  const kb = (n) => (n / 1024).toFixed(1) + " KB";

  /* ---------------------------------------------------------------- a sample in */
  async function load(file) {
    try {
      say("Lese " + file.name + " …");
      const buf = await file.arrayBuffer();
      const oc = new OfflineAudioContext(1, 1, 44100);
      const ab = await oc.decodeAudioData(buf);
      const chans = [];
      for (let c = 0; c < ab.numberOfChannels; c++) chans.push(ab.getChannelData(c));
      const base = file.name.replace(/\.[^.]*$/, "");
      $("vxName").value = VOX.cleanName(base);
      cur = { src: { chans, rate: ab.sampleRate } };
      fx = { ...VOXFX.NONE };                    /* (a new sample: as it is) */
      make();
      return true;
    } catch (e) {
      say("Diese Datei lässt sich nicht lesen (" + (e && e.message || e) + "). WAV, MP3, OGG oder M4A gehen.", true);
      return false;
    }
  }
  function make() {
    if (!cur) return;
    const v = VOX.prepare(cur.src.chans, cur.src.rate);
    Object.assign(cur, v);
    const d = VOX.detectBpm(v.pcm, v.rate);
    cur.bpm = d.bpm;
    cur.sure = d.sure;
    recut();
    say((cur.capped ? "Auf 2 Takte gekürzt (" + fmtS(cur.seconds) + "). " : cur.cut ? "Länger als das FM-1 fassen kann: auf " + fmtS(cur.seconds) + " gekürzt. " : "") +
        `Erkannt: ${cur.bpm.toFixed(1)} BPM. ` + (cur.sure < 0.25 ? "Nicht sicher: mit „Mit Klick anhören“ prüfen. " : "") +
        "Die Felder spielen die Slices, wie das FM-1 sie spielt.");
  }
  /* the slices again at the tempo (a new sample, BPM or cut) */
  function recut() {
    if (cur.dry) cur.pcm = cur.dry;              /* (cut and measured without the effects) */
    if (cur.src && cur.bpm > 0) {                /* (two bars at most, at this tempo: from the file again, so a short
                                                  * voice gets the best rate) */
      const v = VOX.prepare(cur.src.chans, cur.src.rate, VOX.MAX_BARS * 16 * 15 / cur.bpm);
      cur.pcm = v.pcm;
      cur.rate = v.rate;
      cur.cut = v.cut;
      cur.capped = v.capped;
      cur.seconds = v.seconds;
    }
    const t = VOX.slicesTimed(cur.pcm, cur.rate, cur.bpm, $("vxMode").value);
    cur.slices = t.pts;
    cur.steps = t.steps;
    sel = Math.min(sel, cur.steps.length - 1);
    rebuild();
  }
  /* a marker moved: each slice's 16th from where it now starts (in order, one a 16th) */
  function restep() {
    const s16 = cur.rate * 15 / cur.bpm;
    cur.steps = cur.slices.slice(0, -1).map((p) => Math.round(p / s16));
    for (let k = 1; k < cur.steps.length; k++) if (cur.steps[k] <= cur.steps[k - 1]) cur.steps[k] = cur.steps[k - 1] + 1;
  }
  const nsl = () => cur.slices.length - 1;
  let fx = { ...VOXFX.NONE };                    /* the effects baked in (vox_fx.js), over cur.dry */
  function rebuild() {
    if (!cur.dry || cur.pcm !== cur.wet) cur.dry = cur.pcm;
    cur.slices[nsl()] = cur.dry.length;
    cur.pcm = cur.wet = VOXFX.apply(cur.dry, cur.rate, cur.slices, cur.bpm, fx);
    cur.slices[nsl()] = cur.pcm.length;
    cur.seconds = cur.pcm.length / cur.rate;
    cur.name = VOX.cleanName($("vxName").value);
    bank = VOX.buildBank(cur);
    heard = VOX.readBank(bank).pcm;
    const { bars } = VOX.timedBars(cur.pcm.length, cur.rate, cur.bpm);
    $("vxInfo").textContent = `${fmtS(cur.seconds)} · ${(cur.rate / 1000).toFixed(2)} kHz · ${cur.bpm.toFixed(1)} BPM · ${bars} ${bars > 1 ? "Takte" : "Takt"} · ${nsl()} Slices · ${kb(bank.length)} · am FM-1 auf das Tempo des Tracks gestreckt, die Tonhöhe bleibt`;
    $("vxBpm").value = cur.bpm.toFixed(1);
    const su = $("vxSure");
    su.textContent = cur.sure == null ? "von Hand" : cur.sure >= 0.25 ? "erkannt" : "erkannt, aber unsicher: mit Klick prüfen";
    su.classList.toggle("bad", cur.sure != null && cur.sure < 0.25);
    for (const id of ["vxBpm", "vxHalf", "vxDouble", "vxTap", "vxClick"]) $(id).disabled = false;
    pads();
    draw();
    $("vxEmu").disabled = !emuOk;
    $("vxUsb").disabled = false;
    $("vxAll").disabled = false;
    fxShow();
  }
  /* ---- the effects: ready-made ones, each by itself, the sample without them to compare */
  function fxShow() {
    const off = !cur;
    $("vxFx").classList.toggle("off", off);
    $("vxFx").querySelectorAll("input, select, button").forEach((e) => { e.disabled = off; });
    for (const e of $("vxFx").querySelectorAll("[data-fx]")) {
      const k = e.dataset.fx;
      if (e.type === "checkbox") e.checked = fx[k]; else e.value = fx[k];
      const o = e.parentElement.querySelector("output");
      if (o) o.textContent = fx[k] === 0 ? "0" : k === "pitch" || k === "filter" ? (fx[k] > 0 ? "+" : "\u2212") + Math.abs(fx[k]) : fx[k] + " %";
    }
    $("vxFxPre").querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", JSON.stringify({ ...VOXFX.NONE, ...VOXFX.PRESETS[i][1] }) === JSON.stringify(fx) ? "true" : "false"));
    $("vxDry").disabled = off || VOXFX.isOff(fx);
  }
  let fxT = null;
  function fxSet(next, play) {
    fx = { ...VOXFX.NONE, ...next };
    fxShow();
    clearTimeout(fxT);
    fxT = setTimeout(() => {
      if (!cur) return;
      rebuild();
      say(VOXFX.isOff(fx) ? "Ohne Effekte." : "Effekte sind im Sample. Gefällt es dir, dann unten in den Emulator oder aufs FM-1 laden.");
      if (play) hear(-1);
    }, play ? 0 : 140);
  }
  function fxInit() {
    for (const [n, f] of VOXFX.PRESETS) { const b = document.createElement("button"); b.type = "button"; b.textContent = n; b.addEventListener("click", () => fxSet(f, true)); $("vxFxPre").append(b); }
    for (const e of $("vxFx").querySelectorAll("[data-fx]")) {
      const k = e.dataset.fx, val = () => (e.type === "checkbox" ? e.checked : e.type === "range" ? +e.value : e.value);
      e.addEventListener("input", () => fxSet({ ...fx, [k]: val() }));
      e.addEventListener("change", () => fxSet({ ...fx, [k]: val() }, true));
      e.addEventListener("dblclick", () => e.type === "range" && fxSet({ ...fx, [k]: 0 }, true));
    }
    $("vxDry").addEventListener("click", () => { if (cur) { const h = heard; heard = cur.dry; hear(-1); heard = h; } });
    fxShow();
  }
  function setBpm(b) {
    if (!cur || !(b >= 40 && b <= 400)) { if (cur) $("vxBpm").value = cur.bpm.toFixed(1); return; }
    cur.bpm = Math.round(b * 10) / 10;
    cur.sure = null;
    recut();
  }
  let taps = [];
  function tap() {                     /* the BPM from taps along: the mean of the last eight gaps (2 s apart: anew) */
    const t = performance.now();
    if (taps.length && t - taps[taps.length - 1] > 2000) taps = [];
    taps.push(t);
    const b = $("vxTap");
    b.classList.add("hit");
    setTimeout(() => b.classList.remove("hit"), 90);
    if (taps.length > 9) taps.shift();
    if (taps.length >= 4) {
      let bpm = 60000 / ((taps[taps.length - 1] - taps[0]) / (taps.length - 1));
      while (bpm < 100) bpm *= 2;
      while (bpm >= 260) bpm /= 2;
      setBpm(bpm);
      say(`Getippt: ${cur.bpm.toFixed(1)} BPM (${taps.length} Taps).`);
    } else say("Weiter tippen … (ab 4 Taps)");
  }
  /* the whole voice with a click on its beats (the bar's first higher): the BPM heard right when they sit together */
  function hearClick() {
    if (!heard) return;
    try {
      ac = ac || new AudioContext();
      if (playing) { try { playing.stop(); } catch { /* done */ } }
      const sr = cur.rate, beat = 60 / cur.bpm, n = heard.length, buf = ac.createBuffer(1, n, sr), y = new Float32Array(n);
      y.set(heard);
      for (let b = 0; b * beat * sr < n; b++) {
        const at = Math.round(b * beat * sr), f = b % 4 ? 1500 : 2400;
        for (let i = 0; i < sr * 0.03 && at + i < n; i++) y[at + i] = y[at + i] * 0.8 + 0.45 * Math.sin(2 * Math.PI * f * i / sr) * Math.exp(-i / (sr * 0.006));
      }
      buf.copyToChannel(y, 0);
      const src = ac.createBufferSource();
      src.buffer = buf; src.connect(ac.destination); src.start();
      playing = src;
    } catch (e) { say("Anhören geht hier nicht: " + (e && e.message || e), true); }
  }

  /* ---------------------------------------------------------------- the scope */
  function draw() {
    const cv = $("vxScope"), r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    const W = Math.max(200, Math.round(r.width * dpr)), H = Math.round(r.height * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const g = cv.getContext("2d");
    g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    g.strokeStyle = "#2a2207"; g.lineWidth = 1;
    for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo(0, H * i / 8 + 0.5); g.lineTo(W, H * i / 8 + 0.5); g.stroke(); }
    if (!cur) {
      g.fillStyle = "#8c7322"; g.font = `${13 * dpr}px "JetBrains Mono", ui-monospace, monospace`;
      g.fillText(window.WASP_LANG === "en" ? "NO SAMPLE  /  DRAG A FILE HERE" : "KEIN SAMPLE  /  DATEI HIERHER ZIEHEN", 14 * dpr, H / 2 + 4 * dpr);
      return;
    }
    const x = heard, n = x.length, top = 22 * dpr, mid = top + (H - top) / 2, amp = (H - top) / 2 - 4 * dpr;
    const s = cur.slices, NS = nsl();
    const s16 = cur.rate * 15 / cur.bpm;       /* the voice's beats (bright) and 16ths */
    for (let q = 1; q * s16 < n; q++) {
      const xx = Math.round(q * s16 / n * W) + 0.5;
      g.strokeStyle = q % 16 === 0 ? "#7a6416" : q % 4 === 0 ? "#52430f" : "#221b07";
      g.beginPath(); g.moveTo(xx, top); g.lineTo(xx, H); g.stroke();
    }
    g.fillStyle = "rgba(255,212,0,0.10)";
    g.fillRect(s[sel] / n * W, top, (s[sel + 1] - s[sel]) / n * W, H - top);
    g.strokeStyle = acid(); g.lineWidth = Math.max(1, dpr);
    g.beginPath();
    for (let px = 0; px < W; px++) {
      const a = Math.floor(px * n / W), b = Math.max(a + 1, Math.floor((px + 1) * n / W));
      let lo = 0, hi = 0;
      for (let i = a; i < b && i < n; i++) { if (x[i] < lo) lo = x[i]; if (x[i] > hi) hi = x[i]; }
      g.moveTo(px + 0.5, mid - hi * amp); g.lineTo(px + 0.5, mid - lo * amp + 1);
    }
    g.stroke();
    g.font = `700 ${11 * dpr}px "JetBrains Mono", ui-monospace, monospace`;
    g.textAlign = "center";
    for (let k = 0; k < NS; k++) {
      const xx = Math.round(s[k] / n * W) + 0.5;
      g.strokeStyle = k === sel ? "#ffffff" : "rgba(255,255,255,0.45)";
      g.setLineDash([4 * dpr, 3 * dpr]);
      g.beginPath(); g.moveTo(xx, top - 4 * dpr); g.lineTo(xx, H); g.stroke();
      g.setLineDash([]);
      const cx = (s[k] + s[k + 1]) / 2 / n * W;
      g.fillStyle = k === sel ? acid() : "#e2c24a";
      g.fillText(String(k + 1), cx, 14 * dpr);
    }
    g.textAlign = "start";
  }
  const acid = () => "#ffd400";
  function markerAt(clientX) {        /* the marker (1..15) within 8 px of x, or -1 */
    if (!cur) return -1;
    const r = $("vxScope").getBoundingClientRect(), n = cur.pcm.length;
    let best = -1, bd = 9;
    for (let k = 1; k < nsl(); k++) {
      const d = Math.abs(r.left + cur.slices[k] / n * r.width - clientX);
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  }
  function sliceAt(clientX) {
    const r = $("vxScope").getBoundingClientRect(), at = (clientX - r.left) / r.width * cur.pcm.length;
    for (let k = 0; k < nsl(); k++) if (at < cur.slices[k + 1]) return k;
    return nsl() - 1;
  }
  function moveMarker(k, at) {        /* a marker moved: at least 10 ms from its neighbours */
    const gap = Math.round(cur.rate * 0.01), s = cur.slices;
    s[k] = Math.round(Math.min(s[k + 1] - gap, Math.max(s[k - 1] + gap, at)));
  }
  function scopeInput() {
    const cv = $("vxScope");
    let drag = -1;
    cv.addEventListener("pointermove", (e) => {
      if (!cur) return;
      if (drag > 0) {
        const r = cv.getBoundingClientRect();
        moveMarker(drag, (e.clientX - r.left) / r.width * cur.pcm.length);
        draw();
        return;
      }
      cv.style.cursor = markerAt(e.clientX) > 0 ? "ew-resize" : "pointer";
    });
    cv.addEventListener("pointerdown", (e) => {
      if (!cur) return;
      const k = markerAt(e.clientX);
      if (k > 0) { drag = k; cv.setPointerCapture(e.pointerId); sel = k; return; }
      sel = sliceAt(e.clientX); draw(); focusPad(sel); hear(sel);
    });
    const end = () => { if (drag > 0) { drag = -1; restep(); rebuild(); hear(sel); } };
    cv.addEventListener("pointerup", end);
    cv.addEventListener("pointercancel", end);
    cv.addEventListener("dragover", (e) => { e.preventDefault(); cv.classList.add("over"); });
    cv.addEventListener("dragleave", () => cv.classList.remove("over"));
    cv.addEventListener("drop", (e) => { e.preventDefault(); cv.classList.remove("over"); if (e.dataTransfer.files[0]) load(e.dataTransfer.files[0]); });
    new ResizeObserver(draw).observe(cv);
    addEventListener("resize", draw);              /* (the language changed: i18n.js, its words in the picture) */
  }

  /* ---------------------------------------------------------------- the 16 pads */
  function pads() {
    const box = $("vxPads");
    box.textContent = "";
    for (let k = 0; k < nsl(); k++) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "vxpad" + (k === sel ? " sel" : "");
      const ms = (cur.slices[k + 1] - cur.slices[k]) / cur.rate, st = cur.steps ? cur.steps[k] : 0;
      const where = `${Math.floor(st / 16) + 1}.${Math.floor(st % 16 / 4) + 1}.${st % 4 + 1}`;
      b.innerHTML = `<b>${k + 1}</b><span>${fmtS(ms)}</span><span>${where}</span>`;
      b.title = `Takt ${Math.floor(st / 16) + 1}, Schlag ${Math.floor(st % 16 / 4) + 1}, 16tel ${st % 4 + 1}`;
      b.setAttribute("aria-label", `Slice ${k + 1}, ${fmtS(ms)}, Takt ${Math.floor(st / 16) + 1} Schlag ${Math.floor(st % 16 / 4) + 1} 16tel ${st % 4 + 1}. Umschalt und Pfeiltasten verschieben seinen Anfang`);
      b.addEventListener("click", () => { sel = k; markSel(); draw(); hear(k); });
      b.addEventListener("keydown", (e) => {
        if (!e.shiftKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight") || k === 0) return;
        e.preventDefault();
        moveMarker(k, cur.slices[k] + (e.key === "ArrowLeft" ? -1 : 1) * Math.round(cur.rate * 0.005));
        restep(); sel = k; rebuild(); focusPad(k); hear(k);
      });
      box.appendChild(b);
    }
  }
  function markSel() { [...$("vxPads").children].forEach((b, i) => b.classList.toggle("sel", i === sel)); }
  function focusPad(k) { markSel(); const b = $("vxPads").children[k]; if (b) b.focus({ preventScroll: true }); }

  /* ---------------------------------------------------------------- hearing it (what the FM-1 will play) */
  function hear(k) {
    if (!heard) return;
    try {
      ac = ac || new AudioContext();
      if (playing) { try { playing.stop(); } catch { /* done */ } }
      const a = k < 0 ? 0 : cur.slices[k], b = k < 0 ? heard.length : cur.slices[k + 1];
      const buf = ac.createBuffer(1, b - a, cur.rate);
      buf.copyToChannel(heard.subarray(a, b), 0);
      const src = ac.createBufferSource();
      src.buffer = buf; src.connect(ac.destination); src.start();
      playing = src;
    } catch (e) { say("Anhören geht hier nicht: " + (e && e.message || e), true); }
  }

  /* ---------------------------------------------------------------- onto the FM-1 (or the emulator) */
  /* banks [{name, bank}] onto the device beside what is there (the same name replaced); quiet: no list after */
  let chain = Promise.resolve();
  const inTurn = (f) => { const p = chain.then(f, f); chain = p.catch(() => {}); return p; };   /* (two at once took each other's answers) */
  const put = (...a) => inTurn(() => putNow(...a));
  /* items into zones (each its banks), names in drop taken out, the first one where `at` was: { touched zones, left out } */
  function fit(zones, items, drop, at) {
    const names = new Set([...items.map((it) => it.name), ...(drop || [])]), touched = new Set(), left = [];
    let spot = null;
    if (at) zones.forEach((list, z) => { const i = list.findIndex((one) => VOX.readBank(one).name === at); if (i >= 0) spot = [z, i]; });
    zones.forEach((list, z) => { for (let i = list.length - 1; i >= 0; i--) if (names.has(VOX.readBank(list[i]).name)) { list.splice(i, 1); touched.add(z); } });
    for (const it of [...items].sort((x, y) => y.bank.length - x.bank.length)) {   /* (the largest first: they pack better) */
      if (spot && zones[spot[0]].length < VOX.MAX_ZONE && VOX.bankBytes([...zones[spot[0]], it.bank]) <= VOX.ZONE_CAP[spot[0]]) {
        zones[spot[0]].splice(spot[1], 0, it.bank); touched.add(spot[0]); spot = null; continue;
      }
      const z = zones.findIndex((list, i) => list.length < VOX.MAX_ZONE && VOX.bankBytes([...list, it.bank]) <= VOX.ZONE_CAP[i]);
      if (z < 0) { left.push(it.name); continue; }
      zones[z].push(it.bank);
      touched.add(z);
    }
    return { touched, left };
  }
  async function putNow(where, many, quiet, drop, at) {   /* (drop: names taken off the device as well; at: the name whose place the first one takes) */
    const items = many || (bank ? [{ name: cur.name, bank }] : []);
    if (!items.length && !(drop && drop.length)) return false;
    const L = links[where], bar = $("vxBar");
    if (!L) return false;
    busy(true);
    try {
      say("Frage das Gerät …");
      const inf = await L.info();
      if (inf.playing) throw new Error("Erst STOP drücken (PLAY aus), dann noch einmal.");
      const zones = [];
      for (let z = 0; z < inf.zones.length; z++)
        zones.push(inf.zones[z].n ? await L.readZone(z, inf.zones[z].size, (p) => { bar.style.width = (p * 30).toFixed(0) + "%"; say("Lese, was schon drauf ist … " + Math.round(p * 100) + " %"); }) : []);
      const { touched, left } = fit(zones, items, drop, at);
      if (items.length && left.length === items.length)
        throw new Error("Kein Platz mehr: beide Speicherplätze sind voll (je 4 Samples, 140 und 92 KB). Lösche oben eins.");
      const zs = [...touched].sort();
      for (let j = 0; j < zs.length; j++)
        await L.writeZone(zs[j], zones[zs[j]], (p) => { bar.style.width = (30 + (j + p) / zs.length * 70).toFixed(0) + "%"; say("Schreibe … " + Math.round((j + p) / zs.length * 100) + " %"); });
      bar.style.width = "100%";
      const done = items.map((it) => it.name).filter((n) => !left.includes(n));
      if (done.length) say((done.length === 1 ? `${done[0]} ist drauf.` : `${done.join(", ")} sind drauf.`) +
          (left.length ? ` Kein Platz mehr für ${left.join(", ")}: oben etwas löschen.` : "") +
          " Am FM-1: HOME bis zum Tab VOICE, ALGORITHM wählt die Stimme, PLAY: sie läuft im Takt mit, die 16 weißen Tasten springen auf einen Slice.", !!left.length);
      if (where === "emu") try { node.port.postMessage({ type: "app", part: "data", flush: 1 }); } catch { /* its own look every 2 s then */ }   /* (kept at once: a page loaded again right after lost it) */
      if (!quiet) await listNow(where);
      return true;
    } catch (e) {
      say("Nicht geladen: " + (e && e.message || e), true);
      return false;
    } finally {
      busy(false);
      setTimeout(() => { bar.style.width = "0"; }, 1500);
    }
  }

  /* ---------------------------------------------------------------- the voices that come with the page */
  const PRE = (typeof VOX_PRESETS !== "undefined" ? VOX_PRESETS : []).map((p) => {
    const bin = atob(p.b64), b = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    return { name: p.name, bank: b };
  });
  /* ---------------------------------------------------------------- your vocals: what is on the emulator or the FM-1, each
   * one heard, replaced or deleted. While the emulator is off the page keeps the set and what is still to do (SET.drop,
   * SET.todo), and does it as the emulator starts */
  const SET_KEY = "vx.set", OLD_PRE = ["GAME OVER", "EXTA SI NO", "EYH EYHA", "BREAK DOWN"];   /* (the vocals that came with the page before) */
  const b64 = (u) => { let t = ""; for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(t); };
  const un64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
  let SET = null, view = "emu", working = false;
  const shown = { emu: null, usb: null };        /* the rows as last read: [{ name, bank, voice }] */
  function setLoad() {
    try { const o = JSON.parse(localStorage.getItem(SET_KEY)); if (o && o.items) SET = { items: o.items.map((x) => ({ name: x.name, bank: un64(x.b), voice: true })), drop: o.drop || [], todo: !!o.todo }; } catch (e) { /* none kept */ }
    if (SET) return;
    let seen = false;
    try { seen = localStorage.getItem("vx.pre.auto3") === "1"; } catch (e) {}
    SET = seen ? { items: null, drop: [], todo: false } : { items: PRE.map((p) => ({ ...p, voice: true })), drop: [...OLD_PRE], todo: true };
  }
  function setSave() { try { localStorage.setItem(SET_KEY, JSON.stringify({ items: SET.items.map((x) => ({ name: x.name, b: b64(x.bank) })), drop: SET.drop, todo: SET.todo })); } catch (e) { /* until the page is closed */ } }
  const linked = () => !!links[view];
  const rows = () => (view === "emu" && !linked() ? SET.items : shown[view]);
  function busy(on) {
    working = on;
    $("vxEmu").disabled = on || !emuOk || !bank;
    $("vxUsb").disabled = on || !bank;
    $("vxBoard").querySelectorAll("button").forEach((b) => { b.disabled = on; });
    $("vxBoard").classList.toggle("busy", on);
  }
  const btn = (text, cls, f, label) => { const b = document.createElement("button"); b.type = "button"; b.className = cls || ""; b.textContent = text; if (label) b.setAttribute("aria-label", label); b.addEventListener("click", () => f(b)); return b; };
  const para = (text) => { const p = document.createElement("p"); p.className = "vxsub"; p.textContent = text; return p; };
  function board() {
    const box = $("vxRows"), foot = $("vxFoot"), list = rows();
    for (const k of ["emu", "usb"]) $("vxView_" + k).setAttribute("aria-pressed", view === k ? "true" : "false");
    box.textContent = ""; foot.textContent = "";
    if (!list) {
      if (view === "usb") { box.append(para("Das FM-1 per USB anschließen (Chrome oder Edge am Computer), dann verbinden.")); foot.append(btn("Mit dem FM-1 verbinden", "go", async () => { if (links.usb || await usb()) list_("usb"); })); }
      else box.append(para("Emulator oben einschalten, dann stehen hier deine Vocals."));
      return;
    }
    for (const x of list) {
      const v = VOX.readBank(x.bank), row = document.createElement("div"), name = document.createElement("b"), info = document.createElement("span"), acts = document.createElement("div");
      row.className = "vxv"; row.dataset.name = x.name; info.className = "dim"; acts.className = "vxacts"; name.textContent = x.name;
      info.textContent = `${fmtS(v.pcm.length / v.rate)} · ` + (v.voice ? `${v.bpm.toFixed(1)} BPM · ${v.bars} ${v.bars > 1 ? "Takte" : "Takt"}` : "Break");
      if (v.voice) acts.append(btn("Anhören", "", () => open(x), x.name + " anhören"), btn("Ersetzen", "", () => pick(x.name), x.name + " ersetzen"));
      acts.append(btn("Löschen", "del", (b) => {
        if (!b.dataset.armed) { b.dataset.armed = "1"; b.textContent = "Sicher?"; setTimeout(() => { if (b.isConnected && !working) { delete b.dataset.armed; b.textContent = "Löschen"; } }, 4000); return; }
        remove(x.name);
      }, x.name + " löschen"));
      row.append(name, info, acts); box.append(row);
    }
    lit();
    if (!list.length) box.append(para("Keine Vocals drauf. Füge eigene hinzu oder hol die mitgelieferten zurück."));
    const room = VOX.ZONE_CAP[0] + VOX.ZONE_CAP[1], used = list.reduce((n, x) => n + x.bank.length, 0);
    if (list.length < 8) foot.append(btn("Vocal hinzufügen", "go", () => pick(null)));
    const eq = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
    const gone = PRE.filter((p) => !list.some((x) => x.name === p.name && eq(x.bank, p.bank)));   /* (deleted, or another one in its place) */
    if (gone.length) foot.append(btn(gone.length === PRE.length && !list.length ? "Mitgelieferte laden" : "Mitgelieferte zurückholen", "", () => change(gone, [], null, "Die mitgelieferten Vocals sind wieder da.")));
    const n = document.createElement("span"); n.className = "vxroom"; n.textContent = `${list.length} von 8 Samples · ${Math.round(used / 1024)} von ${Math.round(room / 1024)} KB`; foot.append(n);
  }
  function open(x, still) {                      /* (still: not played, as the page opens) into the window: heard, its markers movable, sent like any other */
    const v = VOX.readBank(x.bank);
    cur = { name: v.name, pcm: v.pcm, rate: v.rate, slices: v.slices.slice(), seconds: v.pcm.length / v.rate, cut: false, src: null,
            bpm: v.bpm, steps: v.steps ? v.steps.slice() : null, sure: 1 };
    fx = { ...VOXFX.NONE };
    if (!cur.steps) restep();
    $("vxName").value = v.name;
    sel = 0;
    rebuild();
    bank = x.bank;                               /* (unchanged: sent as it is, not coded twice) */
    heard = v.pcm;
    say(x.name + (still ? " liegt offen: Felder antippen, Effekte probieren oder ein eigenes Sample wählen." : ": die 16 Felder spielen die Slices. Ziehst du eine Linie, wird es neu geschnitten."));
    lit();
    if (!still) hear(-1);
  }
  const lit = () => { for (const r of $("vxRows").children) r.classList.toggle("open", !!cur && r.dataset.name === cur.name); };
  /* these in, those out, where the board looks: on the device, or kept for the emulator's start */
  async function change(items, drop, at, words) {
    const where = view;
    if (links[where]) {
      if (!await put(where, items, false, drop, at)) return false;
    } else if (where === "emu" && SET.items) {
      const out = new Set([...drop, ...items.map((x) => x.name)]);
      const i = at ? SET.items.findIndex((x) => x.name === at) : -1, keep = SET.items.filter((x) => !out.has(x.name)), add = items.map((x) => ({ ...x, voice: true }));
      if (keep.length + add.length > 8 || [...keep, ...add].reduce((n, x) => n + x.bank.length, 0) > VOX.ZONE_CAP[0] + VOX.ZONE_CAP[1]) { say("Kein Platz mehr: beide Speicherplätze sind voll (je 4 Samples, 140 und 92 KB). Lösche oben eins.", true); return false; }
      if (i >= 0) keep.splice(Math.min(i, keep.length), 0, ...add); else keep.push(...add);
      SET.items = keep; SET.todo = true;
      SET.drop = [...new Set([...SET.drop, ...drop])].filter((n) => !keep.some((x) => x.name === n));
      setSave(); board();
      words += " Der Emulator übernimmt es beim Einschalten.";
    } else return false;
    say(words);
    return true;
  }
  const remove = (name) => change([], [name], null, name + " gelöscht.");
  /* a file in place of one (or beside them): cut as ever, on the device at once; the window below still changes it */
  let swap = null;
  function pick(name) { swap = name || ""; $("vxFile").click(); }
  async function picked(file) {
    const old = swap; swap = null;
    if (!await load(file) || old === null || !bank) return;
    const taken = new Set((rows() || []).map((x) => x.name).filter((n) => n !== old));
    let n = cur.name;
    for (let k = 2; taken.has(n); k++) n = cur.name.slice(0, 11 - String(k).length) + k;
    if (n !== cur.name) { $("vxName").value = n; rebuild(); }
    const unsure = cur.sure < 0.25 ? " Tempo unsicher: unten mit „Mit Klick anhören“ prüfen, dann noch einmal laden." : " Schnitt und Tempo kannst du unten ändern und noch einmal laden.";
    await change([{ name: n, bank }], old ? [old] : [], old || null, (old && old !== n ? `${old} durch ${n} ersetzt.` : old ? `${n} ersetzt.` : `${n} hinzugefügt.`) + unsure);
  }
  /* the emulator's start: what is still to do for it, then what it holds */
  let autoT = null, laid = false;
  /* before the emulator starts (its data area as kept, or none): what is still to do for it, laid down with it. Written
   * over SysEx after the start it took 20 s and waited for STOP: PLAY pressed first, VOICE stayed empty (23 Dec 2026) */
  function beforeEmu(kept) {
    laid = false;
    if (!SET.todo || !SET.items) return [];
    try {
      const zones = VOX.zonesOf(kept), { touched, left } = fit(zones, SET.items, SET.drop);
      if (left.length) return [];                /* (no room: the way over SysEx says so) */
      laid = true;
      return [...touched].map((z) => VOX.zonePut(zones[z], z));
    } catch (e) { return []; }
  }
  function autoLoad(tries) {
    clearTimeout(autoT);
    if (!links.emu || tries > 12) return;
    autoT = setTimeout(async () => {
      try {
        const inf = await inTurn(() => links.emu.info());
        if (SET.todo) {
          const first = SET.drop.includes(OLD_PRE[0]);
          if (laid && inf.zones.reduce((n, z) => n + z.n, 0) >= SET.items.length) laid = false;   /* (there since the start) */
          else {
            if (inf.playing) return autoLoad(tries + 1);
            if (!await put("emu", SET.items, true, SET.drop)) return autoLoad(tries + 1);
          }
          SET.todo = false; SET.drop = []; setSave();
          try { localStorage.setItem("vx.pre.auto3", "1"); } catch (e) {}
          say(first ? "Die Vocals sind im Emulator. HOME bis zum Tab VOICE, PLAY drücken." : "Deine Vocals sind im Emulator. HOME bis zum Tab VOICE, PLAY drücken.");
        }
        await list_("emu");
      } catch (e) { autoLoad(tries + 1); }
    }, tries ? 3000 : laid ? 500 : 4500);
  }
  const list_ = (where) => inTurn(() => listNow(where));
  async function listNow(where) {                /* what the device holds of yours */
    const L = links[where];
    if (!L) return;
    if (!shown[where] && view === where) { $("vxRows").textContent = ""; $("vxRows").append(para("Lese die Liste …")); $("vxFoot").textContent = ""; }
    try {
      const inf = await L.info(), out = [];
      for (let z = 0; z < inf.zones.length; z++) {
        if (!inf.zones[z].n) continue;
        for (const one of await L.readZone(z, inf.zones[z].size)) { const v = VOX.readBank(one); out.push({ name: v.name, bank: one, voice: v.voice }); }
      }
      shown[where] = out;
      if (where === "emu" && !SET.todo) { SET.items = out.filter((x) => x.voice); setSave(); }
    } catch (e) {
      say("Liste nicht gelesen: " + (e && e.message || e), true);
    }
    board();
  }
  async function usb() {
    try {
      midi = midi || await navigator.requestMIDIAccess({ sysex: true });
    } catch (e) {
      say("Kein MIDI mit SysEx hier: Chrome oder Edge nehmen und erlauben.", true); return null;
    }
    const outs = [...midi.outputs.values()].filter((o) => o.state !== "disconnected");
    midiOut = outs.find((o) => /FM-1|WASP/i.test(o.name)) || null;
    if (!midiOut) { say("Kein FM-1 gefunden: per USB anschließen und WASP CHOPPER starten.", true); return null; }
    const L = VOX.link((b) => { window.LIVE?.quiet(1500); midiOut.send(b); });   /* (the live screen's stream waits meanwhile) */
    midi.inputs.forEach((i) => { if (/FM-1|WASP/i.test(i.name)) i.onmidimessage = (e) => L.reply(e.data); });
    links.usb = L;
    return L;
  }

  /* ---------------------------------------------------------------- the panel */
  function init() {
    if (!$("vxScope")) return;
    $("vxFile").addEventListener("change", (e) => { if (e.target.files[0]) picked(e.target.files[0]); e.target.value = ""; });
    $("vxPick").addEventListener("click", () => { swap = null; $("vxFile").click(); });
    for (const k of ["emu", "usb"]) $("vxView_" + k).addEventListener("click", () => { view = k; board(); });
    $("vxMode").addEventListener("change", () => { if (cur) { sel = 0; recut(); } });
    $("vxBpm").addEventListener("change", () => setBpm(parseFloat($("vxBpm").value.replace(",", "."))));
    $("vxHalf").addEventListener("click", () => cur && setBpm(cur.bpm / 2));
    $("vxDouble").addEventListener("click", () => cur && setBpm(cur.bpm * 2));
    $("vxTap").addEventListener("click", tap);
    $("vxClick").addEventListener("click", hearClick);
    $("vxName").addEventListener("change", () => { $("vxName").value = VOX.cleanName($("vxName").value); if (cur) rebuild(); });
    $("vxAll").addEventListener("click", () => hear(-1));
    $("vxEmu").addEventListener("click", () => { view = "emu"; put("emu"); });
    $("vxUsb").addEventListener("click", async () => { if (links.usb || await usb()) { view = "usb"; put("usb"); } });
    setLoad();
    board();
    fxInit();
    scopeInput();
    draw();
    if (SET.items && SET.items[0]) open(SET.items[0], true);   /* (the bench not empty) */
  }
  return {
    init,
    /* the emulator switched on: send(bytes) writes a SysEx frame into it; ok: its firmware takes them */
    beforeEmu,
    attachEmu(send, ok) {
      emuOk = !!ok;
      links.emu = ok ? VOX.link(send) : null;
      $("vxEmu").disabled = !emuOk || !bank;
      if (ok) autoLoad(0);
      $("vxEmuNote").textContent = ok ? "" : "Der Emulator läuft mit einer Firmware ohne Sample-Speicher.";
    },
    fromEmu(bytes) { if (links.emu) links.emu.reply(bytes); },
  };
})();
