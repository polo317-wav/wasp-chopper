/* The FM-1 on a phone held upright (23 Dec 2026): its panel was cut off at the right, PLAY and KNOB1-4 out of sight. Under
 * 620 px the same drawing is set in a tall frame: the screen large with a knob column each side, KNOB1-4, the buttons, the
 * white keys in two rows of eight. Only places and sizes change; every control stays the one it was. For the emulator's
 * drawing and the live screen's (live.js) */
function tallPanel(svg, box, knobs, buttons, keys) {
  const W = 1000, H = 1690, PITCH = 120, KW = 104, X0 = 20;
  const back = [...svg.children].filter((e) => e.tagName === "rect");   /* body, OCT's tray, bezel, buttons' tray, keybed */
  const BACK = [[4, 4, 992, H - 8, 56], null, [220, 30, 560, 560, 40], [12, 764, 976, 296, 26], [12, 1072, 976, 600, 26]];
  const at = new Map();                          /* a control: [x, y of its middle, scale] */
  const knobAt = (k, x, y, s = 1.7) => at.set(k, [x - k.x * s, y - k.y * s, s]);
  knobAt(knobs.MASTER, 112, 130); knobAt(knobs.PRESETS, 112, 335); knobAt(knobs.SELECT, 888, 130); knobAt(knobs.ALGORITHM, 888, 335);
  for (let i = 0; i < 4; i++) knobAt(knobs["KNOB" + (i + 1)], 140 + 240 * i, 700, 1.9);
  const face = (c) => c.g.querySelector("rect"), num = (e, a) => +e.getAttribute(a);
  const btnAt = (label, x, y, s) => { const r = face(buttons[label]); at.set(buttons[label], [x - num(r, "x") * s, y - num(r, "y") * s, s]); };
  btnAt("OCT-", 26, 470, 2.1); btnAt("OCT+", 802, 470, 2.1);
  [ROW1, ROW2].forEach((row, q) => row.forEach((l, i) => btnAt(l, 30 + 160 * i, 780 + 140 * q, 2.6)));
  const keyAt = new Map();                       /* a key's face: x, y, width, height */
  WHITE_K.forEach((k, i) => keyAt.set(keys[k], [X0 + (i % 8) * PITCH + (PITCH - KW) / 2, i < 8 ? 1200 : 1498, KW, 158]));
  [0, 1, 2, 4, 5, 7, 8, 9, 11, 12, 14].forEach((a, i) => {   /* (the one between the rows: at the first row's end) */
    const x = Math.min(X0 + (a % 8 + 1) * PITCH - KW / 2, X0 + 8 * PITCH - KW - (PITCH - KW) / 2);
    keyAt.set(keys[BLACK_K[i]], [x, a < 8 ? 1088 : 1386, KW, 96]);
  });
  const set = (e, v) => ["x", "y", "width", "height", "rx"].forEach((a, i) => e.setAttribute(a, v[i]));
  const was = new Map([...back, ...keys.map(face)].map((e) => [e, ["x", "y", "width", "height", "rx"].map((a) => num(e, a))]));
  const place = (c, x, y, w, h, vw, vh) => Object.assign(c.hit.style, { left: `${x / vw * 100}%`, top: `${y / vh * 100}%`, width: `${w / vw * 100}%`, height: `${h / vh * 100}%` });
  const tall = matchMedia("(max-width: 620px)");
  const layPanel = () => {
    const t = tall.matches, h = t ? H : 640;
    box.classList.toggle("tall", t);
    svg.setAttribute("viewBox", `0 0 ${W} ${h}`);
    back.forEach((e, i) => { e.style.display = t && !BACK[i] ? "none" : ""; set(e, t && BACK[i] || was.get(e)); });
    for (const [c, [x, y, s]] of at) {
      const b = c.g.getBBox();                   /* (its own transform not in it) */
      if (t) {
        c.g.setAttribute("transform", `translate(${x} ${y}) scale(${s})`);
        const m = c.name.startsWith("OCT") ? 18 : 0;   /* (OCT is flat: more to touch above and below) */
        place(c, b.x * s + x, b.y * s + y - m, b.width * s, b.height * s + 2 * m, W, h);
      } else { c.g.removeAttribute("transform"); place(c, b.x, b.y, b.width, b.height, W, h); }
    }
    for (const [c, k] of keyAt) {
      const v = t ? [...k, 40] : was.get(face(c));
      set(face(c), v);
      place(c, v[0], v[1], v[2], v[3], W, h);
    }
  };
  tall.addEventListener("change", layPanel);
  layPanel();
  return layPanel;
}
tallPanel(svg, $("device"), knobs, buttons, keys);
