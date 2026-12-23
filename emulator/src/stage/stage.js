/* WASP CHOPPER, the page's moving parts: Lenis (scroll), GSAP ScrollTrigger (the tour), three.js (the FM-1 in 3D, its
 * measures the emulator panel's, 1000 x 640), the tape an adaptation of React Bits' ScrollVelocity (reactbits.dev). */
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

function startStage() {
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, .1, 100);
  const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(new RoomEnvironment(), .04).texture; S.environmentIntensity = .42;
  const key = new THREE.DirectionalLight(0xfff3d6, 2.6), rim = new THREE.PointLight(0xff6a22, 260, 40, 1.8), rim2 = new THREE.PointLight(0xffd400, 170, 40, 1.8);
  key.position.set(-4, 7, 9); rim.position.set(9, -3, -2.5); rim2.position.set(-9, 5, -3); S.add(key, rim, rim2);
  const { fm, P, sx, st } = buildFM1(), rig = new THREE.Group(); rig.add(fm); S.add(rig);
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
  const pose = { rx: -.92, ry: -.42, rz: .2, x: 0, y: 0, s: 1, ex: calm ? 0 : 1, step: 0, knob: 0 };
  let W = 1, H = 1, wide = true, vw = 1, vh = 1, dirty = 3, on = true;
  const mouse = { x: 0, y: 0, drag: 0 }, eased = { x: 0, y: 0, d: 0 };
  cam.position.z = 24;
  function size() {
    W = stage.clientWidth; H = stage.clientHeight; wide = W > 820;
    R.setPixelRatio(Math.min(devicePixelRatio, wide ? 1.75 : 2)); R.setSize(W, H, false);
    cam.aspect = W / H; cam.updateProjectionMatrix(); vh = 2 * 24 * Math.tan(14 * Math.PI / 180); vw = vh * cam.aspect; dirty = 3;
  }
  const STOPS = () => wide ? [
    { rx: -.78, ry: -.5, rz: .16, x: .5, y: -.12, s: .5 },
    { rx: -.18, ry: .32, rz: -.04, x: .42, y: -.03, s: .58 },
    { rx: -1.02, ry: -.14, rz: .06, x: .4, y: .02, s: .6 },
    { rx: -.5, ry: -.55, rz: .08, x: .42, y: -.03, s: .57 },
    { rx: -.42, ry: .46, rz: -.08, x: .42, y: -.03, s: .56 },
    { rx: 0, ry: 0, rz: 0, x: 0, y: 0, s: .62 },
  ] : [
    { rx: -.74, ry: -.36, rz: .14, x: .06, y: -.1, s: .86 },
    { rx: -.2, ry: .3, rz: -.04, x: 0, y: .3, s: 1.05 },
    { rx: -.95, ry: -.1, rz: .05, x: 0, y: .32, s: 1 },
    { rx: -.5, ry: -.5, rz: .08, x: 0, y: .3, s: .98 },
    { rx: -.4, ry: .42, rz: -.08, x: -.08, y: .3, s: 1.02 },
    { rx: 0, ry: 0, rz: 0, x: 0, y: .12, s: .92 },
  ];
  const SCREEN_AT = [0, 0, 1, 2, 4, 3];

  let tl;
  function tour() {
    tl?.scrollTrigger?.kill(); tl?.kill();
    const s = STOPS(); Object.assign(pose, s[0]);
    const steps = $$(".tour-step"), hero = $(".hero-copy"), art = $(".hero-art");
    gsap.set([hero, art, ...steps], { clearProps: "all" });
    tl = gsap.timeline({ defaults: { ease: "power2.inOut", duration: 1 }, scrollTrigger: { trigger: "#tour", start: "top top", end: "bottom bottom", scrub: calm ? true : .6, invalidateOnRefresh: true } });
    tl.to(hero, { autoAlpha: 0, y: -60, duration: .5 }, 0).to(art, { autoAlpha: 0, xPercent: -40, duration: .7 }, .05);
    for (let i = 1; i < s.length; i++) {
      const at = (i - 1) * 1.7;
      tl.to(pose, { ...s[i] }, at).to(pose, { step: i, duration: .01, ease: "none" }, at + .5);
      const e = steps[i - 1];
      if (e) { tl.fromTo(e, { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: .5 }, at + .55); if (i < s.length - 1) tl.to(e, { autoAlpha: 0, y: -50, duration: .4 }, at + 1.7); }
    }
    tl.to({}, { duration: .5 });
  }

  /* what plays on it, by the tour's step */
  let last = -1; const lv = { w: new Float32Array(16), b: new Float32Array(11) };
  const SEQ = [0, 1, 4, 3, 8, 9, 4, 11, 0, 4, 2, 4, 8, 12, 14, 12];
  let t0 = performance.now(), beat = -1;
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
    const k = Math.max(0, 1 - Math.max(0, pose.step - 4)), sc = pose.s * vw / 10;
    const fl = calm ? 0 : Math.sin(now / 1500) * .025 * k;
    rig.position.set(pose.x * vw / 2, pose.y * vh / 2 + fl * vh * .3, 0); rig.scale.setScalar(Math.min(sc, vh * .1 * (wide ? 1.25 : 1.6)));
    rig.rotation.set(pose.rx + eased.y * .12 * k, pose.ry + eased.x * .2 * k + eased.d, pose.rz);
    if (pose.step >= 4.9 && Math.abs(eased.d) < .001 && calm && --dirty < 0) return;
    R.render(S, cam);
  }
  size(); tour(); drawScreen(0);
  let ow = innerWidth;
  addEventListener("resize", () => { size(); if (Math.abs(innerWidth - ow) > 2) { ow = innerWidth; tour(); ScrollTrigger.refresh(); } });
  new IntersectionObserver((e) => { on = e[0].isIntersecting; t0 = performance.now(); }).observe(stage);
  addEventListener("pointermove", (e) => { if (e.pointerType !== "touch") { mouse.x = e.clientX / W * 2 - 1; mouse.y = e.clientY / H * 2 - 1; } if (mouse.down) { mouse.drag += (e.clientX - mouse.px) / W * 5; mouse.px = e.clientX; } });
  canvas.addEventListener("pointerdown", (e) => { mouse.down = true; mouse.px = e.clientX; canvas.classList.add("grab"); });
  for (const n of ["pointerup", "pointercancel"]) addEventListener(n, () => { mouse.down = false; canvas.classList.remove("grab"); });
  gsap.ticker.add(frame);
  if (!calm) gsap.to(pose, { ex: 0, duration: 2.1, ease: "expo.inOut", delay: .25 });
  window.__stage = { pose, tl: () => tl, lenis };
}
/* (no WebGL, or it fails: the page as it stands, its steps under each other) */
try { startStage(); } catch (e) { console.warn("3D:", e); document.documentElement.classList.remove("has3d"); ScrollTrigger.refresh(); }

