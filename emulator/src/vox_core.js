/* SPDX-License-Identifier: MPL-2.0
 * WASP CHOPPER: a vocal sample made into a break slot, cut into 16 slices at its syllables.
 * The bank functions (IMA ADPCM, the slot, the merge, the AT fix, 7-bit SysEx) are from LOAF BREAKER's BREAKS page by FLEXOR (MPL-2.0)
 * (app/site/breaks.html, FLEXOR, on CHOPPAH by Laurens Profittlich), as the FM-1 reads them (app/dsp/brk_bank.h).
 * A voice slot has rsv bit 2 (BANK_VOICE): the modified firmware plays it at its own pitch whatever the tempo. */
const VOX = (() => {
  const RATES = [22050, 16000, 11025];          /* the highest that holds the voice; the firmware's buffer below */
  const MAX_LEN = 200000, NSL = 16, BANK_VOICE = 4, BANK_VTEMPO = 8;   /* (VTEMPO: its BPM measured, each slice's 16th in
                                          * the slot's spare slice words 17..32: the firmware stretches it to the tempo) */   /* (a voice plays from the flash: up to ~18 s at 11 kHz) */
  const ZONE_AT = [0x93000, 0xE5000], ZONE_CAP = [35 * 4096, 23 * 4096], MAX_ZONE = 4;
  const STEP = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97,
    107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796,
    876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428,
    4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350,
    22385, 24623, 27086, 29794, 32767];
  const ADJ = [-1, -1, -1, -1, 2, 4, 6, 8];
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  /* ---------------------------------------------------------------- the sound */
  function resample(x, src, dst) {               /* windowed sinc, low-passed at the lower Nyquist */
    if (src === dst) return Float32Array.from(x);
    const ratio = dst / src, cut = Math.min(1, ratio), half = 8, reach = Math.ceil(half / cut);
    const n = Math.floor(x.length * ratio), out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / ratio, c = Math.floor(t);
      let acc = 0, norm = 0;
      for (let k = c - reach; k <= c + reach; k++) {
        if (k < 0 || k >= x.length) continue;
        const d = (t - k) * cut;
        if (Math.abs(d) >= half) continue;
        const s = d === 0 ? 1 : Math.sin(Math.PI * d) / (Math.PI * d), w = 0.5 + 0.5 * Math.cos(Math.PI * d / half);
        acc += x[k] * s * w; norm += s * w;
      }
      out[i] = norm ? acc / norm : 0;
    }
    return out;
  }
  function trim(x, rate) {                       /* the silence before and after it (below -48 dB of its peak) */
    let pk = 1e-9;
    for (const v of x) pk = Math.max(pk, Math.abs(v));
    const th = pk * 0.004, win = Math.round(rate * 0.005);
    let a = 0, b = x.length;
    while (a < x.length && Math.abs(x[a]) < th) a++;
    while (b > a && Math.abs(x[b - 1]) < th) b--;
    a = Math.max(0, a - win); b = Math.min(x.length, b + win * 4);
    return x.subarray(a, b);
  }
  /* mono, trimmed, its peak at -0.5 dBFS, at the highest rate that fits the firmware's buffer (else cut there) */
  function prepare(chans, rate, maxSec) {        /* (maxSec: cut there first, the rate then picked for what is left) */
    const n = chans[0].length, mono = new Float32Array(n);
    for (const c of chans) for (let i = 0; i < n; i++) mono[i] += c[i] / chans.length;
    let t = trim(mono, rate), capped = false;
    if (maxSec > 0 && t.length > Math.round(maxSec * rate)) { t = t.subarray(0, Math.round(maxSec * rate)); capped = true; }
    let out = null, cut = false;
    for (const r of RATES) {
      if (t.length * r / rate <= MAX_LEN) { out = resample(t, rate, r); out.rate = r; break; }
    }
    if (!out) {
      const r = RATES[RATES.length - 1];
      out = resample(t.subarray(0, Math.floor(MAX_LEN * rate / r)), rate, r); out.rate = r; cut = true;
    }
    let pk = 1e-9;
    for (const v of out) pk = Math.max(pk, Math.abs(v));
    const g = 0.944 / pk;
    for (let i = 0; i < out.length; i++) out[i] *= g;
    const fade = Math.min(out.length, Math.round(out.rate * 0.01));
    for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
    return { pcm: out, rate: out.rate, cut, capped, seconds: out.length / out.rate };
  }

  /* ---------------------------------------------------------------- the cuts */
  /* frame energies every 5 ms over 20 ms: the level (dB) and the high band's (the consonants: s, t, k) */
  function frames(x, rate) {
    const hop = Math.max(1, Math.round(rate * 0.005)), win = hop * 4, nf = Math.max(1, Math.floor(x.length / hop));
    const lv = new Float32Array(nf), hi = new Float32Array(nf);
    for (let f = 0; f < nf; f++) {
      const a = f * hop, b = Math.min(x.length, a + win);
      let e = 0, h = 0;
      for (let i = a; i < b; i++) { e += x[i] * x[i]; const d = i ? x[i] - x[i - 1] : 0; h += d * d; }
      const m = Math.max(1, b - a);
      lv[f] = 10 * Math.log10(e / m + 1e-10); hi[f] = 10 * Math.log10(h / m + 1e-10);
    }
    return { hop, lv, hi };
  }
  /* each frame's onset strength: how far the level (and the high band, less) rose over the 60 ms before it */
  function onsets(F) {
    const { lv, hi } = F, n = lv.length, o = new Float32Array(n);
    let top = -200;
    for (const v of lv) top = Math.max(top, v);
    for (let f = 0; f < n; f++) {
      let m = Infinity, mh = Infinity;
      for (let k = Math.max(0, f - 12); k < f; k++) { m = Math.min(m, lv[k]); mh = Math.min(mh, hi[k]); }
      if (m === Infinity) { m = lv[f] - 30; mh = hi[f] - 30; }
      const rise = Math.max(0, lv[f] - m), riseH = Math.max(0, hi[f] - mh);
      const loud = clamp((lv[f] - (top - 45)) / 25, 0, 1);     /* nothing from the floor's noise */
      o[f] = (rise + 0.5 * riseH) * loud;
    }
    return o;
  }
  /* back from an onset to where its sound starts: down the slope before it to the gap (at most 120 ms), then a zero
   * crossing just before */
  function settle(x, F, f) {
    let k = f;
    while (k > 0 && f - k < 24 && F.lv[k - 1] <= F.lv[k] + 1) k--;
    const th = F.lv[k] + 3;                       /* just past the gap's bottom: where the sound begins */
    while (k < f && F.lv[k + 1] < th) k++;
    const p = k * F.hop;
    for (let d = 0; d < F.hop; d++) {
      const i = p - d;
      if (i > 0 && (x[i - 1] <= 0) !== (x[i] <= 0)) return i;
    }
    return p;
  }
  /* where the sound past a cut really starts: the first sample at a fifth of the next 80 ms' peak (the cuts sit up to
   * 20 ms before it, in the gap: right for a cut, early for a beat) */
  function attackOf(x, at, rate) {
    const e = Math.min(x.length, at + Math.round(rate * 0.08));
    let pk = 0;
    for (let i = at; i < e; i++) pk = Math.max(pk, Math.abs(x[i]));
    for (let i = at; i < e; i++) if (Math.abs(x[i]) >= pk * 0.2) return i;
    return at;
  }
  /* the places a syllable starts, strongest first: {at (sample: the cut), hit (its attack), score} */
  function candidates(x, rate) {
    const F = frames(x, rate), o = onsets(F);
    let top = -200;
    for (const v of F.lv) top = Math.max(top, v);
    const cand = [];                                           /* {at: the sample the slice starts at, score} */
    for (let f = 2; f < o.length - 1; f++) {                   /* the rises: syllables inside a word too */
      if (o[f] < 4) continue;
      let max = true;
      for (let k = Math.max(0, f - 8); k <= Math.min(o.length - 1, f + 8); k++) if (o[k] > o[f]) { max = false; break; }
      if (max) cand.push({ at: settle(x, F, f), score: o[f] });
    }
    const floorTh = top - 32;                                  /* the sound after a pause: a word's start, first */
    for (let f = 4; f < F.lv.length; f++) {
      if (F.lv[f] < floorTh || F.lv[f - 1] >= floorTh || F.lv[f - 2] >= floorTh || F.lv[f - 3] >= floorTh) continue;
      let peak = F.lv[f];
      for (let k = f; k < Math.min(F.lv.length, f + 20); k++) peak = Math.max(peak, F.lv[k]);
      cand.push({ at: settle(x, F, f), score: 30 + peak - floorTh });
    }
    cand.sort((a, b) => b.score - a.score);
    for (const c of cand) c.hit = attackOf(x, c.at, rate);
    return { F, o, cand };
  }
  /* sixteen slices: at the strongest syllable onsets, at least minMs apart; too few: the longest pieces split at
   * their quietest place; even: an equal grid as the breaks' EVEN GRID */
  function slices(x, rate, mode = "syllables", n = NSL) {
    const len = x.length, even = () => Array.from({ length: n + 1 }, (_, i) => Math.round(len * i / n));
    if (mode === "even" || len < n * rate * 0.03) return even();
    const minGap = 0.07 * rate, edge = 0.06 * rate, { F, cand } = candidates(x, rate);
    const chosen = [];
    for (const c of cand) {
      if (chosen.length >= n - 1) break;
      if (c.at < edge || c.at > len - edge) continue;
      if (chosen.every((p) => Math.abs(p - c.at) >= minGap)) chosen.push(c.at);
    }
    let pts = [0, ...chosen, len].sort((a, b) => a - b);
    pts = pts.filter((p, i) => i === 0 || p > pts[i - 1] + rate * 0.02);
    if (pts[pts.length - 1] !== len) pts[pts.length - 1] = len;
    while (pts.length < n + 1) {                               /* the longest piece split where it is quietest */
      let w = 0;
      for (let i = 1; i < pts.length - 1; i++) if (pts[i + 1] - pts[i] > pts[w + 1] - pts[w]) w = i;
      const a = pts[w], b = pts[w + 1];
      if (b - a < rate * 0.04) return even();
      const fa = Math.ceil((a + (b - a) * 0.25) / F.hop), fb = Math.floor((a + (b - a) * 0.75) / F.hop);
      let q = Math.round((a + b) / 2);
      if (fb > fa) {
        let qf = fa;
        for (let f = fa; f <= fb && f < F.lv.length; f++) if (F.lv[f] < F.lv[qf]) qf = f;
        q = qf * F.hop;
      }
      pts.splice(w + 1, 0, q);
    }
    return pts;
  }


  /* ---------------------------------------------------------------- its tempo */
  /* the vocal's BPM, its first sound on beat 1 (the sample starts there, trimmed). Three things weighed for every tempo
   * from lo to hi (one octave: what the FM-1 plays then needs the least stretch):
   * - the syllables' starts on its 16ths, 8ths, beats (each by its strength, the start weighed most);
   * - the onset curve against itself a beat and two beats later (a long vocal's pulse);
   * - its length a whole number of beats (a vocal cut from a track: on its beats).
   * Returns {bpm, sure (0..1: the best against the next best another tempo)} */
  function detectBpm(x, rate, lo = 120, hi = 240) {
    const { F, o, cand } = candidates(x, rate);
    const len = x.length, dur = len / rate;
    let wmax = 1e-9;
    for (const c of cand) wmax = Math.max(wmax, c.score);
    /* beat 1: the first syllable's start as the cuts find it (so every start is measured alike), else the sample's */
    const org = attackOf(x, 0, rate);
    const pts = [{ at: 0, w: 1.5 }];
    for (const c of cand) if (c.hit - org > rate * 0.03 && pts.every((p) => Math.abs(p.at - (c.hit - org)) > rate * 0.05)) pts.push({ at: c.hit - org, w: c.score / wmax });
    let ws = 0;
    for (const p of pts) ws += p.w;
    const g = (d, sg) => Math.exp(-0.5 * (d / sg) * (d / sg));
    const near = (v) => Math.abs(v - Math.round(v));
    /* the onset curve's mean taken off, its energy for the correlation's scale */
    const n = o.length;
    let mean = 0;
    for (const v of o) mean += v / n;
    const oc = new Float32Array(n);
    let e0 = 1e-9;
    for (let i = 0; i < n; i++) { oc[i] = o[i] - mean; e0 += oc[i] * oc[i]; }
    const acAt = (lag) => {                       /* (lag in frames, between two frames) */
      const l0 = Math.floor(lag), fr = lag - l0;
      if (l0 + 1 >= n) return 0;
      let a = 0, b = 0;
      for (let i = 0; i + l0 + 1 < n; i++) { a += oc[i] * oc[i + l0]; b += oc[i] * oc[i + l0 + 1]; }
      return ((1 - fr) * a + fr * b) / e0;
    };
    const res = [];
    for (let bpm = lo; bpm < hi; bpm += 0.1) {
      const s16 = rate * 15 / bpm;
      let fit = 0;
      for (const p of pts) {
        const u = p.at / s16;
        fit += p.w * (g(near(u), 0.16) + 0.5 * g(near(u / 2), 0.1) + 0.5 * g(near(u / 4), 0.06));
      }
      fit /= ws * 2;
      const beatF = 60 / bpm / (F.hop / rate);
      const ac = dur > 1.5 * 60 / bpm * 3 ? Math.max(0, acAt(beatF)) * 0.6 + Math.max(0, acAt(2 * beatF)) * 0.4 : 0;
      const beats = len / (s16 * 4);
      const lenFit = g(near(beats), 0.12) * (beats >= 2 ? 1 : 0.5);
      res.push({ bpm, score: fit + 0.8 * ac + 0.04 * lenFit, fit, ac, lenFit });
    }
    let best = null;                              /* (a peak: not the range's ends, half of another tempo there) */
    for (let i = 1; i + 1 < res.length; i++)
      if (res[i].score >= res[i - 1].score && res[i].score >= res[i + 1].score && (!best || res[i].score > best.score)) best = res[i];
    best = best || res[0];
    let second = 0;                               /* the best peak at another tempo (more than 4 % away) */
    for (let i = 1; i + 1 < res.length; i++) {
      const r = res[i];
      if (r.score >= res[i - 1].score && r.score >= res[i + 1].score && Math.abs(r.bpm / best.bpm - 1) > 0.04) second = Math.max(second, r.score);
    }
    if (detectBpm.debug) detectBpm.debug(res);
    return { bpm: Math.round(best.bpm * 10) / 10, sure: clamp((best.score - second) / (best.score + 1e-9) * 4, 0, 1) };
  }
  /* the slices on the vocal's own 16ths at bpm: {pts (samples, the last its length), steps (each slice's 16th)}
   * syllables: at the strongest syllable starts, each taken to its nearest 16th (one a 16th: the strongest), the longest
   * pieces split on a 16th if fewer than n; even: every k-th 16th */
  function slicesTimed(x, rate, bpm, mode = "syllables", n = NSL) {
    const len = x.length, s16 = rate * 15 / bpm, total = Math.max(1, Math.round(len / s16));   /* (16ths from the
                                          * first attack: the sample's start within ~5 ms of it, prepare's trim) */
    const zc = (i) => {                           /* a zero crossing within 2 ms before i */
      i = clamp(Math.round(i), 1, len - 1);
      for (let d = 0; d < rate * 0.002 && i - d > 1; d++) if ((x[i - d - 1] <= 0) !== (x[i - d] <= 0)) return i - d;
      return i;
    };
    const steps = [0], pts = [0];
    if (mode === "even") {
      const per = Math.max(1, Math.floor(total / n));
      for (let k = per; k < total && steps.length < n; k += per) { steps.push(k); pts.push(zc(k * s16)); }
    } else {
      const { cand } = candidates(x, rate), taken = new Set([0]), org = attackOf(x, 0, rate);
      const pick = [];
      for (const c of cand) {
        const st = Math.round((c.hit - org) / s16);
        if (st <= 0 || st >= total || taken.has(st) || c.at > len - rate * 0.02) continue;
        taken.add(st);
        pick.push({ st, at: Math.max(c.at, zc(c.hit - rate * 0.002)) });
        if (pick.length >= n - 1) break;
      }
      pick.sort((a, b) => a.st - b.st);
      for (const p of pick) { steps.push(p.st); pts.push(p.at); }
      while (steps.length < n) {                  /* the longest piece (in 16ths) split on its middle 16th */
        let w = -1, wl = 1;
        for (let i = 0; i < steps.length; i++) {
          const l = (i + 1 < steps.length ? steps[i + 1] : total) - steps[i];
          if (l > wl) { wl = l; w = i; }
        }
        if (w < 0) break;
        const st = steps[w] + Math.floor(wl / 2);
        steps.splice(w + 1, 0, st);
        pts.splice(w + 1, 0, zc(st * s16));
      }
    }
    pts.push(len);
    return { pts, steps };
  }
  /* ---------------------------------------------------------------- the bank */
  function adpcmEncode(x) {
    let pred = 0, idx = 0;
    const out = new Uint8Array((x.length + 1) >> 1);
    for (let i = 0; i < x.length; i++) {
      const s = clamp(Math.round(x[i] * 32767), -32768, 32767);
      let d = s - pred, code = 0;
      const step = STEP[idx];
      let diff = step >> 3;
      if (d < 0) { code = 8; d = -d; }
      if (d >= step) { code |= 4; d -= step; diff += step; }
      if (d >= step >> 1) { code |= 2; d -= step >> 1; diff += step >> 1; }
      if (d >= step >> 2) { code |= 1; diff += step >> 2; }
      pred = clamp(code & 8 ? pred - diff : pred + diff, -32768, 32767);
      idx = clamp(idx + ADJ[code & 7], 0, 88);
      out[i >> 1] |= code << (4 * (i & 1));
    }
    return out;
  }
  function adpcmDecode(data, n) {
    let pred = 0, idx = 0;
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const code = (data[i >> 1] >> (4 * (i & 1))) & 15, step = STEP[idx];
      let diff = step >> 3;
      if (code & 4) diff += step;
      if (code & 2) diff += step >> 1;
      if (code & 1) diff += step >> 2;
      pred = clamp(code & 8 ? pred - diff : pred + diff, -32768, 32767);
      idx = clamp(idx + ADJ[code & 7], 0, 88);
      out[i] = pred / 32768;
    }
    return out;
  }
  const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  function crc32(b) { let c = ~0; for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8); return (~c) >>> 0; }
  /* its bars and tempo: as many whole bars as at about 170 BPM (1..4); the voice flag keeps its pitch anyway */
  function barsOf(seconds) {
    const bars = clamp(Math.round(seconds * 170 / 240), 1, MAX_BARS);
    return { bars, bpm: 240 * bars / seconds };
  }
  /* a measured voice: its bars from its 16ths at its own tempo (1..16; longer: the loop cuts it) */
  function timedBars(len, rate, bpm) {
    const total = Math.max(1, Math.round(len / (rate * 15 / bpm)));
    return { bars: clamp(Math.ceil(total / 16 - 0.25), 1, MAX_BARS), bpm, total };   /* (a tail of up to a quarter bar past the last: no bar of its own) */
  }
  /* WASP (22 Dec 2026, DJ Poloch 23: "alle Samples auf 2 Takte maximal kürzen"): a voice at most two bars at its
   * tempo, the rest cut off with a 10 ms fade */
  const MAX_BARS = 2;
  function capBars(pcm, rate, bpm) {
    const max = Math.round(MAX_BARS * 16 * rate * 15 / bpm);
    if (!(bpm > 0) || pcm.length <= max) return { pcm, capped: false };
    const out = pcm.slice(0, max), fade = Math.min(max, Math.round(rate * 0.01));
    for (let i = 0; i < fade; i++) out[max - 1 - i] *= i / fade;
    return { pcm: out, capped: true };
  }
  function cleanName(s) { return (s || "").toUpperCase().replace(/[^A-Z0-9 +\-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 11) || "VOX"; }
  function buildBank(v) {                        /* {name, pcm, rate, slices} -> a bank of one voice slot */
    const data = adpcmEncode(v.pcm), body = new Uint8Array(168 + data.length), dv = new DataView(body.buffer);
    const timed = !!(v.bpm && v.steps), name = cleanName(v.name);
    const { bars, bpm } = timed ? timedBars(v.pcm.length, v.rate, v.bpm) : barsOf(v.pcm.length / v.rate);
    for (let i = 0; i < 12; i++) body[i] = i < name.length ? name.charCodeAt(i) & 0x7F : 0;
    dv.setUint32(12, Math.round(bpm * 100), true);
    dv.setUint32(16, v.rate, true);
    dv.setUint32(20, v.pcm.length, true);
    dv.setUint32(24, 16 + 168, true);
    dv.setUint32(28, data.length, true);
    body[32] = bars; body[33] = v.slices.length - 1;
    dv.setUint16(34, BANK_VOICE | (timed ? BANK_VTEMPO : 0), true);
    for (let i = 0; i < 33; i++) dv.setUint32(36 + 4 * i, i < v.slices.length ? v.slices[i] : v.pcm.length, true);
    if (timed) for (let i = 0; i < 16; i++) dv.setUint32(36 + 4 * (17 + i), i < v.steps.length ? v.steps[i] : 0, true);
    body.set(data, 168);
    const img = new Uint8Array(16 + body.length), hv = new DataView(img.buffer);
    hv.setUint32(0, 0x31424843, true); hv.setUint16(4, 1, true); hv.setUint16(6, 1, true);
    hv.setUint32(8, body.length, true); hv.setUint32(12, crc32(body), true);
    img.set(body, 16);
    return img;
  }
  function readBank(img, k = 0) {               /* slot k -> {name, bpm, rate, bars, voice, pcm, slices} or null */
    if (!img || img.length < 16 + 168) return null;
    const dv = new DataView(img.buffer, img.byteOffset, img.byteLength);
    if (dv.getUint32(0, true) !== 0x31424843 || dv.getUint16(6, true) <= k) return null;
    if (crc32(img.subarray(16, 16 + dv.getUint32(8, true))) !== dv.getUint32(12, true)) return null;
    const s = 16 + 168 * k, len = dv.getUint32(s + 20, true), off = dv.getUint32(s + 24, true), ns = img[s + 33];
    let name = "";
    for (let i = 0; i < 12 && img[s + i]; i++) name += String.fromCharCode(img[s + i]);
    const sl = [], timed = !!(dv.getUint16(s + 34, true) & BANK_VTEMPO), steps = [];
    for (let i = 0; i <= ns; i++) sl.push(dv.getUint32(s + 36 + 4 * i, true));
    if (timed) for (let i = 0; i < ns; i++) steps.push(dv.getUint32(s + 36 + 4 * (17 + i), true));
    return { name, bpm: dv.getUint32(s + 12, true) / 100, rate: dv.getUint32(s + 16, true), bars: img[s + 32],
             voice: !!(dv.getUint16(s + 34, true) & BANK_VOICE), slices: sl, timed, steps: timed ? steps : null,
             pcm: adpcmDecode(img.subarray(off, off + dv.getUint32(s + 28, true)), len) };
  }
  function oneBank(slot, data) {
    const body = new Uint8Array(168 + data.length);
    body.set(slot); body.set(data, 168);
    new DataView(body.buffer).setUint32(24, 16 + 168, true);
    const img = new Uint8Array(16 + body.length), hv = new DataView(img.buffer);
    hv.setUint32(0, 0x31424843, true); hv.setUint16(4, 1, true); hv.setUint16(6, 1, true);
    hv.setUint32(8, body.length, true); hv.setUint32(12, crc32(body), true);
    img.set(body, 16);
    return img;
  }
  function splitBank(img) {
    const dv = new DataView(img.buffer, img.byteOffset, img.byteLength), n = dv.getUint16(6, true), out = [];
    for (let k = 0; k < n; k++) {
      const s = 16 + 168 * k, off = dv.getUint32(s + 24, true), len = dv.getUint32(s + 28, true);
      out.push(oneBank(img.subarray(s, s + 168), img.subarray(off, off + len)));
    }
    return out;
  }
  function mergeBanks(list) {
    const n = list.length, parts = [];
    let dlen = 0;
    for (const one of list) {
      const dv = new DataView(one.buffer, one.byteOffset, one.byteLength), off = dv.getUint32(16 + 24, true), len = dv.getUint32(16 + 28, true);
      dlen += (4 - dlen % 4) % 4;
      parts.push({ slot: one.subarray(16, 16 + 168), data: one.subarray(off, off + len), at: dlen });
      dlen += len;
    }
    const body = new Uint8Array(168 * n + dlen), bv = new DataView(body.buffer);
    parts.forEach((p, k) => {
      body.set(p.slot, 168 * k);
      bv.setUint32(168 * k + 24, 16 + 168 * n + p.at, true);
      body.set(p.data, 168 * n + p.at);
    });
    const img = new Uint8Array(16 + body.length), hv = new DataView(img.buffer);
    hv.setUint32(0, 0x31424843, true); hv.setUint16(4, 1, true); hv.setUint16(6, n, true);
    hv.setUint32(8, body.length, true); hv.setUint32(12, crc32(body), true);
    img.set(body, 16);
    return img;
  }
  function atFix(img, z) {                       /* (the update loader's "AT" mark never in a sector: breaks.html's) */
    const b = Uint8Array.from(img);
    for (let s = ZONE_AT[z]; s < ZONE_AT[z] + b.length; s += 4096) {
      const o = s + 0xF06 - ZONE_AT[z];
      if ((s < 0x97000 || s >= 0xE0000) && b[o] === 0x41 && b[o + 1] === 0x54) b[o] = 0x40;
    }
    new DataView(b.buffer).setUint32(12, crc32(b.subarray(16)), true);
    return b;
  }
  /* the emulator's data area as the page kept it (from ZONE_AT[0] on; null: none yet) -> each zone's banks */
  function zonesOf(area) {
    return ZONE_AT.map((at, z) => {
      const a = area && area.byteLength ? new Uint8Array(area).subarray(at - ZONE_AT[0], at - ZONE_AT[0] + ZONE_CAP[z]) : null;
      return a && a.length >= 16 && readBank(a) ? splitBank(a) : [];
    });
  }
  /* zone z holding these, for the worklet to lay down before the device starts: { off (in the area), cap, img } */
  const zonePut = (list, z) => ({ off: ZONE_AT[z] - ZONE_AT[0], cap: ZONE_CAP[z], img: list.length ? atFix(mergeBanks(list), z) : new Uint8Array(0) });
  function bankBytes(list) {
    let d = 0;
    for (const one of list) { d += (4 - d % 4) % 4; d += new DataView(one.buffer, one.byteOffset, one.byteLength).getUint32(16 + 28, true); }
    return list.length ? 16 + 168 * list.length + d : 0;
  }
  function pack7(b) {
    const o = [];
    for (let i = 0; i < b.length; i += 7) {
      const g = b.subarray(i, i + 7); let hi = 0;
      g.forEach((v, j) => { hi |= (v >> 7) << j; });
      o.push(hi, ...Array.from(g, (v) => v & 0x7F));
    }
    return o;
  }
  function unpack7(p) {
    const o = [];
    for (let i = 0; i < p.length; i += 8) for (let j = 1; j < 8 && i + j < p.length; j++) o.push(p[i + j] | ((p[i] >> (j - 1)) & 1) << 7);
    return new Uint8Array(o);
  }
  const u32 = (v) => [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255];

  /* ---------------------------------------------------------------- the FM-1's (or the emulator's) user breaks
   * over SysEx (ui/main.c app_sysex: F0 7D 43 48, zone << 4 | CMD, 7-bit DATA, F7): send(bytes) writes a frame; reply(m)
   * is fed every frame that comes back. INFO 1, BEGIN 2 (size: the zone erased), DATA 3 (offset, bytes), COMMIT 4
   * (the header), READ 5, DELETE 6 */
  function link(send) {
    let waiting = null;
    const ERR = { 1: "Erst STOP drücken (PLAY aus), dann noch einmal.", 2: "Passt nicht mehr in den Speicher.",
                  3: "Der Flash konnte nicht geschrieben werden.", 4: "Die geschriebenen Daten stimmen nicht." };
    function reply(d) {
      if (d[0] !== 0xF0 || d[1] !== 0x7D || d[2] !== 0x43 || d[3] !== 0x48) return;
      if (waiting && (d[4] & 0x3F) === waiting.cmd) {
        const w = waiting; waiting = null;
        w.res({ code: d[5], data: unpack7(d.subarray(6, d.length - 1)) });
      }
    }
    function ask(cmd, data = [], ms = 4000) {
      return new Promise((res, rej) => {
        if (waiting) waiting.rej(new Error("überholt"));
        waiting = { cmd, res, rej };
        send(Uint8Array.from([0xF0, 0x7D, 0x43, 0x48, cmd, ...pack7(Uint8Array.from(data)), 0xF7]));
        setTimeout(() => { if (waiting && waiting.res === res) { waiting = null; rej(new Error("keine Antwort")); } }, ms);
      });
    }
    async function info() {                     /* {playing, zones: [{n, size}]} */
      const r = await ask(1);
      if (r.code) throw new Error(ERR[r.code] || "Code " + r.code);
      const v = new DataView(r.data.buffer, r.data.byteOffset, r.data.byteLength), w0 = v.getUint32(0, true);
      const nz = (w0 >>> 24) & 255 || 2, zones = [];
      for (let z = 0; z < nz; z++) zones.push({ n: v.getUint32(4 + 12 * z, true) & 255, cap: v.getUint32(8 + 12 * z, true), size: v.getUint32(12 + 12 * z, true) });
      return { playing: !!((w0 >> 8) & 255), zones };
    }
    async function readZone(z, size, progress) {
      const img = new Uint8Array(size);
      for (let off = 0; off < size; off += 256) {
        const n = Math.min(256, size - off), r = await ask(z << 4 | 5, [...u32(off), ...u32(n)]);
        if (r.code) throw new Error("Lesen: Code " + r.code);
        img.set(r.data.subarray(4, 4 + n), off);
        if (progress) progress((off + n) / size);
      }
      return readBank(img) ? splitBank(img) : [];
    }
    async function writeZone(z, list, progress) {
      if (!list.length) { const r = await ask(z << 4 | 6, [], 15000); if (r.code) throw new Error(ERR[r.code] || "Code " + r.code); return; }
      const img = atFix(mergeBanks(list), z);
      let r = await ask(z << 4 | 2, u32(img.length), 20000);
      if (r.code) throw new Error(ERR[r.code] || "Code " + r.code);
      for (let off = 16; off < img.length; off += 512) {
        r = await ask(z << 4 | 3, [...u32(off), ...img.subarray(off, off + 512)]);
        if (r.code) throw new Error(ERR[r.code] || "Code " + r.code);
        if (progress) progress(off / img.length);
      }
      r = await ask(z << 4 | 4, img.subarray(0, 16), 6000);
      if (r.code) throw new Error(ERR[r.code] || "Code " + r.code);
    }
    return { reply, info, readZone, writeZone };
  }

  return { _cand: candidates, capBars, MAX_BARS, prepare, slices, detectBpm, slicesTimed, buildBank, readBank, splitBank, mergeBanks, bankBytes, adpcmDecode, link, pack7, unpack7, cleanName, barsOf,
           ZONE_CAP, MAX_ZONE, zonesOf, zonePut, NSL, BANK_VOICE, BANK_VTEMPO, timedBars };
})();
if (typeof module !== "undefined") module.exports = VOX;
