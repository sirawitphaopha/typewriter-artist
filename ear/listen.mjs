// ฟังไฟล์เสียงแล้วบอกว่าเป็นเสียงอะไร และวาดภาพเสียงให้ดูด้วยตา
// node ear/listen.mjs [โฟลเดอร์ที่มี ear-*.wav]   เปิดหน้าเว็บด้วย ?ear=1 ก่อน จะได้ไฟล์ชุดใหม่
// ตัวฟังคือ YAMNet ของ Google (Apache 2.0) รู้จักเสียง 521 ชนิด แปลงเป็น ONNX โดย audiomagic
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import * as ort from "onnxruntime-node";
import { SHOTS } from "../scripts/shots.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const FROM = "https://huggingface.co/audiomagic/yamnet-onnx/resolve/main";
/** ไฟล์ที่ต้องโหลดครั้งแรก กับเลขตรวจ */
const PARTS = [
  ["yamnet.onnx", "yamnet.onnx", "d3835ffbbd4a1bb3e777f0ca217b5007907f5171dd5d17c4236b95b2af8f908e"],
  ["classes.csv", "yamnet_class_map.csv", "cdf24d193e196d9e95912a2667051ae203e92a2ba09449218ccb40ef787c6df2"],
];
const RATE = 16_000;

/** แต่ละเสียงควรฟังออกเป็นคำไหนบ้าง คำใดคำหนึ่งติดห้าอันดับแรกก็พอ */
const WANT = {
  typing: /^(Typewriter|Typing)$/,
  slow: /^(Typewriter|Typing)$/,
  line: /^(Typewriter|Typing)$/,
  bell: /bell|Ding|Chime|Bicycle|Glockenspiel|Tubular/i,
  // ปัดแคร่กับใส่กระดาษเดี่ยว ๆ ไม่มีในชนิดที่ตัวฟังรู้จัก ยอมรับทุกเสียงกลไก เสียงกระดาษ และเสียงครูด
  return: /Crack|Scratch|Crush|Crunch|Ratchet|Typewriter|Zipper|Sliding|Mechanisms|Printer|Gears|Cash register|Camera/i,
  knob: /Ratchet|Clicking|Tick|Typewriter|Mechanisms|Clickety/i,
  paper: /Camera|Static|Ratchet|Crumpl|Rustl|Zipper|Tearing|Printer|Typewriter|Scrap|Writing|Rub|Sliding/i,
  shift: /Typewriter|Tap|Knock|Thump|Click|Door|Mechanisms|Typing|Wood|Clang|Clatter/i,
  space: /Typewriter|Typing|Tap|Click|Tick|Mechanisms|Wood|Knock/i,
  backspace: /Typewriter|Typing|Tap|Click|Tick|Mechanisms|Wood|Knock/i,
  buttons: /Computer keyboard|^Typing$/i,
  rain: /Rain|Raindrop/i,
  fire: /Fire|Crackle/i,
  clock: /Tick|Clock/i,
  night: /Cricket|Insect/i,
  // เสียงจริงจาก Wikimedia Commons ใช้ยืนยันว่าตัวฟังรู้จักของจริง ไม่มีไฟล์ก็ข้าม
  "real-smith": /^(Typewriter|Typing)$/,
  "real-wws": /^(Typewriter|Typing)$/,
  "real-ding": /bell|Ding|Chime/i,
  "real-crickets": /Cricket|Insect/i,
};

async function model() {
  const right = (b, sum) => createHash("sha256").update(b).digest("hex") === sum;
  for (const [name, far, sum] of PARTS) {
    const file = join(HERE, name);
    if (existsSync(file) && right(readFileSync(file), sum)) continue;
    // ตรวจในแรมก่อนค่อยเขียน โหลดขาดแล้วรันใหม่ได้เลย ไม่มีไฟล์เสียค้าง
    console.log(`โหลด ${name}`);
    const got = await fetch(`${FROM}/${far}`);
    if (!got.ok) throw new Error(`โหลด ${name} ไม่ได้ เซิร์ฟเวอร์ตอบ ${got.status}`);
    const body = Buffer.from(await got.arrayBuffer());
    if (!right(body, sum)) throw new Error(`${name} ที่โหลดมาไม่ตรงกับที่ตรวจไว้`);
    writeFileSync(file, body);
  }
  return ort.InferenceSession.create(join(HERE, "yamnet.onnx"));
}

function wav(file) {
  const b = readFileSync(file);
  const rate = b.readUInt32LE(24);
  const n = (b.length - 44) / 4;
  const s = Float32Array.from({ length: n }, (_, i) => b.readFloatLE(44 + i * 4));
  // เฉลี่ยทีละช่วงลงมาเหลือ 16 kHz
  const step = rate / RATE;
  const out = Float32Array.from({ length: Math.floor(n / step) }, (_, i) => {
    let [sum, k] = [0, 0];
    for (let j = Math.floor(i * step); j < Math.min(n, (i + 1) * step); j++, k++) sum += s[j];
    return k ? sum / k : 0;
  });
  return { rate, s, out };
}

