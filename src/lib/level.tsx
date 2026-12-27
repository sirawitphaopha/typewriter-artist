// ระดับความเหมือน เลือกว่าจะหยุดพิมพ์ตรงไหน วัดจากคะแนนที่ตัววาดคิดให้

/** พิมพ์ไป at ครั้ง เหมือน like (0 ถึง 1) เรียงจากน้อยไปมาก ตัวแรกคือกระดาษเปล่า */
export type Curve = { at: number[]; like: number[] };

/** part คือส่วนของความเหมือนที่ภาพนี้ทำได้ นับจากกระดาษเปล่าถึงพิมพ์ครบ */
export const LEVELS = [
  { id: "sketch", name: "ภาพร่าง", part: 0.6 },
  { id: "hint", name: "พอเห็น", part: 0.8 },
  { id: "near", name: "เกือบเหมือน", part: 0.93 },
  { id: "full", name: "เหมือนที่สุด", part: 1 },
] as const;
export type LevelId = (typeof LEVELS)[number]["id"];

/** จุดที่จะวัด ถี่ตอนต้นเพราะครั้งแรก ๆ เปลี่ยนภาพมากที่สุด */
export const marksOf = (total: number, steps = 36) => [
  ...new Set(Array.from({ length: steps + 1 }, (_, i) => Math.round(total * (i / steps) ** 1.6))),
];

/** เลขที่อยู่ระหว่างสองจุดที่วัด */
function between(xs: number[], ys: number[], x: number) {
  const i = xs.findIndex((v) => v >= x);
  if (i <= 0) return ys[i < 0 ? ys.length - 1 : 0] ?? 0;
  const [x0, x1, y0, y1] = [xs[i - 1]!, xs[i]!, ys[i - 1]!, ys[i]!];
  return x1 === x0 ? y1 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

export const likeAt = (c: Curve, count: number) => between(c.at, c.like, count);

/** ต้องพิมพ์กี่ครั้งถึงได้ระดับนี้ */
export function countFor(c: Curve, id: LevelId) {
  const total = c.at.at(-1) ?? 0;
  const { part } = LEVELS.find((l) => l.id === id)!;
  if (part >= 1) return total;
  // เส้นอาจแกว่งลงเล็กน้อย ใช้ค่าสูงสุดที่ผ่านมา จะได้หาจุดแรกที่ถึง
  let top = 0;
  const rise = c.like.map((v) => (top = Math.max(top, v)));
  const goal = rise[0]! + (top - rise[0]!) * part;
  return Math.max(1, Math.round(between(rise, c.at, goal)));
}
