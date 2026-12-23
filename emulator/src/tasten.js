/* "Halt eine schwarze Taste": the voice's black and white keys played on the page, recorded from the firmware itself
 * (its simulator, AMEN10 135 and REGGAE at 170 BPM): fw/tasten.bin, 13 clips of two bars (IMA ADPCM, 22,050 Hz): the break,
 * the voice alone, then the voice under each black key. The break and the voice run on; a key held takes the voice's
 * place from the next 16th, as on the FM-1 */
const TASTEN = (() => {
  const $ = (id) => document.getElementById(id), RATE = 22050, N = 62259, BYTES = (N + 1) >> 1, S16 = 15 / 170, LOOP = 32 * S16;
  const FX = [["R8", "Roll 1/8", "Wiederholt den Slice in Achteln."], ["R16", "Roll 1/16", "Wiederholt ihn doppelt so schnell."], ["R32", "Roll 1/32", "Schnell wie eine Snare-Roll."],
    ["REV", "Reverse", "Die Stimme läuft rückwärts, weiter im Tempo."], ["FRZ", "Freeze", "Friert den Slice ein."], ["HLF", "Half Speed", "Halbes Tempo, gleiche Tonhöhe."],
    ["VNL", "Bandstopp", "Bremst ab wie eine Platte, die man festhält."], ["GAT", "Gate", "Hackt die Stimme im Takt."], ["RND", "Random", "Würfelt die Slices durcheinander."],
    ["FLT", "Filter", "Dreht der Stimme die Höhen weg."], ["DUB", "Dub", "Wirft die Stimme ins Echo."]];
  const AFTER = [0, 1, 2, 4, 5, 7, 8, 9, 11, 12, 14], STEPS = [0, 2, 4, 6, 8, 9, 11, 12, 14, 16, 19, 22, 24, 26, 28, 30, 32];   /* (REGGAE's slices, on their 16ths) */
  let clips = null, loading = null, ac = null, bufs = null, run = null, held = null, seen = false;
  const name = (t, s) => { $("taName").textContent = t; $("taSay").textContent = s; };
  function load() {
    return loading = loading || (async () => {
      let b;
      if (TASTEN_B64) { const s = atob(TASTEN_B64); b = Uint8Array.from(s, (c) => c.charCodeAt(0)); }
      else { const r = await fetch("fw/tasten.bin"); if (!r.ok) throw new Error("HTTP " + r.status); b = new Uint8Array(await r.arrayBuffer()); }
      clips = Array.from({ length: 13 }, (_, i) => VOX.adpcmDecode(b.subarray(i * BYTES, (i + 1) * BYTES), N));
      draw();
    })().catch((e) => { loading = null; name("Keine Verbindung", "Die Klänge sind nicht geladen. Noch einmal drücken."); throw e; });
  }
  const src = (i, out, at, off, from, to) => { const s = ac.createBufferSource(); s.buffer = bufs[i]; s.loop = to > from; s.loopStart = from; s.loopEnd = to; s.connect(out); s.start(at, off); return s; };
  async function play() {
    if (run) return;
    if (navigator.audioSession) navigator.audioSession.type = "playback";   /* (an iPhone's mute switch would silence it) */
    ac = ac || new AudioContext();
    const go = ac.resume();
    await load();
    await go;
    if (run) return;
    bufs = bufs || clips.map((c) => { const b = ac.createBuffer(1, N, RATE); b.copyToChannel(c, 0); return b; });
    const all = ac.createGain(), voice = ac.createGain(), t0 = ac.currentTime + 0.06;
    all.gain.value = 0.9; all.connect(ac.destination); voice.connect(all);
    run = { t0, all, voice, srcs: [src(0, all, t0, 0, 0, LOOP), src(1, voice, t0, 0, 0, LOOP)] };
    $("taPlay").textContent = "Stopp";
    if (held) sound();
    requestAnimationFrame(frame);
  }
  function stop() {
    if (!run) return;
    for (const s of run.srcs) s.stop();
    if (held && held.src) held.src.stop();
    run.all.disconnect();
    run = null; release();
    $("taPlay").textContent = "Abspielen";
    draw();
  }
  function sound() {                             /* the key held heard, from the next 16th on */
    const k = held, now = ac.currentTime + 0.004, at = Math.max(run.t0, run.t0 + Math.ceil((now - run.t0) / S16) * S16);
    k.g = ac.createGain(); k.g.connect(run.all); k.at = at;
    if (k.fx >= 0) { const once = FX[k.fx][0]; k.src = src(2 + k.fx, k.g, at, 0, once === "FLT" ? LOOP / 2 : 0, once === "VNL" ? 0 : LOOP); }
    else k.src = src(1, k.g, at, STEPS[k.sl] * S16, STEPS[k.sl] * S16, STEPS[k.sl + 1] * S16);
    run.voice.gain.cancelScheduledValues(0);
    run.voice.gain.setTargetAtTime(0, at, 0.002);
  }
  function press(b) {
    if (held && held.b === b) return;
    release();
    held = { b, fx: +(b.dataset.fx ?? -1), sl: +(b.dataset.sl ?? -1) };
    b.classList.add("on");
    if (held.fx >= 0) name(FX[held.fx][1], FX[held.fx][2]); else name("Slice " + (held.sl + 1), "Springt auf diesen Slice und wiederholt ihn.");
    if (run) sound(); else play().catch(() => {});
    if (clips) draw();
  }
  function release() {
    if (!held) return;
    const k = held; held = null;
    k.b.classList.remove("on");
    if (run && k.src) {
      const t = ac.currentTime;
      k.g.gain.setTargetAtTime(0, t, 0.003); k.src.stop(t + 0.03);
      run.voice.gain.cancelScheduledValues(0); run.voice.gain.setTargetAtTime(1, t, 0.003);
    }
    if (clips) draw();
  }
  /* what is heard as the FM-1 draws it: quiet orange, loud nearly white; the break grey behind */
  const COLS = 160, peaks = {};
  const pk = (i) => peaks[i] = peaks[i] || Array.from({ length: COLS }, (_, c) => { let m = 0; for (let j = Math.floor(c * N / COLS), e = Math.floor((c + 1) * N / COLS); j < e; j++) { const a = Math.abs(clips[i][j]); if (a > m) m = a; } return m; });
  function draw() {
    const cv = $("taWave"), r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), W = Math.round(r.width * d), H = Math.round(r.height * d);
    if (!W || !clips) return;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const g = cv.getContext("2d"), w = W / COLS, mid = H / 2, sl = held && held.sl >= 0;
    g.clearRect(0, 0, W, H);
    if (sl) { g.fillStyle = "#33300f"; g.fillRect(STEPS[held.sl] / 32 * W, 0, (STEPS[held.sl + 1] - STEPS[held.sl]) / 32 * W, H); }
    const bg = pk(0), v = pk(held && held.fx >= 0 ? 2 + held.fx : 1), bar = (c, h) => { h = Math.max(d, h * mid * 0.95); g.fillRect(c * w, mid - h, Math.max(1, w - d), 2 * h); };
    g.fillStyle = "#2b2b27"; bg.forEach((h, c) => bar(c, h));
    v.forEach((h, c) => { const q = Math.min(1, h * 1.3); g.fillStyle = `rgb(255 ${Math.round(115 + 130 * q)} ${Math.round(q > 0.7 ? (q - 0.7) * 600 : 0)})`; bar(c, h); });
    if (run) {
      let p = ac.currentTime - run.t0;
      if (held && held.at && ac.currentTime >= held.at) { p = ac.currentTime - held.at; if (sl) { const a = STEPS[held.sl], n = STEPS[held.sl + 1] - a; p = a * S16 + p % (n * S16); } }
      g.fillStyle = "#fff"; g.fillRect(((p % LOOP + LOOP) % LOOP) / LOOP * W, 0, 2 * d, H);
    }
  }
  function frame() { if (!run) return; draw(); requestAnimationFrame(frame); }
  function init() {
    const box = $("taKeys");
    for (let q = 0; q < 2; q++) {                /* two halves of eight: side by side, on a phone one under the other */
      const half = document.createElement("div"); half.className = "ta-half";
      AFTER.forEach((a, i) => { if (a >> 3 !== q) return; const b = document.createElement("button"); b.type = "button"; b.className = "ta-b"; b.dataset.fx = i; b.style.setProperty("--x", a % 8 + 1); b.textContent = FX[i][0]; b.setAttribute("aria-label", FX[i][0] + ", " + FX[i][1]); if (a % 8 === 7) b.classList.add("last"); half.append(b); });
      for (let k = q * 8; k < q * 8 + 8; k++) { const b = document.createElement("button"); b.type = "button"; b.className = "ta-w"; b.dataset.sl = k; b.textContent = k + 1; b.setAttribute("aria-label", "Slice " + (k + 1)); half.append(b); }
      box.append(half);
    }
    const key = (e) => e.target.closest?.("button");
    let ptr = null;
    box.addEventListener("touchstart", (e) => { if (key(e)) e.preventDefault(); }, { passive: false });
    box.addEventListener("contextmenu", (e) => e.preventDefault());
    box.addEventListener("pointerdown", (e) => { const b = key(e); if (!b || e.button) return; ptr = e.pointerId; b.releasePointerCapture?.(ptr); press(b); });
    box.addEventListener("pointermove", (e) => { if (e.pointerId !== ptr) return; const b = document.elementFromPoint(e.clientX, e.clientY)?.closest?.("#taKeys button"); if (b && (!held || held.b !== b)) press(b); });
    for (const n of ["pointerup", "pointercancel"]) addEventListener(n, (e) => { if (e.pointerId === ptr) { ptr = null; release(); } });
    box.addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && key(e)) { e.preventDefault(); if (!e.repeat) press(key(e)); } });
    box.addEventListener("keyup", (e) => { if (e.key === " " || e.key === "Enter") release(); });
    box.addEventListener("focusout", () => { if (ptr === null) release(); });
    $("taPlay").addEventListener("click", () => (run ? stop() : play().catch(() => {})));
    document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
    new ResizeObserver(draw).observe($("taWave"));
    new IntersectionObserver((es) => { for (const e of es) { if (e.isIntersecting && !seen) { seen = true; load().catch(() => {}); } if (!e.isIntersecting && run) stop(); } }, { rootMargin: "300px" }).observe($("tasten"));
  }
  return { init };
})();
