const fs = require("fs"), VOX = require("./vox_core.js");
const A = "/mnt/user-data/attachments/a4be6fa0-de59-56ce-8509-2ac85a4d75db/";
const list = [["cacdccce-Reggae.wav", "REGGAE", 188], ["f54ff151-autotune.wav", "AUTOTUNE", 160], ["a47c653b-dancing.wav", "DANCING", 160]];   /* (their BPM given) */
function readWav(p) {
  const b = fs.readFileSync(p); let i = 12, fmt, data;
  while (i + 8 <= b.length) { const id = b.toString("ascii", i, i + 4), n = b.readUInt32LE(i + 4);
    if (id === "fmt ") fmt = { ch: b.readUInt16LE(i + 10), rate: b.readUInt32LE(i + 12), bits: b.readUInt16LE(i + 22) };
    if (id === "data") data = b.subarray(i + 8, i + 8 + n); i += 8 + n + (n & 1); }
  const fr = data.length / (2 * fmt.ch), chans = [];
  for (let c = 0; c < fmt.ch; c++) { const x = new Float32Array(fr); for (let k = 0; k < fr; k++) x[k] = data.readInt16LE(2 * (k * fmt.ch + c)) / 32768; chans.push(x); }
  return { chans, rate: fmt.rate };
}
const out = [];
for (const [f, name, given] of list) {
  const { chans, rate } = readWav(A + f);
  const v0 = VOX.prepare(chans, rate), d = given ? { bpm: given, sure: 1 } : VOX.detectBpm(v0.pcm, v0.rate);
  const v = VOX.prepare(chans, rate, VOX.MAX_BARS * 16 * 15 / d.bpm), t = VOX.slicesTimed(v.pcm, v.rate, d.bpm);   /* (two bars at most) */
  const bank = VOX.buildBank({ name, pcm: v.pcm, rate: v.rate, slices: t.pts, bpm: d.bpm, steps: t.steps });
  console.log(name.padEnd(11), v.seconds.toFixed(2) + " s @" + v.rate, v.capped ? "(auf 2 Takte)" : v.cut ? "(GEKÜRZT)" : "", d.bpm + " BPM (sicher " + d.sure.toFixed(2) + ")",
              "bars", VOX.timedBars(v.pcm.length, v.rate, d.bpm).bars, (bank.length / 1024).toFixed(1) + " KB", "| 16tel:", t.steps.join(","));
  fs.writeFileSync("presets/" + name.replace(/ /g, "_") + ".bank", bank);
  out.push({ name, b64: Buffer.from(bank).toString("base64") });
}
fs.writeFileSync("presets/presets.json", JSON.stringify(out));
