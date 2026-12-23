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
      make();
    } catch (e) {
      say("Diese Datei lässt sich nicht lesen (" + (e && e.message || e) + "). WAV, MP3, OGG oder M4A gehen.", true);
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
  function rebuild() {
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
  async function put(where, many, quiet, drop) {   /* (drop: names taken off the device as well) */
    const items = many || (bank ? [{ name: cur.name, bank }] : []);
    if (!items.length) return false;
    const L = links[where], bar = $("vxBar");
    if (!L) return false;
    const btns = [$("vxEmu"), $("vxUsb"), $("vxPreEmu"), $("vxPreUsb")];
    btns.forEach((b) => b && (b.disabled = true));
    try {
      say("Frage das Gerät …");
      const inf = await L.info();
      if (inf.playing) throw new Error("Erst STOP drücken (PLAY aus), dann noch einmal.");
      const zones = [];
      for (let z = 0; z < inf.zones.length; z++)
        zones.push(inf.zones[z].n ? await L.readZone(z, inf.zones[z].size, (p) => { bar.style.width = (p * 30).toFixed(0) + "%"; say("Lese, was schon drauf ist … " + Math.round(p * 100) + " %"); }) : []);
      const names = new Set([...items.map((it) => it.name), ...(drop || [])]);
      const touched = new Set();
      zones.forEach((list, z) => { for (let i = list.length - 1; i >= 0; i--) if (names.has(VOX.readBank(list[i]).name)) { list.splice(i, 1); touched.add(z); } });
      const order = [...items].sort((x, y) => y.bank.length - x.bank.length);   /* (the largest first: they pack better) */
      const left = [];
      for (const it of order) {
        const z = zones.findIndex((list, i) => list.length < VOX.MAX_ZONE && VOX.bankBytes([...list, it.bank]) <= VOX.ZONE_CAP[i]);
        if (z < 0) { left.push(it.name); continue; }
        zones[z].push(it.bank);
        touched.add(z);
      }
      if (left.length === items.length)
        throw new Error("Kein Platz mehr: beide Speicherplätze sind voll (je 4 Samples, 140 und 92 KB). Lösche unten eins.");
      const zs = [...touched].sort();
      for (let j = 0; j < zs.length; j++)
        await L.writeZone(zs[j], zones[zs[j]], (p) => { bar.style.width = (30 + (j + p) / zs.length * 70).toFixed(0) + "%"; say("Schreibe … " + Math.round((j + p) / zs.length * 100) + " %"); });
      bar.style.width = "100%";
      const done = items.map((it) => it.name).filter((n) => !left.includes(n));
      say((done.length === 1 ? `${done[0]} ist drauf.` : `${done.join(", ")} sind drauf.`) +
          (left.length ? ` Kein Platz mehr für ${left.join(", ")}: unten etwas löschen.` : "") +
          " Am FM-1: HOME bis zum Tab VOICE, ALGORITHM wählt die Stimme, PLAY: sie läuft im Takt mit, die 16 weißen Tasten springen auf einen Slice.", !!left.length);
      if (!quiet) await list(where);
      return true;
    } catch (e) {
      say("Nicht geladen: " + (e && e.message || e), true);
      return false;
    } finally {
      $("vxEmu").disabled = !emuOk || !bank;
      $("vxUsb").disabled = !bank;
      if ($("vxPreEmu")) $("vxPreEmu").disabled = !emuOk;
      if ($("vxPreUsb")) $("vxPreUsb").disabled = false;
      setTimeout(() => { bar.style.width = "0"; }, 1500);
    }
  }

  /* ---------------------------------------------------------------- the voices that come with the page */
  const PRE = (typeof VOX_PRESETS !== "undefined" ? VOX_PRESETS : []).map((p) => {
    const bin = atob(p.b64), b = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    return { name: p.name, bank: b };
  });
  function preChips() {
    const box = $("vxPre");
    if (!box || !PRE.length) return;
    box.textContent = "";
    for (const p of PRE) {
      const v = VOX.readBank(p.bank), b = document.createElement("button");
      b.type = "button";
      b.className = "vxchip";
      b.innerHTML = `<b></b><span>${fmtS(v.pcm.length / v.rate)} · ${v.bpm.toFixed(1)} BPM · ${v.bars} ${v.bars > 1 ? "Takte" : "Takt"}</span>`;
      b.querySelector("b").textContent = p.name;
      b.setAttribute("aria-label", p.name + " ins Fenster holen und anhören");
      b.addEventListener("click", () => {      /* into the window: heard, its markers movable, sent like any other */
        cur = { name: v.name, pcm: v.pcm, rate: v.rate, slices: v.slices.slice(), seconds: v.pcm.length / v.rate, cut: false, src: null,
                bpm: v.bpm, steps: v.steps ? v.steps.slice() : null, sure: 1 };
        if (!cur.steps) restep();
        $("vxName").value = v.name;
        sel = 0;
        rebuild();
        bank = p.bank;                          /* (unchanged: sent as it is, not coded twice) */
        heard = v.pcm;
        say(p.name + ": die 16 Felder spielen die Slices. Ziehst du eine Linie, wird es neu geschnitten.");
        hear(-1);
      });
      box.appendChild(b);
    }
  }
  async function hasVoices(L) {
    const inf = await L.info();
    for (let z = 0; z < inf.zones.length; z++) {
      if (!inf.zones[z].n) continue;
      const ones = await L.readZone(z, inf.zones[z].size);
      if (ones.some((one) => VOX.readBank(one).voice)) return { inf, any: true };
    }
    return { inf, any: false };
  }
  /* the voices that came with the page before (taken off as the new ones go in; the player's own stay) */
  const OLD_PRE = ["GAME OVER", "EXTA SI NO", "EYH EYHA", "BREAK DOWN"];
  const AUTO_KEY = "vx.pre.auto3";   /* (a new set: loaded once more) */
  let autoT = null;
  function autoLoad(tries) {           /* the emulator's start: the page's voices in, once (this browser remembers) */
    clearTimeout(autoT);
    let seen = false;
    try { seen = localStorage.getItem(AUTO_KEY) === "1"; } catch (e) {}
    if (seen || !PRE.length || !links.emu || tries > 12) return;
    autoT = setTimeout(async () => {
      try {
        const inf = await links.emu.info();
        if (inf.playing) return autoLoad(tries + 1);
        if (await put("emu", PRE, true, OLD_PRE)) {
          try { localStorage.setItem(AUTO_KEY, "1"); } catch (e) {}
          say((PRE.length === 1 ? "Die mitgelieferte Voice " + PRE[0].name + " ist" : "Die mitgelieferten Voices (" + PRE.map((p) => p.name).join(", ") + ") sind") +
              " im Emulator. HOME bis zum Tab VOICE, PLAY drücken.");
        }
      } catch (e) { autoLoad(tries + 1); }
    }, tries ? 3000 : 4500);
  }
  async function list(where) {          /* what the device holds of yours, each with a delete */
    const L = links[where], box = $("vxList");
    if (!L) return;
    box.textContent = "Lese die Liste …";
    try {
      const inf = await L.info(), rows = [];
      for (let z = 0; z < inf.zones.length; z++) {
        if (!inf.zones[z].n) continue;
        const ones = await L.readZone(z, inf.zones[z].size);
        ones.forEach((one, i) => rows.push({ z, i, ones, b: VOX.readBank(one), size: one.length }));
      }
      box.textContent = "";
      const h = document.createElement("p");
      h.className = "vxsub";
      h.textContent = (where === "emu" ? "Im Emulator" : "Auf dem FM-1") + ": " + (rows.length === 1 ? "1 eigenes Sample" : rows.length ? rows.length + " eigene Samples" : "noch keine eigenen Samples");
      box.appendChild(h);
      for (const r of rows) {
        const li = document.createElement("div");
        li.className = "vxrow";
        li.innerHTML = `<span class="tag ${r.b.voice ? "v" : ""}">${r.b.voice ? "VOICE" : "BREAK"}</span><b></b><span class="dim">${r.b.slices.length - 1} Slices · ${fmtS(r.b.pcm.length / r.b.rate)} · Platz ${r.z + 1}</span>`;
        li.querySelector("b").textContent = r.b.name;
        const del = document.createElement("button");
        del.type = "button"; del.textContent = "Löschen";
        del.setAttribute("aria-label", r.b.name + " löschen");
        del.addEventListener("click", async () => {
          if (!del.dataset.armed) { del.dataset.armed = "1"; del.textContent = "Sicher?"; return; }
          try {
            say("Lösche " + r.b.name + " …");
            const inf2 = await L.info();
            if (inf2.playing) throw new Error("Erst STOP drücken.");
            await L.writeZone(r.z, r.ones.filter((_, k) => k !== r.i));
            say(r.b.name + " gelöscht.");
            await list(where);
          } catch (e) { say("Nicht gelöscht: " + (e && e.message || e), true); }
        });
        li.appendChild(del);
        box.appendChild(li);
      }
    } catch (e) {
      box.textContent = "";
      say("Liste nicht gelesen: " + (e && e.message || e), true);
    }
  }
  async function usb() {
    try {
      midi = midi || await navigator.requestMIDIAccess({ sysex: true });
    } catch (e) {
      say("Kein MIDI mit SysEx hier: Chrome oder Edge nehmen und erlauben.", true); return null;
    }
    const outs = [...midi.outputs.values()].filter((o) => o.state !== "disconnected");
    midiOut = outs.find((o) => /FM-1|LOAF/i.test(o.name)) || null;
    if (!midiOut) { say("Kein FM-1 gefunden: per USB anschließen und WASP CHOPPER starten.", true); return null; }
    const L = VOX.link((b) => midiOut.send(b));
    midi.inputs.forEach((i) => { if (/FM-1|LOAF/i.test(i.name)) i.onmidimessage = (e) => L.reply(e.data); });
    links.usb = L;
    return L;
  }

  /* ---------------------------------------------------------------- the panel */
  function init() {
    if (!$("vxScope")) return;
    $("vxFile").addEventListener("change", (e) => { if (e.target.files[0]) load(e.target.files[0]); e.target.value = ""; });
    $("vxPick").addEventListener("click", () => $("vxFile").click());
    $("vxMode").addEventListener("change", () => { if (cur) { sel = 0; recut(); } });
    $("vxBpm").addEventListener("change", () => setBpm(parseFloat($("vxBpm").value.replace(",", "."))));
    $("vxHalf").addEventListener("click", () => cur && setBpm(cur.bpm / 2));
    $("vxDouble").addEventListener("click", () => cur && setBpm(cur.bpm * 2));
    $("vxTap").addEventListener("click", tap);
    $("vxClick").addEventListener("click", hearClick);
    $("vxName").addEventListener("change", () => { $("vxName").value = VOX.cleanName($("vxName").value); if (cur) rebuild(); });
    $("vxAll").addEventListener("click", () => hear(-1));
    $("vxEmu").addEventListener("click", () => put("emu"));
    $("vxUsb").addEventListener("click", async () => { if (links.usb || await usb()) put("usb"); });
    if ($("vxPreEmu")) $("vxPreEmu").addEventListener("click", () => (emuOk ? put("emu", PRE, false, OLD_PRE) : say("Erst den Emulator einschalten.", true)));
    if ($("vxPreUsb")) $("vxPreUsb").addEventListener("click", async () => { if (links.usb || await usb()) put("usb", PRE, false, OLD_PRE); });
    preChips();
    $("vxListEmu").addEventListener("click", () => (emuOk ? list("emu") : say("Erst den Emulator einschalten.", true)));
    $("vxListUsb").addEventListener("click", async () => { if (links.usb || await usb()) list("usb"); });
    scopeInput();
    draw();
  }
  return {
    init,
    /* the emulator switched on: send(bytes) writes a SysEx frame into it; ok: its firmware takes them */
    attachEmu(send, ok) {
      emuOk = !!ok;
      links.emu = ok ? VOX.link(send) : null;
      $("vxEmu").disabled = !emuOk || !bank;
      if ($("vxPreEmu")) $("vxPreEmu").disabled = !emuOk;
      if (ok) autoLoad(0);
      $("vxEmuNote").textContent = ok ? "" : "Der Emulator läuft mit einer Firmware ohne Sample-Speicher: oben LOAF BREAKER VOX wählen.";
    },
    fromEmu(bytes) { if (links.emu) links.emu.reply(bytes); },
  };
})();
