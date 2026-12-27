// ปั้นหมึกจากเส้นตัวอักษร ได้ความทึบของหมึกทีละจุด ลายทุกอย่างคิดจากตำแหน่งจริงบนตัวอักษร ขยายแค่ไหนก็ลายเดิม

export type InkKind = "typewriter" | "laser" | "digital" | "pen";
/** ตัวเดียวกันพิมพ์แต่ละครั้งไม่เหมือนกันเป๊ะ มีกี่แบบให้สลับ */
export const VARIANTS: Record<InkKind, number> = { typewriter: 6, laser: 3, digital: 1, pen: 6 };
/** หมึกล้นออกนอกช่องพิมพ์ได้ข้างละเท่านี้ หน่วยเดียวกับช่องพิมพ์ */
export const BLEED = 1;

export function hash(a: number, b: number, c = 0) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x3c6ef372, 0xc2b2ae35) ^ Math.imul(c + 1, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
const ease = (t: number) => t * t * (3 - 2 * t);
// ตารางสุ่มทำไว้ก่อน ปั้นหมึกหนึ่งชุดเรียกใช้หลายสิบล้านครั้ง
const N = 1023;
const VALUE = Float32Array.from({ length: N + 1 }, (_, i) => hash(i, 1));
const MIX = Uint16Array.from({ length: N + 1 }, (_, i) => hash(i, 2) * (N + 1));
/** คลื่นสุ่มที่ต่อกันเรียบ ค่า -1 ถึง 1 */
function noise(x: number, y: number, seed: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = ease(x - ix);
  const fy = ease(y - iy);
  const a = MIX[(ix + seed) & N]! + iy;
  const b = MIX[(ix + 1 + seed) & N]! + iy;
  const top = VALUE[MIX[a & N]! ^ (seed & N)]! * (1 - fx) + VALUE[MIX[b & N]! ^ (seed & N)]! * fx;
  const low = VALUE[MIX[(a + 1) & N]! ^ (seed & N)]! * (1 - fx) + VALUE[MIX[(b + 1) & N]! ^ (seed & N)]! * fx;
  return (top * (1 - fy) + low * fy) * 2 - 1;
}
const step = (lo: number, hi: number, v: number) => ease(Math.min(1, Math.max(0, (v - lo) / (hi - lo))));

/** เบลอแบบกล่องสองรอบ ใกล้เคียงเกาส์พอสำหรับหมึก */
function soften(src: Float32Array, w: number, h: number, r: number) {
  const n = Math.max(1, Math.round(r));
  let from = src;
  for (let pass = 0; pass < 2; pass++) {
    for (const [len, count, dx, dy] of [
      [w, h, 1, w],
      [h, w, w, 1],
    ] as const) {
      const out = new Float32Array(src.length);
      for (let line = 0; line < count; line++) {
        const at = line * dy;
        let sum = 0;
        for (let i = -n; i < len; i++) {
          if (i + n < len) sum += from[at + (i + n) * dx]!;
          if (i - n - 1 >= 0) sum -= from[at + (i - n - 1) * dx]!;
          if (i >= 0) out[at + i * dx] = sum / (n * 2 + 1);
        }
      }
      from = out;
    }
  }
  return from;
}

/** หนึ่งจุดของหมึก x y นับเป็นหน่วยช่องพิมพ์ */
type Spot = (x: number, y: number, i: number) => number;

/** ผ้าหมึก ขอบแหว่งตามเนื้อกระดาษ เห็นลายผ้า หมึกหนาบางไม่เท่ากัน และแต่ละแป้นมีตำหนิประจำตัว */
function ribbon(shape: Float32Array, w: number, h: number, m: number, glyph: number, turn: number): Spot {
  const edge = soften(shape, w, h, m * 0.16);
  const smear = soften(shape, w, h, m * 0.7);
  const tilt = (hash(glyph, 7) - 0.5) * 0.09;
  const lift = (hash(glyph, 8) - 0.5) * 0.05;
  const seed = glyph * 31 + turn * 7 + 11;
  // แป้นหนึ่งในสามมีรอยบิ่นหนึ่งจุด อยู่ที่เดิมทุกครั้งที่พิมพ์
  const chip =
    hash(glyph, 3) < 0.33 ? [2 + hash(glyph, 4) * 6, 3 + hash(glyph, 5) * 8, 0.35 + hash(glyph, 6) * 0.35] : null;
  return (x, y, i) => {
    if (smear[i] === 0) return 0;
    const rough = noise(x * 2.6, y * 2.6, seed) * 0.15 + noise(x * 6.5, y * 6.5, seed + 1) * 0.16;
    const body = step(0.3, 0.56, edge[i]! + rough);
    const weave = Math.sin((x + turn * 0.37) * 9.5) * Math.sin((y + turn * 0.61) * 9.5) * 0.055;
    const blotch = noise(x * 0.45, y * 0.45, seed + 2) * 0.13 + noise(x * 1.5, y * 1.5, seed + 3) * 0.1;
    const grain = Math.max(0, noise(x * 5, y * 4.2, seed + 4) - 0.3) * 0.55;
    let density = 0.95 + weave + blotch - grain + tilt * (x - 5) * 0.3 + lift * (y - 7) * 0.3;
    if (chip) density -= 0.75 * step(chip[2]!, chip[2]! * 0.3, Math.hypot(x - chip[0]!, y - chip[1]!));
    return body * Math.min(1, Math.max(0.12, density)) + smear[i]! * 0.05;
  };
}

/** ผงหมึกเลเซอร์ ขอบคม ดำแน่น มีเม็ดผงเล็ก ๆ กระเด็นอยู่รอบตัว */
function toner(shape: Float32Array, w: number, h: number, m: number, glyph: number, turn: number): Spot {
  const edge = soften(shape, w, h, m * 0.07);
  const seed = glyph * 17 + turn * 5 + 301;
  const dust = Array.from({ length: 7 }, (_, k) => {
    const at = (n: number) => hash(seed, k, n);
    return { x: at(1) * 11 - 0.5, y: at(2) * 14, r: 0.05 + at(3) * 0.07, a: 0.35 + at(4) * 0.5 };
  });
  return (x, y, i) => {
    let out = 0;
    if (edge[i]! > 0) {
      const body = step(0.4, 0.6, edge[i]! + noise(x * 9, y * 9, seed) * 0.11);
      out = body * (0.97 + noise(x * 11, y * 11, seed + 1) * 0.05);
    }
    for (const d of dust) {
      const far = Math.abs(x - d.x) + Math.abs(y - d.y);
      if (far < d.r * 1.5) out = Math.max(out, d.a * step(d.r, d.r * 0.5, Math.hypot(x - d.x, y - d.y)));
    }
    return out;
  };
}

/** ปากกาหมึกซึม เส้นหนาบางตามแรงกด ปลายมน มือไม่นิ่ง หมึกกองเข้มที่ขอบเส้น */
function pen(shape: Float32Array, w: number, h: number, m: number, glyph: number, turn: number): Spot {
  const round = soften(shape, w, h, m * 0.22);
  const seed = glyph * 13 + turn * 41 + 701;
  const reach = soften(shape, w, h, m * 0.7);
  return (x, y, i) => {
    if (reach[i] === 0) return 0;
    // มือสั่นทีละนิด ตัวเดิมแต่ละครั้งจึงไม่เหมือนกัน
    const sx = x + noise(x * 0.3, y * 0.3, seed) * 0.42 + noise(x * 0.9, y * 0.9, seed + 1) * 0.1;
    const sy = y + noise(x * 0.3, y * 0.3, seed + 2) * 0.42 + noise(x * 0.9, y * 0.9, seed + 3) * 0.1;
    const px = Math.round((sx + BLEED) * m);
    const py = Math.round((sy + BLEED) * m);
    if (px < 0 || py < 0 || px >= w || py >= h) return 0;
    const near = round[py * w + px]!;
    const press = 0.4 + noise(x * 0.35, y * 0.35, seed + 4) * 0.13;
    const body = step(press - 0.06, press + 0.06, near);
    const pool = 0.16 * step(press + 0.3, press + 0.05, near);
    const flow = 0.84 + pool + noise(x * 0.5, y * 0.5, seed + 5) * 0.12 + noise(x * 3, y * 3, seed + 6) * 0.04;
    return body * Math.min(1, Math.max(0.4, flow));
  };
}

/** ตัวอักษรทุกตัวทุกแบบอยู่ในแผ่นเดียว แถวละเท่านี้ช่อง */
export const COLS = 24;
/** แผ่นตราต้นแบบขาวดำ ละเอียด `m` จุดต่อหนึ่งหน่วย ทุกช่องมีขอบกันล้นแล้ว */
export type Moulds = { kind: InkKind; m: number; sheet: ImageBitmap };
export type Tile = { tileW: number; tileH: number; paths: string[] };

/** ปั้นทั้งแผ่น ใช้เวลาหลักวินาที เรียกในเธรดแยกเท่านั้น */
export function castMoulds(g: Tile, kind: InkKind, m: number): Moulds {
  const [w, h] = [(g.tileW + BLEED * 2) * m, (g.tileH + BLEED * 2) * m];
  const total = g.paths.length * VARIANTS[kind];
  const all = new OffscreenCanvas(w * COLS, h * Math.ceil(total / COLS)).getContext("2d", { willReadFrequently: true });
  const one = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true });
  if (!all || !one) throw new Error("เบราว์เซอร์สร้างหมึกไม่ได้");
  const make = kind === "digital" ? null : { typewriter: ribbon, laser: toner, pen }[kind];
  g.paths.forEach((path, glyph) => {
    one.setTransform(1, 0, 0, 1, 0, 0);
    one.clearRect(0, 0, w, h);
    one.setTransform(m, 0, 0, m, BLEED * m, BLEED * m);
    one.fill(new Path2D(path));
    const img = one.getImageData(0, 0, w, h);
    const shape = Float32Array.from({ length: w * h }, (_, i) => img.data[i * 4 + 3]! / 255);
    for (let turn = 0; turn < VARIANTS[kind]; turn++) {
      const at = make?.(shape, w, h, m, glyph, turn);
      for (let i = 0; at && i < shape.length; i++) {
        const y = Math.floor(i / w);
        img.data[i * 4 + 3] = 255 * Math.min(1, at((i - y * w + 0.5) / m - BLEED, (y + 0.5) / m - BLEED, i));
      }
      const cell = turn * g.paths.length + glyph;
      all.putImageData(img, (cell % COLS) * w, Math.floor(cell / COLS) * h);
    }
  });
  return { kind, m, sheet: all.canvas.transferToImageBitmap() };
}
