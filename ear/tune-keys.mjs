// ไล่หาค่าเสียงปุ่มแมคคานิคอล สุ่มขยับค่าทีละนิด เก็บเฉพาะที่ตัวฟังบอกว่าเป็นเสียงคีย์บอร์ดมากขึ้น
// node ear/tune-keys.mjs <clack.mjs ที่มัดแล้ว> <วินาที> <เลขสุ่ม>
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as ort from "onnxruntime-node";

const { dice, knock } = await import(pathToFileURL(process.argv[2]).href);
const ear = await ort.InferenceSession.create(join(dirname(fileURLToPath(import.meta.url)), "yamnet.onnx"), {
  intraOpNumThreads: 2,
});
const RATE = 48_000;
const r = dice(Number(process.argv[4] ?? 1) * 7717 + 3);
/** at loud fade hz sharp raw ของแต่ละเสียงกระทบ สี่ตัวแรกตอนกดลง สามตัวหลังตอนปล่อย */
let best = [
  [0.001, 0.7, 0.0016, 5200, 1, 0.35],
  [0.009, 1.5, 0.0042, 3000, 0.5, 0.4],
  [0.01, 0.4, 0.008, 900, 1, 0.1],
  [0.013, 0.2, 0.006, 4200, 3, 0.2],
  [0.001, 0.45, 0.0014, 5900, 1, 0.35],
  [0.006, 0.9, 0.003, 4000, 0.6, 0.4],
  [0.0065, 0.3, 0.006, 1200, 1, 0.1],
];
const LOW = [0.001, 0.03, 0.0008, 250, 0.35, 0];
const HIGH = [0.03, 1.8, 0.03, 9000, 6, 0.9];
function press(p, seed, up, low) {
  const g = dice(seed);
  const out = new Float32Array(RATE * 0.16);
  for (const [at, loud, fade, hz, sharp, raw] of up ? p.slice(4) : p.slice(0, 4))
    knock(out, RATE, g, {
      at: at * (0.9 + g() * 0.2),
      loud: loud * (0.8 + g() * 0.4),
      fade,
      hz: hz * low * (0.95 + g() * 0.1),
      sharp,
      raw,
    });
  const top = out.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6);
  return out.map((v) => (v / top) * (up ? 0.5 : 1));
}
function clip(p, beat) {
  const out = new Float32Array(RATE * 3);
  const put = (d, at) => d.forEach((v, i) => (out[Math.floor(at * RATE) + i] += v * 0.7));
  const downs = Array.from({ length: 6 }, (_, k) =>
    [1, 0.72].map((l) => [press(p, k * 613 + 7, false, l), press(p, k * 613 + 7, true, l)]),
  );
  for (let i = 0, t = 0.08; t < 2.7; i++, t += beat + ((i * 7919) % 13) / 130) {
    const [d, u] = downs[i % 6][i % 9 === 8 ? 1 : 0];
    put(d, t);
    put(u, t + 0.075 + ((i * 31) % 10) / 400);
  }
  return Float32Array.from({ length: 48_000 }, (_, i) => (out[i * 3] + out[i * 3 + 1] + out[i * 3 + 2]) / 3);
}
async function hear(p) {
  const all = [];
  for (const beat of [0.1, 0.2, 0.38]) {
    const s = clip(p, beat);
    const got = await ear.run({ [ear.inputNames[0]]: new ort.Tensor("float32", s, SHAPE(s)) });
    const { data, dims } = Object.values(got).find((o) => o.dims.at(-1) === 521);
    const mean = Array.from({ length: 521 }, (_, c) => {
      let v = 0;
      for (let k = 0; k < dims[0]; k++) v += data[k * 521 + c];
      return v / dims[0];
    });
    // คีย์บอร์ดคอมต้องชนะเครื่องพิมพ์ดีด
    all.push([mean[380] + mean[378] * 0.3 - Math.max(0, mean[379] - mean[380]), mean]);
  }
  return [all.reduce((a, [v]) => a + v, 0) / 3 + Math.min(...all.map(([v]) => v)), all.map(([, m]) => m)];
}
const SHAPE = (s) => (process.env.EAR_2D ? [1, s.length] : [s.length]);
const near = (p, size) =>
  p.map((k) =>
    k.map((v, i) =>
      r() < 0.35
        ? Math.min(
            HIGH[i],
            Math.max(LOW[i], v * Math.exp((r() + r() + r() - 1.5) * size) + (i === 5 ? (r() - 0.5) * 0.1 : 0)),
          )
        : v,
    ),
  );
let [score, means] = await hear(best);
const end = Date.now() + Number(process.argv[3] ?? 60) * 1000;
let n = 0;
while (Date.now() < end) {
  n++;
  const p = near(best, n % 3 ? 0.4 : 1.4);
  const [v, m] = await hear(p);
  if (v > score) [best, score, means] = [p, v, m];
}
console.log(
  JSON.stringify({
    n,
    score,
    key: means.map((m) => [380, 378, 379].map((c) => Math.round(m[c] * 100))),
    best: best.map((k) => k.map((v) => +v.toPrecision(3))),
  }),
);
