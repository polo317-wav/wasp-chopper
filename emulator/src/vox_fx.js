/* WASP CHOPPER: effects baked into a sample before it goes to the emulator or the FM-1 (Voice Chop, "Effekte"). Each
 * works on the whole mono sample at its own rate, on its slices and its tempo; the slices stay where they are */
const VOXFX = (() => {
  const NONE = { pitch: 0, drive: 0, crush: 0, filter: 0, phone: 0, robot: 0, echo: 0, hall: 0, chop: "", rev: false };
  const PRESETS = [["Sauber", {}], ["Hardcore", { drive: 65, filter: 18, hall: 12 }], ["Dämon", { pitch: -7, drive: 40, hall: 22 }], ["Hoch", { pitch: 7 }],
    ["Megafon", { phone: 65, drive: 60 }], ["Roboter", { robot: 70, crush: 25 }], ["Halle", { hall: 60, echo: 25 }], ["Lo-Fi", { crush: 55, filter: -30 }], ["Stotter", { chop: "x2", drive: 25 }]];
  const isOff = (f) => Object.keys(NONE).every((k) => f[k] === NONE[k]);
  const peak = (x) => { let p = 0; for (const v of x) { const a = v < 0 ? -v : v; if (a > p) p = a; } return p; };
  /* a state-variable filter over x: "lp", "hp"; hz, its damping k (1 / Q) */
  function svf(x, rate, hz, k, type) {
    const g = Math.tan(Math.PI * Math.min(hz, rate * 0.45) / rate), a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2, y = new Float32Array(x.length);
    let s1 = 0, s2 = 0;
    for (let i = 0; i < x.length; i++) {
      const v3 = x[i] - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3;
      s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
      y[i] = type === "lp" ? v2 : x[i] - k * v1 - v2;
    }
    return y;
  }
  /* the pitch in semitones, the length kept: read faster or slower, then put back by overlapped pieces that fit (WSOLA) */
  function pitch(x, rate, st) {
    const r = Math.pow(2, st / 12), m = Math.max(2, Math.floor(x.length / r)), s = new Float32Array(m), n = x.length;
    const src = r > 1 ? svf(x, rate, rate * 0.45 / r, 1.4, "lp") : x;
    for (let i = 0; i < m; i++) { const p = i * r, a = Math.floor(p), b = Math.min(a + 1, n - 1); s[i] = src[a] + (src[b] - src[a]) * (p - a); }
    const F = Math.round(rate * 0.04) & ~1, H = F / 2, S = Math.round(rate * 0.01), y = new Float32Array(n + F), at = (i) => (i >= 0 && i < m ? s[i] : 0);
    const win = Float32Array.from({ length: F }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / F));
    let want = 0;                                /* (where the last piece would have gone on) */
    for (let o = 0; o < n; o += H) {
      const mid = Math.round(o * m / n);
      let best = mid, bs = -Infinity;
      if (o) for (let d = -S; d <= S; d += 2) {
        let c = 0, e = 1e-6;
        for (let i = 0; i < H; i += 4) { const v = at(mid + d + i); c += v * at(want + i); e += v * v; }
        c /= Math.sqrt(e);
        if (c > bs) { bs = c; best = mid + d; }
      }
      for (let i = 0; i < F; i++) y[o + i] += at(best + i) * (o || i >= H ? win[i] : 1);
      want = best + H;
    }
    return y.subarray(0, n);
  }
  function reverse(x, sl) {
    const y = x.slice();
    for (let k = 0; k + 1 < sl.length; k++) { const a = sl[k], b = Math.min(sl[k + 1], x.length); for (let i = a; i < b; i++) y[i] = x[a + b - 1 - i]; }
    return y;
  }
  /* "g16", "g32": open for half of each 16th, 32nd; "x2", "x4": each slice's start 2 or 4 times over */
  function chop(x, rate, sl, bpm, how) {
    const y = x.slice(), e = Math.round(rate * 0.002);
    if (how[0] === "g") {
      const p = rate * 15 / bpm / (how === "g32" ? 2 : 1), open = p * 0.55;
      for (let i = 0; i < y.length; i++) { const q = i % p; y[i] *= Math.max(0, Math.min(1, q / e, (open - q) / e)); }
      return y;
    }
    const n = how === "x4" ? 4 : 2;
    for (let k = 0; k + 1 < sl.length; k++) {
      const a = sl[k], b = Math.min(sl[k + 1], x.length), w = Math.max(e * 3, Math.floor((b - a) / n));
      for (let i = a; i < b; i++) { const q = (i - a) % w; y[i] = x[a + q] * Math.min(1, (q + 1) / e, (w - q) / e); }
    }
    return y;
  }
  function room(x, rate, mix) {                  /* four combs and two all-passes, as Schroeder's */
    const n = x.length, wet = new Float32Array(n), fb = 0.72 + 0.16 * mix;
    for (const ms of [29.7, 37.1, 41.1, 43.7]) {
      const d = new Float32Array(Math.round(rate * ms / 1000));
      for (let i = 0, p = 0, lp = 0; i < n; i++) { const o = d[p]; lp += 0.55 * (o - lp); d[p] = x[i] + lp * fb; wet[i] += o * 0.25; if (++p === d.length) p = 0; }
    }
    for (const ms of [5, 1.7]) {
      const d = new Float32Array(Math.round(rate * ms / 1000));
      for (let i = 0, p = 0; i < n; i++) { const o = d[p], v = wet[i] + o * 0.6; d[p] = v; wet[i] = o - v * 0.6; if (++p === d.length) p = 0; }
    }
    return Float32Array.from(x, (v, i) => v * (1 - 0.35 * mix) + wet[i] * mix * 1.5);
  }
  function apply(dry, rate, sl, bpm, f) {
    if (isOff(f)) return dry;
    let x = dry;
    if (f.pitch) x = pitch(x, rate, f.pitch);
    if (f.rev) x = reverse(x, sl);
    if (f.chop) x = chop(x, rate, sl, bpm, f.chop);
    if (f.filter) x = f.filter < 0 ? svf(x, rate, 9000 * Math.pow(2, f.filter / 100 * 5), 0.9, "lp") : svf(x, rate, 60 * Math.pow(2, f.filter / 100 * 5.5), 0.9, "hp");
    if (f.phone) { const a = f.phone / 100; x = svf(svf(x, rate, 100 * Math.pow(2, 2.6 * a), 0.8, "hp"), rate, 9000 * Math.pow(2, -2.2 * a), 0.7, "lp"); }
    if (f.drive) { const p = peak(x) || 1, a = f.drive / 100, g = (1 + 29 * a * a) / p, t = Math.tanh(g * p); x = Float32Array.from(x, (v) => Math.tanh(v * g + 0.12 * a) / t); }
    if (f.crush) {
      const a = f.crush / 100, h = 1 + a * 9, q = Math.pow(2, 1 - (12 - 9 * a)), y = new Float32Array(x.length), p = peak(x) || 1;
      for (let i = 0, next = 0, v = 0; i < y.length; i++) { if (i >= next) { v = Math.round(x[i] / p / q) * q * p; next += h; } y[i] = v; }
      x = y;
    }
    if (f.robot) { const a = f.robot / 100, w = 2 * Math.PI * (40 + 60 * a) / rate; x = Float32Array.from(x, (v, i) => v * (1 - a + a * 1.4 * Math.sin(w * i))); }
    if (f.echo || f.hall) {                      /* their tail: into what is left of the bar the voice ends in, no further */
      const bar = rate * 240 / bpm, end = Math.min(2 * bar, Math.max(x.length, Math.ceil(x.length / bar - 0.02) * bar)), y = new Float32Array(Math.max(x.length, Math.min(200000, Math.floor(end))));
      y.set(x);
      x = y;
    }
    if (f.echo) {
      const a = f.echo / 100, d = Math.round(rate * 45 / bpm), y = x.slice();   /* (three 16ths, on the beat) */
      for (let i = d, lp = 0; i < y.length; i++) { lp += 0.5 * (y[i - d] - lp); y[i] = x[i] + lp * (0.25 + 0.5 * a); }
      x = y;
    }
    if (f.hall) x = room(x, rate, f.hall / 100);
    const p = peak(x), g = p > 1e-5 ? 0.944 / p : 0, n = x.length, fade = Math.min(n, Math.round(rate * 0.01));
    return Float32Array.from(x, (v, i) => v * g * Math.min(1, (n - i) / fade));
  }
  return { NONE, PRESETS, isOff, apply };
})();
