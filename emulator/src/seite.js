/* WASP CHOPPER, the page's own moving parts: the FM-1 as pixel art you can turn, the button that plays the voice, the folds.
 * The FM-1 is a sprite stack (a technique from danielwh2/sprite-stacking, MIT): flat slices from the ground up, each turned
 * by the same angle, squashed for the camera's pitch and lifted a pixel; every picture is worked out pixel by pixel. */
{
const $ = (s) => document.querySelector(s), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const cv = $("#fm"), g = cv.getContext("2d"), W = 154, L = 100, H = 12, Q = .72, K = .15;
const rgb = (c) => 0xff000000 | (c & 255) << 16 | c & 0xff00 | c >> 16, vox = new Uint32Array(W * L * H);
const X = (x) => Math.round(x * K + 2), Y = (y) => Math.round(y * K + 2);           // the panel's own measures (1000 x 640)
function box(x, y, w, h, z0, z1, c, r = 0) {
  c = rgb(c);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const a = Math.max(r - i - .5, i + .5 - w + r, 0), b = Math.max(r - j - .5, j + .5 - h + r, 0);
    if (a * a + b * b <= r * r || !r) for (let z = z0; z <= z1; z++) vox[(z * L + y + j) * W + x + i] = c;
  }
}
const wipe = (x, y, w, h, z0, z1) => { for (let z = z0; z <= z1; z++) for (let j = 0; j < h; j++) vox.fill(0, (z * L + y + j) * W + x, (z * L + y + j) * W + x + w); };
// the shell, its lighter edge, the trays
box(2, 2, 150, 96, 0, 4, 0x211e18, 7); box(2, 2, 150, 96, 5, 5, 0x7a7364, 7); box(2, 2, 150, 96, 6, 6, 0x7a7364, 7); box(3, 3, 148, 94, 6, 6, 0x474237, 6);
box(X(36), Y(340), 139, 41, 6, 6, 0x17140f, 3); box(X(568), Y(160), 60, 21, 6, 6, 0x17140f, 3); box(X(58), Y(258), 32, 9, 6, 6, 0x17140f, 2);
// knobs with their marks
for (const [x, y] of [[105, 100], [215, 100], [105, 205], [215, 205], [610, 100], [714, 100], [818, 100], [922, 100]]) {
  const a = X(x) - 4, b = Y(y) - 4; box(a, b, 8, 8, 7, 9, 0x17140f, 4); box(a, b, 8, 8, 10, 10, 0x2b2720, 4); box(a + 3, b + 1, 2, 3, 10, 10, 0xfbd200);
}
const btn = (x, y, w, h, c) => { box(X(x), Y(y), w, h, 7, 7, c, 1); };
btn(72, 268, 13, 6, 0x7a7364); btn(170, 268, 13, 6, 0x7a7364);
for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) btn(582 + i * 63, 174 + r * 62, 8, 7, r && i === 4 ? 0xfbd200 : r && i === 5 ? 0xff7332 : 0x7a7364);
// keys: 16 below, 11 above; a key held goes down and lights up
const PIT = 904 / 16, keys = [...Array.from({ length: 16 }, (_, i) => [X(48 + i * PIT + 8), Y(456), 7, 21]), ...[0, 1, 2, 4, 5, 7, 8, 9, 11, 12, 14].map((a) => [X(48 + (a + 1) * PIT - 22), Y(356), 7, 13])];
const lit = new Float32Array(27);
function key(i) {
  const [x, y, w, h] = keys[i], on = lit[i] > .25, up = i < 16; wipe(x, y, w, h, 7, 9);
  if (on) box(x, y, w, h, 7, 8, up ? 0xfbd200 : 0xff7332, 3); else { box(x, y, w, h, 7, 8, up ? 0xb8b19e : 0x7a7364, 3); box(x, y, w, h, 9, 9, up ? 0xecebe6 : 0xb8b19e, 3); }
}
for (let i = 0; i < 27; i++) key(i);
// the screen: his graffiti; the voice's waveform while it plays
const SX = X(418) - 17, SY = Y(162) - 17, S = 30; box(SX, SY, 34, 34, 7, 7, 0x000000, 3);
let logo = null;
function screen(t) {
  const at = (7 * L + SY + 2) * W + SX + 2;
  if (t === null) { if (logo) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) vox[at + y * W + x] = logo[y * S + x]; return; }
  for (let x = 0; x < S; x++) { const n = x >> 1, h = 1 + Math.abs(Math.sin(n * 2.3) * Math.cos(n * .9 + 1)) * 11, now = Math.floor(t * 8) % 15 === n;
    for (let y = 0; y < S; y++) vox[at + y * W + x] = rgb(Math.abs(y - 15) < h && x % 2 === 0 ? (now ? 0xffffff : 0xfbd200) : now ? 0x3f3200 : 0); }
}
const pic = new Image(); pic.onload = () => {
  const c = document.createElement("canvas"); c.width = c.height = S; const q = c.getContext("2d", { willReadFrequently: true }); q.imageSmoothingQuality = "high"; q.drawImage(pic, 0, 0, S, S);
  logo = new Uint32Array(q.getImageData(0, 0, S, S).data.buffer).map((p) => { const m = Math.max(p & 255, p >> 8 & 255); return m < 70 ? rgb(0) : (p >> 8 & 255) < 150 && (p & 255) > 170 ? rgb(0xff7332) : m < 160 ? rgb(0x8a6e00) : rgb(0xfbd200); }); screen(null); draw();
}; pic.src = cv.dataset.screen;

