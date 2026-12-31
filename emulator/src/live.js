/* WASP CHOPPER: the FM-1's screen live on the page (section #bildschirm), over USB: as large as the window goes, saved as a
 * picture, the panel played from here. The firmware sends it (fm1-base's device/mirror.c, fm1.toml mirror = true); the decoder
 * is fm1-base's own (web/mirror/index.html, MPL-2.0, Copyright (C) 2026 Charles Vestal), unchanged between the marks.
 * window.LIVE.quiet(ms): the stream stops while the page talks to the FM-1 itself (samples, backup) and comes back after */
window.LIVE = (() => {
  // --- decoder: begin
  // the mirror's frames (fm1-base device/mirror.c): F0 pack7(00 59 cmd len24 body ~sum8(body)) F7.
  const MR_REQ = 0x50, MR_RECT = 0x51, MR_FILL = 0x52, MR_INPUT = 0x53, MR_REMOTE = 0x54;
  function mrPack7(bytes) {
    const out = [];
    let acc = 0, nb = 0;
    for (const b of bytes) {
      acc |= b << nb; nb += 8;
      while (nb >= 7) { out.push(acc & 0x7F); acc >>= 7; nb -= 7; }
    }
    if (nb) out.push(acc & 0x7F);
    return out;
  }
  function mrUnpack7(src) {
    const out = [];
    let acc = 0, nb = 0;
    for (const b of src) {
      acc |= (b & 0x7F) << nb; nb += 7;
      if (nb >= 8) { out.push(acc & 0xFF); acc >>= 8; nb -= 8; }
    }
    return out;
  }
  // a request to the FM-1: 0 off, 1 on (also the keep-alive), 2 refresh
  function mrRequest(op) {
    return Uint8Array.from([0xF0, ...mrPack7([0x00, 0x59, MR_REQ, 1, 0, 0, op, ~op & 0xFF]), 0xF7]);
  }
  // the remote (mirror version 2): seq, op (1 button, 2 key, 3 turn, 4 MASTER, 0 let go), a, b; answered with seq, op, done
  function mrRemote(seq, op, a = 0, b = 0) {
    const body = [seq & 255, op & 255, a & 255, b & 255, 0], sum = body.reduce((x, v) => x + v, 0);
    return Uint8Array.from([0xF0, ...mrPack7([0x00, 0x59, MR_REMOTE, 5, 0, 0, ...body, ~sum & 0xFF]), 0xF7]);
  }
  const mrHash = (c) => (Math.imul(c, 40503) >>> 10) & 63;
  // on: { rect(x, y, w, h), input(state), hello(info), gap() }; screen: 240 x 240 RGB565
  function createMirror(on = {}) {
    const screen = new Uint16Array(240 * 240);
    const stats = { bytes: 0, frames: 0, rects: 0, fills: 0, inputs: 0, bad: 0, gaps: 0 };
    let buf = [], inSx = false, seq = -1;
    function rect(b) {
      const x = b[0], y = b[1], w = b[2], h = b[3], total = w * h, cache = new Uint16Array(64);
      let i = 5, p = 0, cur = 0;
      if (!w || !h || x + w > 240 || y + h > 240) return false;
      const put = (c, n) => {
        if (p + n > total) return false;
        for (let k = 0; k < n; k++, p++) screen[(y + (p / w | 0)) * 240 + x + p % w] = c;
        return true;
      };
      while (i < b.length) {
        const op = b[i++];
        if (op < 0x80) { if (!put(cur, op + 1)) return false; }
        else if (op < 0xC0) { cur = cache[op & 63]; if (!put(cur, 1)) return false; }
        else {
          if (i + 2 > b.length) return false;
          cur = b[i] << 8 | b[i + 1]; i += 2;
          cache[mrHash(cur)] = cur;
          if (!put(cur, (op & 63) + 1)) return false;
        }
      }
      return p === total;
    }
    function frame(raw) {
      const m = mrUnpack7(raw);
      if (m.length < 7 || m[0] !== 0 || m[1] !== 0x59) return;          // not the mirror's
      const n = m[3] | m[4] << 8 | m[5] << 16;
      let sum = 0;
      for (let i = 6; i < 6 + n; i++) sum += m[i];
      if (n + 7 !== m.length || (~sum & 0xFF) !== m[6 + n]) { stats.bad++; return; }
      const cmd = m[2], b = m.slice(6, 6 + n);
      stats.frames++;
      if (cmd === MR_RECT || cmd === MR_FILL) {
        if (seq >= 0 && b[4] !== seq) { stats.gaps++; on.gap?.(); }
        seq = (b[4] + 1) & 255;
      }
      if (cmd === MR_RECT) {
        if (!rect(b)) { stats.bad++; on.gap?.(); }
        stats.rects++;
        on.rect?.(b[0], b[1], b[2], b[3]);
      } else if (cmd === MR_FILL && n >= 7) {
        const c = b[5] << 8 | b[6], x = b[0], y = b[1], w = b[2], h = b[3];
        for (let j = y; j < Math.min(240, y + h); j++) screen.fill(c, j * 240 + x, j * 240 + Math.min(240, x + w));
        stats.fills++;
        on.rect?.(x, y, w, h);
      } else if (cmd === MR_INPUT && n >= 21) {
        const u32 = (o) => (b[o] | b[o + 1] << 8 | b[o + 2] << 16 | b[o + 3] << 24) >>> 0;
        const lit = b[15] | b[16] << 8;
        stats.inputs++;
        on.input?.({ buttons: b[0] | b[1] << 8, keys: u32(2), enc: Array.from(b.slice(6, 13), (v) => (v << 24) >> 24),
                     master: b[13] | b[14] << 8, litButtons: lit & 0x7FFF, playRed: !!(lit & 0x8000), litKeys: u32(17),
                     dimButtons: n >= 27 ? b[21] | b[22] << 8 : 0, dimKeys: n >= 27 ? u32(23) : 0 });   // (version 4)
      } else if (cmd === MR_REQ && n >= 4) {
        on.hello?.({ version: b[0], on: !!b[1], w: b[2] + 1, h: b[3] + 1 });
      } else if (cmd === MR_REMOTE && n >= 3) {
        on.remote?.({ seq: b[0], op: b[1], ok: !!b[2] });
      }
    }
    function feed(data) {
      for (const v of data) {
        stats.bytes++;
        if (v === 0xF0) { inSx = true; buf = []; }
        else if (!inSx || v >= 0xF8) continue;                          // (real-time bytes may come inside a SysEx)
        else if (v === 0xF7) { inSx = false; frame(buf); }
        else if (v & 0x80) inSx = false;                                // a status byte: that SysEx is cut
        else buf.push(v);
      }
    }
    return { feed, screen, stats, resync() { seq = -1; } };
  }
  // --- decoder: end
  const $ = (id) => document.getElementById(id), L = (de, en) => (window.WASP_LANG === "en" ? en : de), now = () => performance.now();
  const stage = $("lvStage"), dev = $("lvDev"), cv = $("lvBild"), g = cv.getContext("2d"), still = matchMedia("(prefers-reduced-motion: reduce)");
  let access = null, input = null, output = null, want = false, seen = false, heard = 0, until = 0, held = false, beat = 0, last = null;

  /* ---- the picture: the FM-1's, or the wasp waiting for it */
  const img = g.createImageData(240, 240), px = new Uint32Array(img.data.buffer).fill(0xFF000000);
  const R5 = Array.from({ length: 32 }, (_, i) => Math.round(i * 255 / 31)), G6 = Array.from({ length: 64 }, (_, i) => Math.round(i * 255 / 63));
  let due = false;
  const mirror = createMirror({
    rect(x, y, w, h) {
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const v = mirror.screen[j * 240 + i]; px[j * 240 + i] = (0xFF000000 | R5[v & 31] << 16 | G6[v >> 5 & 63] << 8 | R5[v >> 11]) >>> 0; }
      if (!seen) { seen = true; ready(); }
      if (!due) { due = true; requestAnimationFrame(() => { due = false; if (seen) g.putImageData(img, 0, 0); }); }
    },
    input: (s) => panelShows(s), remote: (r) => answered(r), gap: () => refresh(),
  });
  const wasp = new Image();
  wasp.src = "lib/icons/app-180.png";
  let wx = 34, wy = 20, dx = 1, dy = 1, near = false;
  function idle() {                              /* the head is 78 x 70 in its 90 x 90 grid, 6 and 10 from the edge */
    if (seen) return;
    g.fillStyle = "#000"; g.fillRect(0, 0, 240, 240);
    g.imageSmoothingEnabled = false;
    if (wasp.complete && wasp.naturalWidth) g.drawImage(wasp, 0, 0, 180, 180, still.matches ? 75 : wx, still.matches ? 50 : wy, 90, 90);
    g.fillStyle = "#fbd200"; g.textAlign = "center"; g.font = '16px "Wasp Pixel", monospace';
    g.fillText(L("KEIN SIGNAL", "NO SIGNAL"), 120, 228);
  }
  setInterval(() => {
    if (seen || !near || still.matches || document.hidden) return;
    wx += dx; wy += dy;
    if (wx < -5 || wx > 155) dx = -dx;
    if (wy < -9 || wy > 128) dy = -dy;
    idle();
  }, 40);
  new IntersectionObserver((e) => { near = e.at(-1).isIntersecting; if (near) idle(); }).observe(stage);
  wasp.onload = idle; document.fonts?.ready.then(idle);

  /* ---- the words and the buttons */
  function say(de, en, kind = "") { last = [de, en]; const s = $("lvStatus"), t = L(de, en); if (s.textContent !== t) s.textContent = t; s.className = "lv-status " + kind; }
  function ready() {
    for (const id of ["lvVoll", "lvFern", "lvFoto"]) $(id).disabled = !seen;
    $("lvAn").textContent = want ? L("Trennen", "Disconnect") : L("Verbinden", "Connect");
    $("lvAn").classList.toggle("go", !want);
  }
  function dark() { seen = false; ready(); if (fern) remote(false); if (full()) voll(false); idle(); }

  /* ---- the link */
  const plugged = (m) => [...m.values()].filter((p) => p.state !== "disconnected");
  const mine = (p) => /WASP|FM-?1/i.test(p.name || "") && !/^ota|bluetooth/i.test(p.name || "");   /* (never the update loader) */
  const ask = (op) => { try { output?.send(mrRequest(op)); } catch { /* unplugged: the state change says so */ } };
  let asked = 0;
  function refresh() { const t = now(); if (held || t - asked < 1000) return; asked = t; mirror.resync(); ask(2); }
  const feed = (e) => { heard = now(); if (want && !held) mirror.feed(e.data); };
  function attach() {
    const ins = plugged(access.inputs).filter(mine).sort((a, b) => /WASP/i.test(b.name) - /WASP/i.test(a.name)), i = ins[0] || null;
    const outs = plugged(access.outputs).filter(mine), o = i && (outs.find((p) => p.name === i.name) || outs[0]) || null;
    if (i && i === input && o === output) return;
    const had = !!output;
    input?.removeEventListener("midimessage", feed);
    input = i; output = o;
    rstop();
    if (!i || !o) {
      if (seen) dark();
      say(...(had ? ["Abgesteckt. Das Bild kommt wieder, sobald das FM-1 angeschlossen ist.", "Unplugged. The picture comes back as soon as the FM-1 is connected."]
        : ["Kein FM-1 gefunden. Datenkabel prüfen und das FM-1 einschalten, dann kommt das Bild von selbst.", "No FM-1 found. Check the data cable and switch the FM-1 on, the picture then comes by itself."]), "wait");
      return;
    }
    input.addEventListener("midimessage", feed);
    Promise.resolve(input.open?.()).catch(() => {});
    heard = now(); asked = 0;
    say("Frage nach dem Bild …", "Asking for the picture …", "wait");
    refresh();
  }
  async function connect() {
    if (!navigator.requestMIDIAccess) { say("Dieser Browser kann das nicht. Am Computer Chrome oder Edge nehmen, auf iPad und iPhone die App MIDIWeb Browser.", "This browser cannot do it. Use Chrome or Edge on a computer, the app MIDIWeb Browser on an iPad or iPhone.", "bad"); return; }
    say("Suche dein FM-1 …", "Looking for your FM-1 …", "wait");
    try { access = access || await navigator.requestMIDIAccess({ sysex: true }); } catch { say("MIDI wurde nicht erlaubt. Links in der Adresszeile MIDI erlauben und noch einmal verbinden.", "MIDI was not allowed. Allow MIDI at the left of the address bar and connect again.", "bad"); return; }
    access.onstatechange = () => { if (want) attach(); };
    want = true; held = false; until = 0;
    ready();
    attach();
  }
  function stop(de = "Nicht verbunden.", en = "Not connected.") {
    if (!want) return;
    if (fern) remote(false);
    ask(0);
    input?.removeEventListener("midimessage", feed);
    want = held = false; input = output = null;
    dark();
    say(de, en);
  }
  function quiet(ms) {
    if (!want || !output) return;
    until = now() + ms;
    if (held) return;
    rstop();
    ask(0);
    held = true;
    say("Kurz angehalten, solange die Seite Daten mit dem FM-1 austauscht.", "Paused while the page exchanges data with the FM-1.", "wait");
  }
  setInterval(() => {                            /* (the FM-1 stops by itself 6 s after the last request) */
    if (!want || !output) return;
    if (held) { if (now() < until) return; held = false; heard = now(); asked = 0; refresh(); return; }
    if (now() - heard > 4000) { asked = 0; refresh(); say("Das FM-1 antwortet nicht. Läuft WASP CHOPPER darauf?", "The FM-1 does not answer. Is WASP CHOPPER running on it?", "bad"); return; }
    if (seen) say("Live vom FM-1.", "Live from the FM-1.", "ok");
    if (++beat % 2) ask(1);
  }, 1000);

  /* ---- the panel played from here: one request at a time, each answered */
  let fern = false, panel = null, lay = null, seq = 0, rq = [], out = null, vol = 2048;
  function rsend(op, a = 0, b = 0) {
    if (!want || !output || held) return;
    const l = rq.at(-1);
    if (op === 3 && l?.[0] === 3 && l[1] === a) l[2] = Math.max(-120, Math.min(120, l[2] + b));   /* (turns wait together) */
    else if (op === 4 && l?.[0] === 4) rq[rq.length - 1] = [op, a, b];
    else rq.push([op, a, b]);
    pump();
  }
  function pump() {
    if (out || !rq.length) return;
    seq = seq + 1 & 255;
    out = { seq, msg: mrRemote(seq, ...rq.shift()), n: 0, t: 0 };
    again();
  }
  function again() {
    if (!out) return;
    if (out.n++ >= 5) { rstop(); say("Das FM-1 nimmt gerade keine Tasten an.", "The FM-1 takes no buttons right now.", "bad"); return; }
    try { output?.send(out.msg); } catch { /* unplugged */ }
    out.t = setTimeout(again, 300);              /* (the same number again: the FM-1 does it once) */
  }
  function answered(r) { if (!out || r.seq !== out.seq) return; clearTimeout(out.t); out = null; if (!r.ok) rq = []; pump(); }
  function rstop() { clearTimeout(out?.t); out = null; rq = []; }
  function letGo() { rstop(); seq = seq + 1 & 255; try { output?.send(mrRemote(seq, 0)); } catch { /* unplugged: it lets go by itself */ } }
  function panelShows(s) {
    if (!panel || !fern) return;
    panel.lights(s.litButtons, s.litKeys, s.dimButtons, s.dimKeys);
    panel.buttons.forEach((b, i) => b.g.classList.toggle("held", !!(s.buttons >> i & 1)));
    panel.keys.forEach((k, i) => k.g.classList.toggle("held", !!(s.keys >>> i & 1)));
    s.enc.forEach((n, r) => { if (n) spin(panel.byRole[r], n); });
    vol = s.master; spin(panel.knobs.MASTER, 0);
  }
  function spin(k, n) { k.angle = k.role === "master" ? -135 + 270 * Math.min(1, Math.sqrt(vol / 4096)) : (k.angle + n * 18) % 360; k.ind.setAttribute("transform", `rotate(${k.angle} ${k.x} ${k.y})`); }
  function turn(k, n) {
    if (k.role !== "master") { rsend(3, k.role, n); return; }
    const p = Math.max(0, Math.min(1, Math.sqrt(vol / 4096) + n / 64));
    vol = Math.round(p * p * 4096); spin(k, 0);
    rsend(4, vol & 255, vol >> 8);
  }
  function build() {                             /* the emulator's drawing and its way to be touched, once more */
    panel = fm1Panel($("lvPanel"));
    const box = $("lvHits"), hold = (c, op, id) => {
      hit(c, box, { role: "button", "aria-label": c.name });
      let t0 = 0, down = false;
      const press = () => { if (down) return; down = true; t0 = now(); rsend(op, id, 1); };
      const free = () => { if (!down) return; down = false; setTimeout(() => { if (!down) rsend(op, id, 0); }, Math.max(0, 60 - (now() - t0))); };   /* (a quick tap must not fall between two reads) */
      c.hit.addEventListener("contextmenu", (e) => e.preventDefault());
      c.hit.addEventListener("pointerdown", (e) => { e.preventDefault(); c.hit.setPointerCapture(e.pointerId); press(); });
      for (const n of ["pointerup", "pointercancel", "lostpointercapture", "blur"]) c.hit.addEventListener(n, free);
      c.hit.addEventListener("keydown", (e) => { if (e.key !== " " && e.key !== "Enter") return; e.preventDefault(); e.stopPropagation(); press(); });
      c.hit.addEventListener("keyup", (e) => { e.stopPropagation(); free(); });
    };
    for (const k of Object.values(panel.knobs)) {
      hit(k, box, { role: "button", "aria-label": k.name, "aria-description": "Turn it with the arrow keys, Page Up and Page Down for big steps" }, "knob");
      let y = null, acc = 0, wheel = 0;
      k.hit.addEventListener("pointerdown", (e) => { e.preventDefault(); k.hit.setPointerCapture(e.pointerId); y = e.clientY; acc = 0; });
      k.hit.addEventListener("pointermove", (e) => {
        if (y === null) return;
        acc += y - e.clientY; y = e.clientY;
        const st = k.role === "master" ? 3 : 7, n = Math.trunc(acc / st);
        if (n) { acc -= n * st; turn(k, n); }
      });
      for (const n of ["pointerup", "pointercancel"]) k.hit.addEventListener(n, () => { y = null; });
      k.hit.addEventListener("wheel", (e) => { e.preventDefault(); wheel -= e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY; const n = Math.trunc(wheel / 50); if (n) { wheel -= n * 50; turn(k, Math.max(-3, Math.min(3, n))); } }, { passive: false });
      k.hit.addEventListener("keydown", (e) => { const n = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 }[e.key]; if (n) { e.preventDefault(); e.stopPropagation(); turn(k, n); } });
    }
    for (const l of ["OCT-", "OCT+", ...ROW1, ...ROW2]) hold(panel.buttonsByLabel[l], 1, panel.buttonsByLabel[l].bit);
    panel.keys.forEach((k, i) => hold(k, 2, i));
    lay = tallPanel($("lvPanel"), dev, panel.knobs, panel.buttonsByLabel, panel.keys);
  }
  function remote(on) {
    if (fern && !on) letGo();
    fern = on;
    $("bildschirm").classList.toggle("fern", on);
    $("lvFern").setAttribute("aria-pressed", on);
    if (on) { if (!panel) build(); lay(); }
    fit();
    if (on && !full()) $("bildschirm").scrollIntoView();
  }

  /* ---- the size: whole steps of the FM-1's pixels, so that they stay sharp */
  const full = () => stage.classList.contains("voll");
  function fit() {
    const big = full(), w = big ? innerWidth : stage.parentElement.clientWidth, h = big ? innerHeight : 480, r = devicePixelRatio || 1;
    if (fern) { const a = dev.classList.contains("tall") ? 1000 / 1690 : 1000 / 640; dev.style.width = big ? `${Math.floor(Math.min(w, h * a))}px` : ""; return; }
    const s = Math.min(w - (big ? 0 : 28), h) * r / 240;
    dev.style.width = `${240 * (s >= 1 ? Math.floor(s + 0.01) : s) / r}px`;
  }
  let lock = null, native = false, calm = 0;
  function awake() { clearTimeout(calm); stage.classList.remove("ruhig"); calm = setTimeout(() => stage.classList.add("ruhig"), 2500); }
  function voll(on) {
    if (on === full()) return;
    stage.classList.toggle("voll", on);
    document.documentElement.classList.toggle("lv-voll", on);
    if (on) {
      native = false;
      stage.requestFullscreen?.().then(() => { native = true; fit(); }).catch(() => { /* the iPhone: over the page only */ });
      navigator.wakeLock?.request("screen").then((l) => { if (full()) lock = l; else l.release(); }).catch(() => {});
      awake();
    } else {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      lock?.release().catch(() => {}); lock = null;
      clearTimeout(calm);
    }
    if (fern) lay();
    fit();
    $(on ? "lvRaus" : "lvVoll").focus({ preventScroll: true });
  }
  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && native && full()) voll(false); fit(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && full()) voll(false); });
  for (const n of ["pointermove", "pointerdown", "focusin"]) stage.addEventListener(n, () => full() && awake());

  async function photo() {
    const c = document.createElement("canvas"), k = 4;
    c.width = c.height = 240 * k;
    const q = c.getContext("2d"); q.imageSmoothingEnabled = false; q.drawImage(cv, 0, 0, c.width, c.height);
    const b = await new Promise((r) => c.toBlob(r, "image/png")), d = new Date(), z = (v) => String(v).padStart(2, "0");
    const name = `wasp-chopper-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.png`, f = new File([b], name, { type: "image/png" });
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch { /* closed again */ } return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }

  $("lvAn").addEventListener("click", () => (want ? stop() : connect()));
  $("lvVoll").addEventListener("click", () => voll(true));
  $("lvRaus").addEventListener("click", () => voll(false));
  $("lvFern").addEventListener("click", () => remote(!fern));
  $("lvFoto").addEventListener("click", photo);
  addEventListener("resize", () => { if (last) $("lvStatus").textContent = L(...last); ready(); if (fern) lay(); fit(); idle(); });   /* (the language's switch tells by it) */
  addEventListener("pagehide", () => { if (want) { letGo(); ask(0); } });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && want && output && !held) { heard = now(); asked = 0; refresh(); } });
  /* the flasher next door writes the firmware: the stream has to be off before */
  const fl = $("waspFlasher"), hook = () => { for (const id of ["go", "stockgo"]) fl.contentDocument?.getElementById(id)?.addEventListener("click", () => stop("Getrennt, weil der Flasher das FM-1 braucht.", "Disconnected, the flasher needs the FM-1."), true); };
  fl?.addEventListener("load", hook); try { hook(); } catch { /* not there yet */ }
  ready(); fit(); say("Nicht verbunden.", "Not connected.");
  return { quiet, stop, get on() { return want && seen; } };
})();
