/* WASP CHOPPER, the page's moving parts: Lenis (scroll), GSAP ScrollTrigger (the tour), three.js (the FM-1 in 3D, its
 * measures the emulator panel's, 1000 x 640), the tape an adaptation of React Bits' ScrollVelocity (reactbits.dev).
 * Built with three 0.170.0, gsap 3.12.7, lenis 1.3.4: esbuild stage.js --bundle --minify --format=iife --outfile=../../lib/stage.js */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
gsap.registerPlugin(ScrollTrigger);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---- scroll */
const lenis = new Lenis({ autoRaf: false, anchors: { offset: -56 } });
lenis.on("scroll", ScrollTrigger.update);
gsap.ticker.add((t) => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);

/* ---- the tape: runs with the page, faster and leaning as you scroll; still while nothing scrolls */
for (const tape of $$(".tape")) {
  const run = $(".tape-run", tape), one = run.firstElementChild;
  while (run.children.length < 10) { const c = one.cloneNode(true); c.setAttribute("aria-hidden", "true"); run.append(c); }
  let w = 1, x = 0, skew = 0, seen = false;
  new ResizeObserver(() => { w = one.offsetWidth || 1; }).observe(one);
  new IntersectionObserver((e) => { seen = e[0].isIntersecting; }).observe(tape);
  if (!calm) gsap.ticker.add(() => {
    const v = lenis.velocity || 0;
    if (!seen || (Math.abs(v) < .02 && Math.abs(skew) < .02)) return;
    x = ((x - v * 1.1) % w + w) % w;
    skew += (Math.max(-9, Math.min(9, -v * .22)) - skew) * .14;
    run.style.transform = `translate3d(${(x - w).toFixed(1)}px,0,0) skewX(${skew.toFixed(2)}deg)`;
  });
}

