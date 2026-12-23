// WASP CHOPPER: the rack's look. Each slider is a knob (the slider stays under it: keyboard and screen readers use it),
// each module has a small screen with what its settings do.
const NSV = "http://www.w3.org/2000/svg";
function sv(tag, attrs, ...kids) { const e = document.createElementNS(NSV, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.append(...kids); return e; }
function rackKnob(input, c) {
  const arc = "M10.3 37.7A19.4 19.4 0 1 1 37.7 37.7";                     // 270 degrees round 24, 24
  const val = sv("path", { d: arc, class: "kv", pathLength: 100 }), hand = sv("path", { d: "M24 11.5v7", class: "kh" });
  const k = h("div", { class: "knob" }, sv("svg", { viewBox: "0 0 48 48", "aria-hidden": "true" }, sv("path", { d: arc, class: "kt" }), val, sv("circle", { cx: 24, cy: 24, r: 14.5, class: "kc" }), hand), input);
  const min = +input.min, max = +input.max, zero = c.min < 0 && c.max > 0 ? -c.min / (c.max - c.min) : 0;
  k.draw = () => {
    const p = (+input.value - min) / (max - min), a = Math.min(p, zero) * 100, b = Math.max(p, zero) * 100;
    val.setAttribute("stroke-dasharray", `0 ${a} ${Math.max(.01, b - a)} 200`);
    hand.setAttribute("transform", `rotate(${-135 + 270 * p} 24 24)`);
  };
  let id = null, x = 0, y = 0, at = 0;                                     // a mouse up and down or sideways; a finger sideways (up and down scrolls)
  k.addEventListener("pointerdown", (e) => { if (input.disabled || e.button) return; id = e.pointerId; k.setPointerCapture(id); x = e.clientX; y = e.clientY; at = +input.value; });
  k.addEventListener("pointermove", (e) => {
    if (e.pointerId !== id) return;
    at = Math.min(max, Math.max(min, at + ((e.clientX - x) - (e.pointerType === "touch" ? 0 : e.clientY - y)) * (max - min) / (e.shiftKey ? 900 : 180)));
    x = e.clientX; y = e.clientY;
    if (Math.round(at) !== +input.value) { input.value = Math.round(at); input.dispatchEvent(new Event("input")); }
  });
  for (const t of ["pointerup", "pointercancel"]) k.addEventListener(t, (e) => { if (e.pointerId === id) id = null; });
  k.addEventListener("click", () => input.focus({ preventScroll: true }));
  k.addEventListener("dblclick", (e) => { if (e.target !== input) input.dispatchEvent(new MouseEvent("dblclick")); });
  return k;
}
const RACK_WAVE = { sine: (t) => Math.sin(2 * Math.PI * t), triangle: (t) => 1 - 4 * Math.abs(((t + .25) % 1) - .5), square: (t) => (t % 1 < .5 ? 1 : -1), sawtooth: (t) => 2 * (t % 1) - 1 };
const RACK_CLIP = { soft: (x) => Math.tanh(x), hard: (x) => Math.max(-1, Math.min(1, x)), fuzz: (x) => (x >= 0 ? Math.tanh(4 * x) * .8 : -Math.tanh(2 * -x)), fold: (x) => Math.sin(x * 1.6),
  rect: (x) => Math.tanh(Math.abs(x) * 2), hot: (x) => { const s = (v) => v / (1 + Math.abs(v)); return 1.7 * (s(x + .25) - s(.25)); }, loud: (x) => Math.max(-.95, Math.min(.95, 1.6 * x)) };
const rackHz = (x) => 20 * Math.pow(1000, x);
const rackDb = (d) => Math.max(0, Math.min(1, .72 + d / 40));              // dB to the screen's height
const rackSmooth = (x) => x * x * (3 - 2 * x);
function rackAdsr(g, m) {
  const a = Math.sqrt(g(m + ".a")) / 20, d = Math.sqrt(g(m + ".d")) / 20, r = Math.sqrt(g(m + ".r")) / 20, s = g(m + ".s"), hold = Math.sqrt(g(m + ".gate")) / 20, all = a + d + hold + r;
  const amt = Math.abs(g(m + ".amount")), neg = g(m + ".amount") < 0;
  return (x) => { const t = x * all; let v = t < a ? t / a : t < a + d ? s + (1 - s) * Math.exp(-4 * (t - a) / d) : t < a + d + hold ? s : s * Math.exp(-4 * (t - a - d - hold) / r); v *= amt; return neg ? .92 - v * .84 : .08 + v * .84; };
}
const rackNoise = (i) => { const v = Math.sin(i * 127.1) * 43758.5; return v - Math.floor(v); };
// x 0..1 to the height 0..1; or { bars: [[x, height, up or down]] }
const RACK_PIC = {
  filter: (g) => { const ty = g("filter.type"), fc = g("filter.cutoff"), q = .7 + g("filter.res") * 9, n = ty.endsWith("24") ? 2 : 1; return (x) => { const w = rackHz(x) / fc, d = Math.hypot(1 - w * w, w / q), H = ty[0] === "l" ? 1 / d : ty[0] === "h" ? w * w / d : ty === "bp" ? (w / q) / d : Math.abs(1 - w * w) / d; return rackDb(20 * Math.log10(H + 1e-5) * (H > 1 ? .55 : n)); }; },
  flfo: (g) => (x) => .5 + .42 * g("flfo.depth") * RACK_WAVE[g("flfo.shape")](x * 3),
  fenv: (g) => rackAdsr(g, "fenv"), aenv: (g) => rackAdsr(g, "aenv"),
  od: (g) => { const k = 1 + g("od.drive") * 9, b = g("od.warmth") * .5; return (x) => .5 + .44 * (Math.tanh(k * Math.sin(x * 4 * Math.PI) + b) - Math.tanh(b)) / 1.2; },
  dist: (g) => { const k = 1 + g("dist.drive") * 7, f = RACK_CLIP[g("dist.type")]; return (x) => .5 + .42 * f(k * Math.sin(x * 4 * Math.PI)); },
  crush: (g) => { const q = Math.pow(2, Math.min(6, g("crush.bits") * .6)) / 2, st = Math.max(8, 160 / g("crush.down")); return (x) => .5 + .42 * Math.round(Math.sin(Math.floor(x * st) / st * 4 * Math.PI) * q) / q; },
  mb: (g) => { const at = (f) => Math.log(f / 20) / Math.log(1000), a = at(g("mb.xlow")), b = at(g("mb.xhigh")); return (x) => { const n = x < a ? "l" : x < b ? "m" : "h", c = x < a ? x / a : x < b ? (x - a) / (b - a) : (x - b) / (1 - b); return .06 + Math.sin(Math.PI * c) ** .35 * Math.max(.1, Math.min(.88, .36 + g(`mb.${n}drive`) * .42 + g(`mb.${n}level`) / 60)); }; },
  delay: (g) => { const o = [], mode = g("delay.mode"), n = mode === "multi" ? 14 : 9, fb = g("delay.hold") ? 1 : g("delay.fb"), s = Math.max(.12, g("delay.level")); o.push([.02, 1, 0]); let v = s; for (let i = 1; i < n; i++) { const up = mode === "pingpong" ? (i % 2 ? 1 : -1) : 0; o.push([.02 + i / n, Math.max(.02, v), up]); v *= mode === "multi" ? Math.sqrt(fb) : fb; } return { bars: o }; },
  rev: (g) => { const ty = g("rev.type"), dc = .25 + Math.log(g("rev.decay") / .2) / 5, pre = g("rev.predelay") / 900, o = [[.01, 1, 0]]; for (let i = 0; i < 64; i++) { const u = i / 64; if (u < pre) continue; const t = (u - pre) / dc; const e = ty === "reverse" ? (t < 1 ? t * t : 0) : ty === "gated" ? (t < .6 ? .8 : 0) : Math.exp(-3.4 * t); o.push([.03 + u * .97, Math.min(1, e * (.45 + .55 * rackNoise(i)) * g("rev.level")), 0]); } return { bars: o }; },
  rumble: (g) => { const dk = g("rumble.duck"), dc = g("rumble.decay"); return (x) => { const t = (x * 2) % 1, w = 1 - dk * Math.exp(-7 * t); return .5 + .46 * Math.min(1, g("rumble.level") * 1.1 + .1) * w * Math.exp(-t * 1.6 / dc) * Math.sin(x * 2 * Math.PI * (8 + g("rumble.tone") / 14)); }; },
  chorus: (g) => (x) => { const n = 5, d = g("chorus.depth"); return .1 + .8 * (1 - g("chorus.mix")) + .8 * g("chorus.mix") * Math.abs(Math.cos(Math.PI * n * x * (1 + d * x))); },
  phaser: (g) => { const c = Math.log(g("phaser.center") / 20) / Math.log(1000), w = .06 + .12 * g("phaser.depth"); return (x) => { let y = .84; for (const k of [-1, 0, 1]) { const z = (x - c - k * w * 1.6) / (.035 + .03 * (1 - g("phaser.fb"))); y -= .74 * Math.min(1, g("phaser.mix") * 1.4) * Math.exp(-z * z); } return Math.max(.06, y); }; },
  trem: (g) => { const f = RACK_WAVE[g("trem.shape")], d = g("trem.depth"); return (x) => .5 + .44 * (1 - d * (.5 - .5 * f(x * 4))) * Math.sin(x * 60 * Math.PI); },
  ring: (g) => { const f = RACK_WAVE[g("ring.shape")], n = 6 + Math.log(g("ring.freq") / 20) * 5, m = g("ring.mix"); return (x) => .5 + .44 * Math.sin(x * 4 * Math.PI) * (1 - m + m * f(x * n)); },
  pump: (g) => (x) => { const t = ((x * 4) % 1) * 353 / g("pump.release"); return .92 - .84 * g("pump.depth") * (t < 1 ? Math.pow(1 - t, g("pump.shape")) : 0); },
  duck: (g) => (x) => { const t = ((x * 4) % 1) * 353 / g("duck.release"); return .92 - .8 * (t < 1 ? Math.pow(1 - t, g("duck.shape")) : 0); },
  comp: (g) => (x) => { const i = x * 60 - 60, th = g("comp.thresh"); return Math.max(0, Math.min(.97, ((i > th ? th + (i - th) / g("comp.ratio") : i) + g("comp.makeup") + 60) / 72)); },
  eq: (g) => (x) => { const f = rackHz(x), lo = g("eq.lowcut"), hi = g("eq.highcut"), o = Math.log2(f / g("eq.midf")); return Math.max(0, Math.min(1, .5 + (g("eq.low") / (1 + (f / 150) ** 2) + g("eq.high") / (1 + (5500 / f) ** 2) + g("eq.mid") * Math.exp(-o * o) - 10 * Math.log10(1 + (lo / f) ** 4 * (lo > 21)) - 10 * Math.log10(1 + (f / hi) ** 4 * (hi < 19900))) / 34)); },
  width: (g) => { const o = [], w = g("width.width") / 2; for (let i = 0; i < 41; i++) { const u = i / 20 - 1; o.push([.01 + i / 41, Math.abs(u) <= w + .03 ? .35 + .6 * (1 - Math.abs(u) / (w + .3)) : .03, 0]); } return { bars: o }; },
  out: (g) => (x) => { const a = Math.pow(10, g("out.gain") / 20) * 1.05, c = g("out.limiter") ? Math.pow(10, g("out.ceiling") / 20) : 1.12, v = a * Math.sin(x * 4 * Math.PI); return .5 + .42 * Math.max(-c, Math.min(c, v)); },
};
function rackScreen(id, get) {
  if (!RACK_PIC[id]) return null;
  const line = sv("path", { class: "sl" }), fill = sv("path", { class: "sf" }), W = 240, H = 72;
  const mid = ["od", "dist", "crush", "rumble", "trem", "ring", "out", "flfo"].includes(id) ? H / 2 : H;
  const el = h("div", { class: "scope", "aria-hidden": "true" }, sv("svg", { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none" }, sv("path", { class: "sg", d: "M60 0V72M120 0V72M180 0V72M0 36H240" }), fill, line));
  el.draw = () => {
    const p = RACK_PIC[id](get);
    if (p.bars) { line.setAttribute("d", ""); fill.setAttribute("class", "sb"); fill.setAttribute("d", p.bars.map(([x, v, up]) => { const a = v * H * (up ? .48 : .92), w = 2.6; return `M${(x * W).toFixed(1)} ${(up > 0 ? H / 2 - a : up < 0 ? H / 2 : H - a).toFixed(1)}h${w}v${a.toFixed(1)}h-${w}z`; }).join("")); return; }
    let d = ""; for (let i = 0; i <= 240; i++) d += `${i ? "L" : "M"}${i} ${(H - 2 - p(i / 240) * (H - 4)).toFixed(1)}`;
    line.setAttribute("d", d); fill.setAttribute("d", `${d}L${W} ${mid}L0 ${mid}z`);
  };
  el.draw();
  return el;
}
