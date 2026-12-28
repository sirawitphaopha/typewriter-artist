// ปรับแสงเงาละเอียดแบบห้องมืด ทุกค่าอยู่ในช่วง -1 ถึง 1 ค่า 0 คือไม่แตะ สูตรอยู่ engine/src/develop.rs
import { clamp } from "./paper";

/** ลำดับตรงกับ `Develop::read` ใน engine/src/develop.rs */
export const FINES = [
  { id: "white", part: "light", name: "Whites", min: -1 },
  { id: "black", part: "light", name: "Blacks", min: -1 },
  { id: "texture", part: "detail", name: "Texture", min: -1 },
  { id: "clarity", part: "detail", name: "Clarity", min: -1 },
  { id: "dehaze", part: "detail", name: "Dehaze", min: -1 },
  { id: "smooth", part: "detail", name: "Noise Reduction", min: 0 },
  { id: "rim", part: "rim", name: "Vignette", min: -1 },
] as const;
type FineId = (typeof FINES)[number]["id"];

/** ลำดับตรงกับ `HUES` ใน engine/src/develop.rs */
export const HUES = [
  { name: "สีแดง", dot: "#d32f2f" },
  { name: "สีส้ม", dot: "#ef7d1a" },
  { name: "สีเหลือง", dot: "#e6c21f" },
  { name: "สีเขียว", dot: "#2e9e44" },
  { name: "สีฟ้า", dot: "#23b5c4" },
  { name: "สีน้ำเงิน", dot: "#2f4fe0" },
  { name: "สีม่วง", dot: "#7d3fc8" },
  { name: "สีชมพู", dot: "#dc3fa8" },
] as const;

export type Point = readonly [x: number, y: number];
export type Fine = Record<FineId, number> & { mix: readonly number[]; curve: readonly Point[] };

export const LINE: readonly Point[] = [
  [0, 0],
  [1, 1],
];
export const EVEN: Fine = {
  white: 0,
  black: 0,
  texture: 0,
  clarity: 0,
  dehaze: 0,
  smooth: 0,
  rim: 0,
  mix: HUES.map(() => 0),
  curve: LINE,
};

const straight = (curve: readonly Point[]) => curve.every(([x, y]) => x === y);
export const isEven = (f: Fine) =>
  FINES.every((x) => f[x.id] === 0) && f.mix.every((v) => v === 0) && straight(f.curve);
/** ไม่ได้ปรับอะไรเลยไม่ต้องเก็บ สูตรของภาพเก่าจึงหน้าตาเหมือนเดิม */
export const tidy = (f?: Fine) => (f && !isEven(f) ? f : undefined);

/** เส้นโค้งส่งให้ตัววาดเป็นความสูงกี่จุด ตรงกับ `CURVE` ใน engine/src/develop.rs */
const STOPS = 65;
/** ค่าที่ต่อท้ายให้ตัววาด ไม่ได้ปรับได้รายการว่าง */
export function fineKnobs(f?: Fine): number[] {
  if (!f || isEven(f)) return [];
  const bent = straight(f.curve) ? [] : curveOf(f.curve, STOPS);
  return [...FINES.map((x) => f[x.id]), ...f.mix, ...bent];
}

/** เส้นโค้งที่ผ่านทุกจุดโดยไม่แกว่งเกินจุดข้าง ๆ (monotone cubic) คืนความสูงที่ระยะเท่ากัน `n` จุด */
export function curveOf(points: readonly Point[], n: number): number[] {
  const last = points.length - 1;
  const slope = points.slice(1).map(([x, y], i) => (y - points[i]![1]) / (x - points[i]![0]));
  const lean = points.map((_, i) => {
    const [a, b] = [slope[i - 1] ?? slope[i]!, slope[i] ?? slope[i - 1]!];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  let k = 0;
  return Array.from({ length: n }, (_, i) => {
    const x = i / (n - 1);
    while (k < last - 1 && x > points[k + 1]![0]) k++;
    const [[x0, y0], [x1, y1]] = [points[k]!, points[k + 1]!];
    const w = x1 - x0;
    const t = clamp((x - x0) / w, 0, 1);
    const [t2, t3] = [t * t, t * t * t];
    const y =
      (2 * t3 - 3 * t2 + 1) * y0 +
      (t3 - 2 * t2 + t) * w * lean[k]! +
      (3 * t2 - 2 * t3) * y1 +
      (t3 - t2) * w * lean[k + 1]!;
    return clamp(y, 0, 1);
  });
}

/** จุดสองจุดอยู่ใกล้กันได้แค่นี้ */
const GAP = 0.02;
/** ย้ายจุดที่ `i` หัวกับท้ายเลื่อนได้แต่ขึ้นลง */
export function moveTo(points: readonly Point[], i: number, [x, y]: Point): Point[] {
  const [before, after] = [points[i - 1], points[i + 1]];
  const at = before && after ? clamp(x, before[0] + GAP, after[0] - GAP) : points[i]![0];
  return points.map((p, k) => (k === i ? [at, clamp(y, 0, 1)] : p));
}
/** เพิ่มจุดใหม่ คืนรายการกับลำดับของจุดนั้น ใกล้จุดเดิมเกินไปได้จุดเดิม */
export function addPoint(points: readonly Point[], p: Point): [Point[], number] {
  const near = points.findIndex(([x]) => Math.abs(x - p[0]) < GAP * 2);
  if (near >= 0) return [moveTo(points, near, p), near];
  const i = points.findIndex(([x]) => x > p[0]);
  return [[...points.slice(0, i), p, ...points.slice(i)], i];
}
/** หัวกับท้ายลบไม่ได้ */
export const dropPoint = (points: readonly Point[], i: number) =>
  i > 0 && i < points.length - 1 ? points.filter((_, k) => k !== i) : points;