/* ---- the FM-1 */
const stage = $("#stage"), canvas = $("#fm3d");
function rounded(w, h, r, seg) {
  r = Math.min(r, w / 2 - .004, h / 2 - .004);
  const p = [];
  for (let q = 0; q < 4; q++) for (let i = 0; i <= seg; i++) {
    const a = Math.PI / 2 * (q + i / seg), cx = (q === 0 || q === 3 ? 1 : -1) * (w / 2 - r), cy = (q < 2 ? 1 : -1) * (h / 2 - r);
    p.push(new THREE.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
  }
  return new THREE.Shape(p);
}
function slab(w, h, r, d, b, seg = 10) {
  const g = new THREE.ExtrudeGeometry(rounded(w - 2 * b, h - 2 * b, r - b, seg), { depth: Math.max(.001, d - 2 * b), bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: seg });
  g.translate(0, 0, b);
  return g;
}
const X = (x) => (x - 500) / 100, Yp = (y) => (320 - y) / 100;       // panel to scene
const SHOTS = ["logo", "perform", "voice", "voicefx", "hot"];

function buildFM1() {
  const fm = new THREE.Group(), P = {};
  const m = (c, rough, metal = 0, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: rough, metalness: metal, ...o });
  const body = m(0x34373c, .46, .25, { clearcoat: .25, clearcoatRoughness: .5 }), tray = m(0x15171a, .8), rub = m(0x141517, .62), btn = m(0x26292d, .55, 0, { clearcoat: .2 });
  // the shell, in two halves, a board between them
  P.back = new THREE.Mesh(slab(9.92, 6.32, .44, .42, .1, 16), m(0x24262a, .55, .25)); P.back.position.z = -.84; fm.add(P.back);
  P.front = new THREE.Group(); fm.add(P.front);
  const face = new THREE.Mesh(slab(9.92, 6.32, .44, .42, .1, 16), body); face.position.z = -.42; P.front.add(face);
  P.board = new THREE.Group(); P.board.position.z = -.5; fm.add(P.board);
  const pc = document.createElement("canvas"); pc.width = 1024; pc.height = 640; const c = pc.getContext("2d");
  c.fillStyle = "#1a1405"; c.fillRect(0, 0, 1024, 640); c.strokeStyle = "#a88a08"; c.lineWidth = 3;
  let rs = 23; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) { let x = rnd() * 1024, y = rnd() * 640; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 3; k++) { const d = 40 + rnd() * 150, a = Math.round(rnd() * 8) * Math.PI / 4; x += Math.cos(a) * d; y += Math.sin(a) * d; c.lineTo(x, y); } c.stroke(); c.beginPath(); c.arc(x, y, 6, 0, 7); c.stroke(); }
  const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace;
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(9.2, 5.7, .06), [tray, tray, tray, tray, m(0xffffff, .5, .3, { map: pt }), tray]); P.board.add(pcb);
  for (const [x, y, w, h] of [[-.8, 1.4, 1.2, 1.2], [1.6, 1.9, .8, .6], [2.8, .9, .6, .9], [-3.2, .6, 1, .5], [.9, .2, .5, .5]]) { const q = new THREE.Mesh(slab(w, h, .04, .14, .01, 2), rub); q.position.set(x, y, .03); P.board.add(q); }
  // trays
  for (const [x, y, w, h, r] of [[58, 258, 210, 58, 14], [568, 160, 400, 140, 18], [36, 340, 928, 270, 18]]) { const t = new THREE.Mesh(slab(w / 100, h / 100, r / 100, .02, 0), tray); t.position.set(X(x + w / 2), Yp(y + h / 2), 0); P.front.add(t); }
  // printed labels
  const lc = document.createElement("canvas"); lc.width = 2000; lc.height = 1280; const l = lc.getContext("2d");
  l.fillStyle = "#ecebe6"; l.textAlign = "center"; l.font = "600 34px 'Hanken Grotesk', Arial, sans-serif";
  const KN = [["MASTER", 105, 100, 24], ["SELECT", 215, 100, 24], ["PRESETS", 105, 205, 24], ["ALGORITHM", 215, 205, 24], ["KNOB1", 610, 100, 22], ["KNOB2", 714, 100, 22], ["KNOB3", 818, 100, 22], ["KNOB4", 922, 100, 22]];
  for (const [n, x, y, r] of KN) l.fillText(n, x * 2, (y - r - 12) * 2);
  const lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace; lt.anisotropy = 8;
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(10, 6.4), new THREE.MeshBasicMaterial({ map: lt, transparent: true, depthWrite: false })); lab.position.z = .012; P.front.add(lab);
  // knobs
  P.knobs = KN.map(([, x, y, r]) => {
    const g = new THREE.Group(), R = r / 100;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(R + .05, R + .05, .03, 40), tray); ring.rotation.x = Math.PI / 2; ring.position.z = .015;
    const pts = [[0, .5], [R * .8, .5], [R * .9, .46], [R, .08], [R, .03]].map((p) => new THREE.Vector2(...p));
    const cap = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), rub); cap.rotation.x = Math.PI / 2; cap.material.side = THREE.DoubleSide;
    const ind = new THREE.Mesh(new THREE.BoxGeometry(.035, R * .62, .02), new THREE.MeshBasicMaterial({ color: 0xffd400 })); ind.position.set(0, R * .48, .505);
    g.add(ring, cap, ind); g.position.set(X(x), Yp(y), 0); fm.add(g); return g;
  });
  // buttons, their words
  P.btns = {};
  const word = (t, w, h) => { const k = document.createElement("canvas"); k.width = w * 200; k.height = h * 200; const q = k.getContext("2d"); q.fillStyle = "#ecebe6"; q.textAlign = "center"; q.textBaseline = "middle"; q.font = `600 ${t.length > 5 ? 24 : 30}px 'Hanken Grotesk', Arial, sans-serif`; t.split(" ").forEach((s, i, a) => q.fillText(s, k.width / 2, k.height / 2 + (i - (a.length - 1) / 2) * 27)); const tx = new THREE.CanvasTexture(k); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; return tx; };
  const addB = (n, x, y, w, h) => { const g = new THREE.Group(), q = new THREE.Mesh(slab(w / 100, h / 100, .09, .17, .025, 6), btn.clone()); const t = new THREE.Mesh(new THREE.PlaneGeometry(w / 100, h / 100), new THREE.MeshBasicMaterial({ map: word(n, w / 100, h / 100), transparent: true, depthWrite: false })); t.position.z = .176; g.add(q, t); g.position.set(X(x + w / 2), Yp(y + h / 2), .02); g.userData.m = q.material; g.userData.t = t.material; P.btns[n] = g; fm.add(g); };
  addB("OCT-", 72, 268, 82, 38); addB("OCT+", 170, 268, 82, 38);
  ["FX", "SEL", "ENV", "LFO", "EDIT", "GLO"].forEach((n, i) => addB(n, 582 + i * 63, 174, 54, 48));
  ["HOME", "SAVE", "ARP", "SEQ", "PLAY STOP", "REC"].forEach((n, i) => addB(n, 582 + i * 63, 236, 54, 48));
  // keys
  const pitch = 904 / 16, kw = pitch * .78, mk = (x, y, h, col) => { const q = new THREE.Mesh(slab(kw / 100, h / 100, kw / 200, .26, .05, 10), m(col, .5, 0, { clearcoat: .35, clearcoatRoughness: .4 })); q.position.set(X(x), Yp(y + h / 2), .02); fm.add(q); return q; };
  P.white = Array.from({ length: 16 }, (_, i) => mk(48 + i * pitch + pitch / 2, 340 + 270 * .43, 270 * .52, 0xdcdcda));
  P.black = [0, 1, 2, 4, 5, 7, 8, 9, 11, 12, 14].map((a) => mk(48 + (a + 1) * pitch, 340 + 270 * .06, 270 * .33, 0xbfc0c2));
  // the screen
  P.screen = new THREE.Group(); P.screen.position.set(X(418), Yp(162), 0); fm.add(P.screen);
  const bez = new THREE.Mesh(slab(2.36, 2.36, .26, .07, .02, 12), m(0x060607, .12, .1, { clearcoat: 1, clearcoatRoughness: .08 })); P.screen.add(bez);
  const sc = document.createElement("canvas"); sc.width = sc.height = 240; const sx = sc.getContext("2d"); sx.fillRect(0, 0, 240, 240);
  const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace; st.magFilter = THREE.NearestFilter; st.generateMipmaps = true; st.minFilter = THREE.LinearMipmapLinearFilter; st.anisotropy = 8;
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: st, toneMapped: false })); sm.position.z = .076; P.screen.add(sm);
  P.glow = new THREE.PointLight(0xffc400, 5, 5, 1.6); P.glow.position.set(0, 0, 1); P.screen.add(P.glow);
  // its sockets at the back edge
  for (const [x, w, h] of [[-3.6, .32, .32], [-2.9, .32, .32], [3.4, .5, .18]]) { const s = new THREE.Mesh(new THREE.BoxGeometry(w, .06, h), m(0x020202, .4, .6)); s.position.set(x, 3.155, -.42); P.back.add(s); s.position.z += .42; }
  return { fm, P, sc, sx, st };
}