/* ---- the sections below: their big parts slide in once; without this script they simply stand there */
if (!calm) {
  for (const el of $$("[data-in]")) gsap.from(el, { y: 60, rotation: +el.dataset.in || 0, duration: .9, ease: "power3.out", clearProps: "transform", scrollTrigger: { trigger: el, start: "top 88%", once: true } });
  const art = $(".flash-art"); if (art) gsap.fromTo(art, { yPercent: 12 }, { yPercent: -12, ease: "none", scrollTrigger: { trigger: art.parentNode, start: "top bottom", end: "bottom top", scrub: true } });
}
document.fonts?.ready.then(() => ScrollTrigger.refresh());
new ResizeObserver(() => { clearTimeout(window.__rf); window.__rf = setTimeout(() => ScrollTrigger.refresh(), 250); }).observe($("main"));
/* the bar on top: its link lit where you are */
const nav = $$(".top a[href^='#']");
for (const a of nav) { const t = $(a.getAttribute("href")); if (t) ScrollTrigger.create({ trigger: t, endTrigger: a.dataset.end || t, start: "top 40%", end: "bottom 40%", onToggle: (s) => a.toggleAttribute("aria-current", s.isActive) }); }
const menu = $(".top details"); menu?.addEventListener("click", (e) => { if (e.target.closest("a")) menu.open = false; });