/** ความดังเฉลี่ยกับสูงสุดเป็น dB */
const loud = (s) => {
  const top = s.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const mean = Math.sqrt(s.reduce((m, v) => m + v * v, 0) / s.length);
  return [top, mean].map((v) => (20 * Math.log10(Math.max(v, 1e-6))).toFixed(1));
};

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) [re[i], re[j], im[i], im[j]] = [re[j], re[i], im[j], im[i]];
  }
  for (let len = 2; len <= n; len <<= 1)
    for (let i = 0; i < n; i += len)
      for (let k = 0; k < len / 2; k++) {
        const a = (-2 * Math.PI * k) / len;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const [x, y] = [i + k, i + k + len / 2];
        const [r, m] = [re[y] * c - im[y] * s, re[y] * s + im[y] * c];
        [re[y], im[y]] = [re[x] - r, im[x] - m];
        re[x] += r;
        im[x] += m;
      }
}

/** ภาพเสียง แนวนอนคือเวลา แนวตั้งคือเสียงต่ำล่างสูงบน สว่างคือดัง */
function picture(s, rate, w = 700, h = 160) {
  const N = 1024;
  const px = new Uint8Array(w * h);
  for (let x = 0; x < w; x++) {
    const from = Math.floor((x / w) * Math.max(0, s.length - N));
    const re = Float64Array.from(
      { length: N },
      (_, i) => (s[from + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)),
    );
    const im = new Float64Array(N);
    fft(re, im);
    for (let y = 0; y < h; y++) {
      const hz = 60 * (16_000 / 60) ** (1 - y / h);
      const bin = Math.min(N / 2 - 1, Math.round((hz * N) / rate));
      const db = 20 * Math.log10(Math.hypot(re[bin], im[bin]) / N + 1e-7);
      px[y * w + x] = Math.max(0, Math.min(255, (db + 100) * 3.4));
    }
  }
  return px;
}

function png(px, w, h) {
  const crcOf = (d) => {
    let c = ~0;
    for (const b of d) {
      c ^= b;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    return ~c >>> 0;
  };
  const chunk = (t, d) => {
    const b = Buffer.concat([Buffer.from(t, "latin1"), d]);
    const [len, crc] = [Buffer.alloc(4), Buffer.alloc(4)];
    len.writeUInt32BE(d.length);
    crc.writeUInt32BE(crcOf(b));
    return Buffer.concat([len, b, crc]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 0, 0, 0, 0], 8);
  const rows = Buffer.concat(
    Array.from({ length: h }, (_, y) => Buffer.concat([Buffer.from([0]), px.subarray(y * w, (y + 1) * w)])),
  );
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", head),
    chunk("IDAT", deflateSync(rows)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const dir = process.argv[2] ?? SHOTS;
const ear = await model();
const names = readFileSync(join(HERE, "classes.csv"), "utf8")
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((l) => l.replace(/^\d+,[^,]+,/, "").replaceAll('"', ""));
const out = join(HERE, "out");
mkdirSync(out, { recursive: true });
const files = Object.keys(WANT).filter((n) => existsSync(join(dir, `ear-${n}.wav`)));
if (files.length === 0) throw new Error(`ไม่เจอไฟล์เสียงใน ${dir} เปิดหน้าเว็บด้วย ?ear=1 ก่อน`);
let bad = 0;
const [W, H] = [700, 160];
const sheet = new Uint8Array(W * (H + 8) * files.length).fill(40);
for (const [i, name] of files.entries()) {
  const { rate, s, out: x } = wav(join(dir, `ear-${name}.wav`));
  const got = await ear.run({ [ear.inputNames[0]]: new ort.Tensor("float32", x, [x.length]) });
  const { data, dims } = got[ear.outputNames[0]];
  const best = names.map((n, c) => {
    let top = 0;
    for (let f = 0; f < dims[0]; f++) top = Math.max(top, data[f * dims[1] + c]);
    return [n, top];
  });
  best.sort((a, b) => b[1] - a[1]);
  const five = best.slice(0, 5);
  const ok = five.some(([n]) => WANT[name].test(n));
  if (!ok) bad++;
  const [top, mean] = loud(s);
  console.log(
    `${ok ? "✅" : "❌"} ${name.padEnd(13)} ดังสุด ${top} dB เฉลี่ย ${mean} dB  ฟังเป็น ${five.map(([n, v]) => `${n} ${(v * 100).toFixed(0)}%`).join(" · ")}`,
  );
  sheet.set(picture(s, rate, W, H), i * W * (H + 8));
}
writeFileSync(join(out, "ภาพเสียง.png"), png(sheet, W, (H + 8) * files.length));
console.log(`ฟังออกตรง ${files.length - bad} จาก ${files.length} เสียง · ภาพเสียงเรียงตามลำดับข้างบน อยู่ ear/out/ภาพเสียง.png`);
process.exit(bad ? 1 : 0);