/* the place: a concrete wall with his graffiti, sprayed on as the page opens, and beside it a wall of sound the camera
 * tracks along. Its measures are those of the view 31 away from the camera (it stands at z -7). */
const FAR = 31;
function buildWorld() {
  const g = new THREE.Group(), W = { g, on: 1 }, lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
  let rs = 7; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
  // concrete: stains, pores, the joints of its slabs
  const wc = document.createElement("canvas"); wc.width = wc.height = 512; const c = wc.getContext("2d");
  c.fillStyle = "#77756e"; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 70; i++) { const x = rnd() * 512, y = rnd() * 512, r = 30 + rnd() * 110, q = c.createRadialGradient(x, y, 0, x, y, r), d = rnd() < .6; q.addColorStop(0, d ? "rgba(30,28,24,.22)" : "rgba(190,186,172,.12)"); q.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = q; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (let i = 0; i < 5200; i++) { c.fillStyle = rnd() < .5 ? "rgba(0,0,0,.2)" : "rgba(255,255,240,.09)"; c.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 2, 1 + rnd() * 2); }
  c.fillStyle = "rgba(0,0,0,.6)"; c.fillRect(0, 0, 512, 3); c.fillRect(0, 0, 3, 512); for (const [x, y] of [[60, 60], [452, 60], [60, 452], [452, 452]]) { c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); }
  const wt = new THREE.CanvasTexture(wc); wt.colorSpace = THREE.SRGBColorSpace; wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(20, 5); wt.anisotropy = 4;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(160, 40), lam(0x4a4842, { map: wt })); wall.position.x = 40; g.add(wall);
  // the graffiti: black is the bare wall; a mask holds what the can has reached
  const mc = document.createElement("canvas"); mc.width = 517; mc.height = 472; W.mx = mc.getContext("2d"); W.mt = new THREE.CanvasTexture(mc);
  const at = new THREE.Texture(); at.colorSpace = THREE.SRGBColorSpace; at.anisotropy = 8; W.at = at;
  W.art = new THREE.Mesh(new THREE.PlaneGeometry(1, 943 / 1034), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: at }, mask: { value: W.mt }, on: { value: 1 } },
    vertexShader: "varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec2 u; uniform sampler2D map, mask; uniform float on;
      void main() { vec3 c = texture2D(map, u).rgb; float m = texture2D(mask, u).r, k = max(c.r, max(c.g, c.b));
        float wet = m * (1. - m) * 4.; gl_FragColor = vec4(c * on * (1. + wet * .5), smoothstep(.01, .06, k) * smoothstep(.12, .6, m)); #include <colorspace_fragment>
      }`.replace("#include", "\n#include") }));
  W.art.position.z = .03; g.add(W.art);
  // the sound: cabinets five high, their cones move with the kick
  const COLS = 22, ROWS = 5, cw = 3.1, ch = 2.55, n = COLS * ROWS, M = new THREE.Matrix4();
  W.stack = new THREE.Group(); g.add(W.stack);
  const cab = new THREE.InstancedMesh(slab(cw - .08, ch - .08, .1, 2.2, .05, 3), lam(0x23221f), n), frame = new THREE.InstancedMesh(new THREE.TorusGeometry(1, .07, 8, 40), lam(0x5a574e), n * 2);
  const cone = new THREE.InstancedMesh(new THREE.LatheGeometry([[.3, -.3], [.8, -.02], [.86, .05], [.93, .05], [.97, 0]].map((p) => new THREE.Vector2(...p)), 36).rotateX(Math.PI / 2), lam(0x3b3933, { side: THREE.DoubleSide }), n * 2);
  const cap = new THREE.InstancedMesh(new THREE.SphereGeometry(.34, 20, 10), lam(0xb08f00), n * 2);
  W.sp = []; let k = 0;
  for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) {
    const x = i * cw + cw / 2, y = j * ch + ch / 2, z = (rnd() - .5) * .5; cab.setMatrixAt(k++, M.makeTranslation(x, y, z));
    if (j === 4) for (const d of [-.72, .72]) W.sp.push([x + d, y, 2.24 + z, .56, 0]); else W.sp.push([x, y, 2.24 + z, 1.06, 1]);
  }
  W.sp.forEach(([x, y, z, r], i) => frame.setMatrixAt(i, M.makeScale(r, r, r).setPosition(x, y, z)));
  for (const q of [cab, frame, cone, cap]) { if (q !== cab) q.count = W.sp.length; q.frustumCulled = false; W.stack.add(q); }
  W.pump = (a) => { W.sp.forEach(([x, y, z, r, big], i) => { const d = a * (big ? .16 : .05); cone.setMatrixAt(i, M.makeScale(r, r, r).setPosition(x, y, z + d)); cap.setMatrixAt(i, M.setPosition(x, y, z - .3 * r + d)); }); cone.instanceMatrix.needsUpdate = cap.instanceMatrix.needsUpdate = true; };
  W.pump(0);
  // light through haze: a fan of beams, two of them real lights that sweep over the cabinets
  const bg = new THREE.PlaneGeometry(1, 1).translate(0, -.5, 0);
  W.beams = [[-.42, 0xfbd200], [-.12, 0xfff3d6], [.12, 0xff7332], [.34, 0xfbd200], [.5, 0xfff3d6]].map(([x, col], i) => {
    const b = new THREE.Mesh(bg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(col) }, a: { value: 0 }, t: { value: 0 } },
      vertexShader: "varying vec2 u; void main() { u = vec2(position.x * 2., -position.y); vec3 p = position; p.x *= mix(.05, 1., u.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }",
      fragmentShader: "varying vec2 u; uniform vec3 c; uniform float a, t; void main() { float e = 1. - abs(u.x), h = .8 + .2 * sin(u.y * 9. - t * .7 + u.x * 2.) * sin(u.y * 4. + t * .4); gl_FragColor = vec4(c, e * e * (3. - 2. * e) * pow(1. - u.y, 1.6) * h * a); }" }));
    b.position.z = 3.4; b.userData = { x, i }; b.renderOrder = 2; g.add(b); return b;
  });
  W.spots = [0xffc400, 0xff7332].map((col) => { const l = new THREE.SpotLight(col, 900, 40, .5, .8, 1.6); l.position.z = 9; g.add(l, l.target); return l; });
  // dust in the beams
  const N = 260, dp = new Float32Array(N * 3); for (let i = 0; i < N; i++) { dp[i * 3] = rnd() - .5; dp[i * 3 + 1] = rnd() - .5; dp[i * 3 + 2] = 3 + rnd() * 5; }
  W.dust = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(dp, 3)), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, on: { value: 1 }, px: { value: 1 }, wx: { value: 0 } },
    vertexShader: "uniform float t, px, wx; varying float f; void main() { vec3 p = position; float s = fract(p.z * 7.31); p.x = fract(p.x + .5 + t * .006 * (s + .3) - wx * .05 * (.6 + s)) - .5; p.y = fract(p.y + .5 + sin(t * .3 + s * 40.) * .01 + t * .004) - .5; f = (.5 + .5 * sin(t * (.4 + s) + s * 60.)) * smoothstep(.5, .4, abs(p.x)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); gl_PointSize = px * (1.2 + 2.4 * s); }",
    fragmentShader: "varying float f; uniform float on; void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(1., .87, .5, smoothstep(.5, .1, d) * f * .55 * on); }" }));
  W.dust.frustumCulled = false; W.dust.renderOrder = 3; g.add(W.dust);
  /* the can: WASP in broad strokes, then the tag CHOPPER; 0..1 */
  const zig = (x0, x1, y0, y1, k, r) => (t) => { const q = t * k, i = Math.floor(q), f = q - i; return [x0 + (x1 - x0) * t, i % 2 ? y1 + (y0 - y1) * f : y0 + (y1 - y0) * f, r]; };
  const wasp = zig(-10, 527, 0, 262, 9, 50), tag = zig(0, 527, 298, 466, 19, 24); let done = 0;
  W.spray = (t) => {
    const x = W.mx; if (t >= 1) { if (done < 1) { x.fillStyle = "#fff"; x.fillRect(0, 0, 517, 472); W.mt.needsUpdate = true; } done = 1; return; }
    for (; done < t; done += .0022) {
      const [px, py, r] = done < .56 ? wasp(done / .56) : tag((done - .56) / .44), q = x.createRadialGradient(px, py, r * .3, px, py, r); q.addColorStop(0, "rgba(255,255,255,.75)"); q.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = q; x.fillRect(px - r, py - r, 2 * r, 2 * r); x.fillStyle = "rgba(255,255,255,.8)";
      for (let i = 0; i < 3; i++) { const a = Math.random() * 7, d = r * (.7 + Math.random() * .9); x.fillRect(px + Math.cos(a) * d, py + Math.sin(a) * d, 1.6, 1.6); }
    }
    W.mt.needsUpdate = true;
  };
  return W;
}

function startStage() {
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, .1, 100);
  const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(new RoomEnvironment(), .04).texture; S.environmentIntensity = .42;
  const key = new THREE.DirectionalLight(0xfff3d6, 2.6), rim = new THREE.PointLight(0xff6a22, 260, 40, 1.8), rim2 = new THREE.PointLight(0xffd400, 170, 40, 1.8);
  key.position.set(-4, 7, 9); rim.position.set(9, -3, -2.5); rim2.position.set(-9, 5, -3); S.add(key, rim, rim2);
  const { fm, P, sx, st } = buildFM1(), rig = new THREE.Group(); rig.add(fm); S.add(rig);
  fm.traverse((o) => { if (o.material) for (const q of [o.material].flat()) q.fog = false; });
  S.fog = new THREE.Fog(0x000000, 26, 66);
  const world = buildWorld(); world.g.position.z = 24 - FAR; S.add(world.g);
  world.g.traverse((o) => o.layers.set(1)); S.traverse((o) => { if (o.isLight) o.layers.enableAll(); }); R.autoClear = false;   // two passes: the place never cuts into the FM-1
  let spray = calm || scrollY > 200 ? 1 : 0, artOn = false;
  { const i = new Image(); i.src = $(".hero-art").currentSrc || $(".hero-art").src; i.onload = () => { world.at.image = i; world.at.needsUpdate = true; artOn = true; dirty = 3; }; world.art.visible = false; }
  const base = new Map(); fm.children.forEach((o) => base.set(o, o.position.z));

  /* the screen: the firmware's own pictures; a change glitches in */
  const pics = SHOTS.map((n) => { const i = new Image(); i.src = $(`[data-shot="${n}"]`)?.src || `media/shot_${n}.png`; i.onload = () => { if (n === SHOTS[show]) flip(show, true); }; return i; });
  let show = 0, gl = 0;
  function drawScreen(a) {
    const im = pics[show]; if (!im.complete || !im.naturalWidth) return;
    sx.fillStyle = "#000"; sx.fillRect(0, 0, 240, 240);
    if (a <= 0) sx.drawImage(im, 0, 0, 240, 240);
    else for (let y = 0; y < 240;) { const h = 4 + Math.random() * 16 | 0, d = Math.random() < .5 ? (Math.random() - .5) * 90 * a : 0; sx.drawImage(im, 0, y, 240, h, d, y, 240, h); if (Math.random() < .08 * a) { sx.fillStyle = "#cfcfd6"; sx.fillRect(0, y, 240, 2); } y += h; }
    st.needsUpdate = true;
  }
  function flip(n, force) { if (n === show && !force) return; show = n; gl = calm ? 0 : 1; drawScreen(gl); dirty = 3; }

  /* the light of a key or a button: 0..1 */
  const YEL = new THREE.Color(0xffb400), ORG = new THREE.Color(0xff6a22);
  const lit = (mat, v, c = YEL) => { mat.userData.c ||= mat.color.clone(); mat.color.copy(mat.userData.c).lerp(c, Math.min(1, v)); mat.emissive.copy(c); mat.emissiveIntensity = v * .38; };

  /* where it is: each stop of the tour. x,y in halves of the view, s its size in the view's width */
  const pose = { rx: -.92, ry: -.42, rz: .2, x: 0, y: 0, s: 1, fx: 0, fy: 0, cap: 1.25, wx: 0, wz: 0, wo: 1, ex: calm ? 0 : 1, step: 0, knob: 0 };
  let W = 1, H = 1, wide = true, vw = 1, vh = 1, dirty = 3, on = true;
  const mouse = { x: 0, y: 0, drag: 0 }, eased = { x: 0, y: 0, d: 0 };
  cam.position.z = 24;
  function size() {
    W = stage.clientWidth; H = stage.clientHeight; wide = W > 820;
    R.setPixelRatio(Math.min(devicePixelRatio, wide ? 1.75 : 2)); R.setSize(W, H, false);
    cam.aspect = W / H; cam.updateProjectionMatrix(); vh = 2 * 24 * Math.tan(14 * Math.PI / 180); vw = vh * cam.aspect; dirty = 3;
    // the graffiti where the picture stood: at the left edge (it is cut there), under the bar; the sound begins beside it
    const k = FAR / 24, h = vh * k, w = vw * k, aw = wide ? Math.min(h * .62 * 1034 / 943, w * .52) : Math.min(w, h * .5 * 1034 / 943), ah = aw * 943 / 1034, top = h / 2 - 60 / H * h;
    world.art.scale.setScalar(aw); world.art.position.set(-w / 2 + aw / 2, top - ah / 2, .03);
    world.stack.position.set(-w / 2 + aw + .9, -8.15, 0); world.dust.scale.set(w * 1.1, h, 1); world.dust.material.uniforms.px.value = R.getPixelRatio();
    for (const b of world.beams) { b.position.x = b.userData.x * w * 1.05; b.position.y = h / 2 + .6; b.scale.set(wide ? 6.5 : 4.2, h * 1.15, 1); }
    world.w = w; world.h = h;
  }
  /* fx, fy: the point of the panel that x, y hold (the camera comes close to it); w*: the place behind */
  const STOPS = () => wide ? [
    { rx: -.78, ry: -.5, rz: .16, x: .5, y: -.12, s: .5, fx: 0, fy: 0, cap: 1.25, wx: 0, wz: 0, wo: 1 },
    { rx: -.2, ry: .42, rz: -.05, x: .5, y: .02, s: 1.04, fx: -.82, fy: 1.4, cap: 2.6, wx: 15, wz: 2.5, wo: .8 },
    { rx: -.95, ry: -.42, rz: .2, x: .46, y: -.08, s: .92, fx: .2, fy: -.4, cap: 2.1, wx: 25, wz: 5, wo: .9 },
    { rx: -.5, ry: -.55, rz: .08, x: .42, y: -.03, s: .6, fx: 0, fy: 0, cap: 1.35, wx: 34, wz: 0, wo: 1 },
    { rx: -.62, ry: .5, rz: -.1, x: .5, y: .06, s: 1.12, fx: 1.9, fy: 1.5, cap: 2.6, wx: 44, wz: 4, wo: .8 },
    { rx: 0, ry: 0, rz: 0, x: 0, y: 0, s: .62, fx: 0, fy: 0, cap: 1.25, wx: 50, wz: -6, wo: 0 },
  ] : [
    { rx: -.74, ry: -.36, rz: .14, x: .06, y: -.1, s: .86, fx: 0, fy: 0, cap: 1.6, wx: 0, wz: 0, wo: 1 },
    { rx: -.2, ry: .36, rz: -.05, x: 0, y: .3, s: 2.3, fx: -.82, fy: 1.35, cap: 3, wx: 9, wz: 1, wo: .8 },
    { rx: -.9, ry: -.3, rz: .16, x: 0, y: .28, s: 1.7, fx: .1, fy: -.3, cap: 3, wx: 17, wz: 3, wo: .9 },
    { rx: -.5, ry: -.5, rz: .08, x: 0, y: .3, s: .98, fx: 0, fy: 0, cap: 1.6, wx: 26, wz: 0, wo: 1 },
    { rx: -.7, ry: .42, rz: -.1, x: 0, y: .3, s: 2, fx: 2.4, fy: 1.4, cap: 3, wx: 36, wz: 2, wo: .8 },
    { rx: 0, ry: 0, rz: 0, x: 0, y: .12, s: .92, fx: 0, fy: 0, cap: 1.6, wx: 42, wz: -6, wo: 0 },
  ];
  const SCREEN_AT = [0, 0, 1, 2, 4, 3];

  let tl;
  function tour() {
    tl?.scrollTrigger?.kill(); tl?.kill();
    const s = STOPS(); Object.assign(pose, s[0]);
    const steps = $$(".tour-step"), hero = $(".hero-copy"), shade = $(".tour-steps");
    gsap.set([hero, shade, ...steps], { clearProps: "all" });
    tl = gsap.timeline({ defaults: { ease: "power2.inOut", duration: 1 }, scrollTrigger: { trigger: "#tour", start: "top top", end: "bottom bottom", scrub: calm ? true : .6, invalidateOnRefresh: true } });
    tl.to(hero, { autoAlpha: 0, y: -60, duration: .5 }, 0).fromTo(shade, { "--shade": 0 }, { "--shade": 1, duration: .8 }, .3).to(shade, { "--shade": 0, duration: .6 }, (s.length - 2) * 1.7);
    for (let i = 1; i < s.length; i++) {
      const at = (i - 1) * 1.7;
      tl.to(pose, { ...s[i] }, at).to(pose, { step: i, duration: .01, ease: "none" }, at + .5);
      const e = steps[i - 1];
      if (e) { tl.fromTo(e, { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: .5 }, at + .55).fromTo($("h3", e), { clipPath: "inset(-10% 100% -20% 0)" }, { clipPath: "inset(-10% -5% -20% 0)", duration: .6 }, at + .55); if (i < s.length - 1) tl.to(e, { autoAlpha: 0, y: -50, duration: .4 }, at + 1.7); }
    }
    tl.to({}, { duration: .5 });
  }

  /* what plays on it, by the tour's step */
  let last = -1; const lv = { w: new Float32Array(16), b: new Float32Array(11) };
  const SEQ = [0, 1, 4, 3, 8, 9, 4, 11, 0, 4, 2, 4, 8, 12, 14, 12];
  let t0 = performance.now(), beat = -1, up = calm ? 1 : 0;
  const hold = new THREE.Vector3();
  function place(t, dt) {
    const w = world, o = pose.wo; w.g.visible = o > .005; if (!w.g.visible) return;
    if (artOn) { w.art.visible = true; if (spray < 1) spray = scrollY > innerHeight * .6 ? 1 : Math.min(1, spray + dt / 2.7); w.spray(spray); }
    up = Math.min(1, up + dt / 1.8); const rise = up * up * (3 - 2 * up);      // the lights come up
    w.g.position.set(-pose.wx, 0, 24 - FAR + pose.wz); S.fog.far = 29 + 37 * o * o; w.art.material.uniforms.on.value = Math.min(1, o * 1.2);
    const kick = calm ? 0 : Math.exp(-((t * 170 / 60) % 1) * 5); w.pump(kick);
    w.beams.forEach((b) => { const { i } = b.userData; b.position.x = pose.wx + b.userData.x * w.w * 1.05; b.rotation.z = -b.userData.x * .5 + (calm ? 0 : Math.sin(t * (.31 + i * .07) + i * 1.9) * .32); b.material.uniforms.a.value = rise * o * (i % 2 ? .3 : .46); b.material.uniforms.t.value = calm ? 0 : t; });
    w.spots.forEach((l, i) => { const b = w.beams[i * 2 + 1]; l.position.x = b.position.x; l.position.y = w.h * .5; l.target.position.set(b.position.x + Math.sin(b.rotation.z) * w.h * .9, -1.5, 0); l.intensity = 900 * rise * o; });
    w.dust.position.x = pose.wx; const u = w.dust.material.uniforms; u.t.value = calm ? 0 : t; u.on.value = o * rise; u.wx.value = pose.wx / 3;
  }
  function frame() {
    if (!on) return;
    const now = performance.now(), dt = Math.min(.05, (now - t0) / 1000); t0 = now;
    const step = Math.round(pose.step);
    if (step !== last) { last = step; flip(SCREEN_AT[step] ?? 0); }
    if (gl > 0) { gl = Math.max(0, gl - dt * 1.7); drawScreen(gl); }
    if (!calm) {                         // a break at 170: a white key a 16th; VOICE: the black ones too
      const b = Math.floor(now / 1000 * 170 / 60 * 4) % 16;
      if (b !== beat) { beat = b; if (step !== 1 && step !== 4) lv.w[SEQ[b]] = 1; if (step === 3 || step === 0) { if (b % 3 === 0) lv.b[(b * 7) % 11] = 1; } }
    }
    for (let i = 0; i < 16; i++) { lv.w[i] *= Math.exp(-dt * 9); lit(P.white[i].material, lv.w[i]); }
    for (let i = 0; i < 11; i++) { lv.b[i] *= Math.exp(-dt * 7); lit(P.black[i].material, lv.b[i], ORG); }
    const Bn = { 1: ["PLAY STOP"], 2: ["PLAY STOP"], 3: ["HOME"], 4: ["FX"], 0: ["PLAY STOP"], 5: ["PLAY STOP", "HOME"] }[step] || [];
    for (const n in P.btns) { const on = Bn.includes(n); lit(P.btns[n].userData.m, on ? 1 : 0); P.btns[n].userData.t.color.setScalar(on ? 0 : 1); }
    pose.knob += ((step === 4 ? 1 : 0) - pose.knob) * Math.min(1, dt * 3);
    P.knobs.forEach((k, i) => { k.rotation.z = -(i > 3 ? pose.knob * (Math.sin(now / 700 + i * 1.3) * 1.2) : i === 2 ? pose.knob * 2 : 0) + (i === 0 ? -.8 : 0); });
    // in parts: the front up, the back down, every key at its own height
    const e = pose.ex;
    base.forEach((z, o) => { o.position.z = z; });
    if (e > 0) {
      P.back.position.z -= e * 2.6; P.board.position.z -= e * 1.1; P.screen.position.z += e * 3; P.front.position.z += e * .7;
      P.knobs.forEach((k, i) => { k.position.z += e * (2.2 + i * .28); }); Object.values(P.btns).forEach((k, i) => { k.position.z += e * (1.7 + (i % 6) * .22); });
      P.white.forEach((k, i) => { k.position.z += e * (1.5 + Math.abs(i - 7.5) * .2); }); P.black.forEach((k, i) => { k.position.z += e * (2.5 + Math.abs(i - 5) * .22); });
    }
    eased.x += (mouse.x - eased.x) * Math.min(1, dt * 5); eased.y += (mouse.y - eased.y) * Math.min(1, dt * 5); if (!mouse.down) mouse.drag *= Math.exp(-dt * 1.6); eased.d += (mouse.drag - eased.d) * Math.min(1, dt * 9);
    place(now / 1000, dt);
    const k = Math.max(0, 1 - Math.max(0, pose.step - 4));
    const fl = calm ? 0 : Math.sin(now / 1500) * .025 * k;
    const sc = Math.min(pose.s * vw / 10, vh * .1 * pose.cap); rig.scale.setScalar(sc);
    rig.rotation.set(pose.rx + eased.y * .12 * k, pose.ry + eased.x * .2 * k + eased.d, pose.rz);
    hold.set(pose.fx, pose.fy, 0).applyEuler(rig.rotation).multiplyScalar(sc);
    rig.position.set(pose.x * vw / 2 - hold.x, pose.y * vh / 2 + fl * vh * .3 - hold.y, -hold.z);
    if (pose.step >= 4.9 && Math.abs(eased.d) < .001 && calm && --dirty < 0) return;
    R.clear(); if (world.g.visible) { cam.layers.set(1); R.render(S, cam); R.clearDepth(); }
    cam.layers.set(0); R.render(S, cam);
  }
  size(); tour(); drawScreen(0);
  let ow = innerWidth;
  addEventListener("resize", () => { size(); if (Math.abs(innerWidth - ow) > 2) { ow = innerWidth; tour(); ScrollTrigger.refresh(); } });
  new IntersectionObserver((e) => { on = e[0].isIntersecting; t0 = performance.now(); }).observe(stage);
  addEventListener("pointermove", (e) => { if (e.pointerType !== "touch") { mouse.x = e.clientX / W * 2 - 1; mouse.y = e.clientY / H * 2 - 1; } if (mouse.down) { mouse.drag += (e.clientX - mouse.px) / W * 5; mouse.px = e.clientX; } });
  canvas.addEventListener("pointerdown", (e) => { mouse.down = true; mouse.px = e.clientX; canvas.classList.add("grab"); });
  for (const n of ["pointerup", "pointercancel"]) addEventListener(n, () => { mouse.down = false; canvas.classList.remove("grab"); });
  gsap.ticker.add(frame);
  if (!calm) { gsap.to(pose, { ex: 0, duration: 2.1, ease: "expo.inOut", delay: .7 }); if (scrollY < 200) gsap.from(".hero-copy > *", { opacity: 0, y: 28, duration: .9, ease: "power3.out", stagger: .12, delay: .9, clearProps: "opacity,transform" }); }
  window.__stage = { pose, tl: () => tl, lenis };
}
/* (no WebGL, or it fails: the page as it stands, its steps under each other) */
try { startStage(); } catch (e) { console.warn("3D:", e); document.documentElement.classList.remove("has3d"); ScrollTrigger.refresh(); }

/* ---- the sections below: their big parts slide in once; without this script they simply stand there */
if (!calm) {
  for (const el of $$("[data-in]")) gsap.from(el, { y: 60, rotation: +el.dataset.in || 0, duration: .9, ease: "power3.out", clearProps: "transform", scrollTrigger: { trigger: el, start: "top 88%", once: true } });
  for (const h of $$(".band h2, .vox h2, .rack > h2")) gsap.fromTo(h, { clipPath: "inset(-10% 100% -20% 0)" }, { clipPath: "inset(-10% -5% -20% 0)", duration: 1, ease: "power3.out", clearProps: "clipPath", scrollTrigger: { trigger: h, start: "top 88%", once: true } });
  $$(".outro span").forEach((e, i) => gsap.fromTo(e, { xPercent: i ? 34 : -34 }, { xPercent: 0, ease: "none", scrollTrigger: { trigger: e.parentNode, start: "top bottom", end: "top 35%", scrub: true } }));
  const art = $(".flash-art"); if (art) gsap.fromTo(art, { yPercent: 12 }, { yPercent: -12, ease: "none", scrollTrigger: { trigger: art.parentNode, start: "top bottom", end: "bottom top", scrub: true } });
}
document.fonts?.ready.then(() => ScrollTrigger.refresh());
new ResizeObserver(() => { clearTimeout(window.__rf); window.__rf = setTimeout(() => ScrollTrigger.refresh(), 250); }).observe($("main"));
/* the bar on top: its link lit where you are */
const nav = $$(".top a[href^='#']");
for (const a of nav) { const t = $(a.getAttribute("href")); if (t) ScrollTrigger.create({ trigger: t, start: "top 40%", end: "bottom 40%", onToggle: (s) => a.toggleAttribute("aria-current", s.isActive) }); }
const menu = $(".top details"); menu?.addEventListener("click", (e) => { if (e.target.closest("a")) menu.open = false; });
