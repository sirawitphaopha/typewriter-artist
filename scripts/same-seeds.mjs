// seed เดิมต้องได้ภาพเดิม ตรวจกับ WebAssembly ตัวเดียวกับที่ขึ้นเว็บ เทสของ Rust ตรวจตัวที่คอมไพล์ให้ Windows ซึ่งคิดทศนิยมด้วยห้องสมุดคนละชุด
// เลขไม่ตรงแปลว่า seed ที่คนใช้เก็บไว้จะได้ภาพอื่น ห้ามแก้เลขให้ผ่าน เว้นแต่ตั้งใจเปลี่ยนภาพจริง ๆ · --show พิมพ์เลขที่ได้
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { initSync, Studio } from "../engine/target/pkg/typist.js";

const file = (path) => readFileSync(new URL(path, import.meta.url));
initSync({ module: file("../engine/target/pkg/typist_bg.wasm") });

const [W, H] = [460, 380];
/** รูปที่มีทั้งสี ขอบคม และไล่แสง */
const rgba = Uint8Array.from({ length: W * H * 4 }, (_, i) => {
  const [x, y, c] = [(i >> 2) % W, Math.floor((i >> 2) / W), i & 3];
  if (c === 3) return 255;
  if ((x - 300) ** 2 + (y - 170) ** 2 < 90 ** 2) return [40, 90, 160][c];
  return [(x * 255) / W, (y * 255) / H, (x * 3 + y * 7) % 256][c];
});
const sheet = Uint32Array.of(W, H, 20, 18, 420, 344);

/** ลำดับค่าตรงกับ knobsOf ใน src/lib/recipe.tsx */
const SOFT = [10, 0.5, 0.5, 0.1, 0.1, 0.85, 0.7, 0.5, 0, 0.5, 0.5, 0.5];
const CRISP = [10, 0.55, 0.5, 0.5, 0.5, 0.7, 0.6, 0.5, 1, 0.5, 0.5, 0.5];
const FREE = [1, 0.3, 0.1, 0, 0.5, 0.5, 0.5];
const latin = Array.from({ length: 94 }, (_, i) => i);
const all = Array.from({ length: 177 }, (_, i) => i);
const thai = file("../src/fonts/thai/typist.ttf");

const CASES = [
  { name: "ค่าตั้งต้น", knobs: [...SOFT, ...FREE], keys: latin, seed: 1, want: "2837 54b3f6f31ff1b5a9" },
  { name: "คมแบบลายเส้น", knobs: [...CRISP, ...FREE], keys: latin, seed: 77, want: "2634 69c4192b082b73ea" },
  { name: "ไทยปนอังกฤษ", knobs: [...SOFT, ...FREE], keys: all, seed: 5, thai, want: "2858 4375fb487b535dbe" },
  {
    name: "พิมพ์ตามได้จริง",
    knobs: [...SOFT, 2, 0.3, 0.1, 100 / 6, 0.5, 0.5, 0.5],
    keys: latin,
    seed: 9,
    want: "3085 e3157bbbf9e09314",
  },
];

let bad = 0;
for (const { name, knobs, keys, seed, thai, want } of CASES) {
  const s = new Studio(rgba, sheet, Float32Array.from(knobs), new Uint8Array(), Uint8Array.from(keys), seed, thai);
  while (s.work(1500));
  const got = `${s.count()} ${createHash("sha256").update(s.strikes()).digest("hex").slice(0, 16)}`;
  s.free();
  const same = got === want;
  if (!same) bad++;
  console.log(same ? `ตรง ${name}` : `ไม่ตรง ${name} ได้ ${got} ต้องได้ ${want}`);
}
if (bad && !process.argv.includes("--show")) process.exit(1);