const n = Math.ceil(Math.hypot(W, L)) + 2, h = Math.ceil(n * Q) + H + 2; cv.width = n; cv.height = h;
const im = g.createImageData(n, h), o = new Uint32Array(im.data.buffer);
let turn = -.42, spin = 0, drag = null, seen = true, playing = null, last = 0;
function draw() {
  const C = Math.cos(turn), Z = Math.sin(turn); o.fill(0);
  for (let y = 0; y < h; y++) for (let x = 0; x < n; x++) for (let z = H - 1; z >= 0; z--) {   // the top slice first, stop at the first hit
    const a = x - (n - 1) / 2, b = (y - (h - 2 - n * Q / 2) + z) / Q, u = Math.round(C * a + Z * b + (W - 1) / 2), v = Math.round(-Z * a + C * b + (L - 1) / 2);
    if (u >= 0 && u < W && v >= 0 && v < L) { const p = vox[(z * L + v) * W + u]; if (p) { o[y * n + x] = p; break; } }
  }
  g.putImageData(im, 0, 0);
}
// whole device pixels only, or the squares come out uneven
const fit = () => { const d = devicePixelRatio || 1, w = cv.parentNode.clientWidth, m = Math.max(1, Math.floor(Math.min(w, 760) * d / n)); cv.style.width = n * m / d + "px";
  const art = $(".hero-art"), aw = innerWidth > 820 ? Math.min(innerWidth * .4, innerHeight * .64, 690) : Math.min(innerWidth * .7, innerHeight * .37); art.style.width = 172 * Math.max(1, Math.floor(aw * d / 172)) / d + "px"; };
addEventListener("resize", fit); fit(); draw();
const SEQ = [0, 1, 4, 3, 8, 9, 4, 11, 0, 4, 2, 4, 8, 12, 14, 12]; let beat = -1;
function frame(ms) {
  if (!seen) return; requestAnimationFrame(frame); if (ms - last < 62) return; const dt = Math.min(.2, (ms - last) / 1000); last = ms;   // sixteen pictures a second
  if (drag === null) { spin *= Math.exp(-dt * 3); turn += spin * dt; if (!calm && Math.abs(spin) < .05) turn += (-.42 + Math.sin(ms / 2600) * .3 - turn) * Math.min(1, dt * 1.2); }
  if (playing !== null) { const t = (ms - playing) / 1000, b = Math.floor(t * 170 / 60 * 4) % 16; if (b !== beat) { beat = b; lit[SEQ[b]] = 1; if (b % 3 === 0) lit[16 + b * 7 % 11] = 1; } screen(t); }
  for (let i = 0; i < 27; i++) if (lit[i] > 0) { lit[i] = Math.max(0, lit[i] - dt * 6); key(i); }
  draw();
}
new IntersectionObserver((e) => { const was = seen; seen = e[e.length - 1].isIntersecting; if (seen && !was) requestAnimationFrame(frame); }).observe(cv); requestAnimationFrame(frame);
cv.addEventListener("pointerdown", (e) => { drag = e.clientX; spin = 0; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* gone already */ } });
cv.addEventListener("pointermove", (e) => { if (drag === null) return; const d = (e.clientX - drag) * .009; drag = e.clientX; turn -= d; spin = -d * 25; });
for (const k of ["pointerup", "pointercancel"]) cv.addEventListener(k, () => { drag = null; });
cv.addEventListener("keydown", (e) => { const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (d) { e.preventDefault(); spin = d * 2; } });

/* the voice from the first picture: the same player as the keys further down */
const hero = $("#heroPlay"), play = $("#taPlay");
hero.addEventListener("click", () => play.click());
new MutationObserver(() => { const on = !/^(Abspielen|Play)$/.test(play.textContent.trim()); if (on === (playing !== null)) return; playing = on ? performance.now() : null; hero.setAttribute("aria-pressed", on); if (!on) { screen(null); draw(); } }).observe(play, { childList: true, characterData: true, subtree: true });

/* a link into a fold opens it */
const open = (id) => { const f = id && document.getElementById(id)?.closest("details.fold"); if (f && !f.open) { f.open = true; return f; } };
addEventListener("click", (e) => { const a = e.target.closest?.('a[href^="#"]'); if (a) { open(a.hash.slice(1)); if (a.closest(".top details")) $(".top details").open = false; } }, true);
addEventListener("hashchange", () => open(location.hash.slice(1))); if (open(location.hash.slice(1))) document.getElementById(location.hash.slice(1)).scrollIntoView();
for (const f of document.querySelectorAll("details.fold")) f.addEventListener("toggle", () => dispatchEvent(new Event("resize")));
}
