// รอยแปรงที่ระบายบนรูป เก็บเป็นภาพเล็กหนึ่งช่องสี 128 คือไม่แตะ มากกว่าคือสว่างขึ้น น้อยกว่าคือเข้มขึ้น
import { apart, colorAt, seen } from "./eye";
import { clamp, type Part, WHOLE } from "./paper";

export const NONE = 128;
/** รูปย่อที่ใช้ระบาย ด้านยาวเท่านี้พิกเซล ละเอียดกว่าตัวอักษรบน A4 ราวห้าเท่า */
export const WIDE = 480;
/** see คือสีแบบที่ตาเห็น ช่องละสามค่า · part คือเป็นส่วนไหนของรูปเต็ม */
export type Pixels = { rgba: Uint8ClampedArray; see: Float32Array; w: number; h: number; part: Part };
export type Paint = Uint8ClampedArray;

export const blank = (p: Pixels): Paint => new Uint8ClampedArray(p.w * p.h).fill(NONE);
export const clean = (p: Paint) => p.every((v) => v === NONE);

/** ส่วนหนึ่งของรูปบนพื้นขาว ด้านยาวเท่ากับ `long` พิกเซล */
export function look(bitmap: ImageBitmap, part: Part, long: number) {
  const [x, y] = [part[0] * bitmap.width, part[1] * bitmap.height];
  const [pw, ph] = [part[2] * bitmap.width, part[3] * bitmap.height];
  const k = long / Math.max(pw, ph);
  const [w, h] = [Math.max(1, Math.round(pw * k)), Math.max(1, Math.round(ph * k))];
  const ctx = new OffscreenCanvas(w, h).getContext("2d");
  if (!ctx) throw new Error("เบราว์เซอร์เตรียมรูปไม่ได้");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, x, y, pw, ph, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h);
}

/** รูปย่อที่ใช้ระบาย ครอปแล้วได้เฉพาะส่วนนั้น ใหญ่เท่ากับตอนดูทั้งรูป */
export function shrink(bitmap: ImageBitmap, part = WHOLE, wide = WIDE): Pixels {
  const { data, width, height } = look(bitmap, part, Math.min(wide, Math.max(bitmap.width, bitmap.height)));
  return { rgba: data, see: seen(data), w: width, h: height, part };
}

/** ยืดรอยแปรงให้เท่ากับภาพที่จะใช้คู่กัน ไม่มีรอยได้ของว่าง */
export function stretch(paint: Paint, p: Pixels, w: number, h: number) {
  if (clean(paint)) return new Uint8Array();
  const ctx = new OffscreenCanvas(w, h).getContext("2d");
  if (!ctx) throw new Error("เบราว์เซอร์เตรียมรูปไม่ได้");
  ctx.drawImage(sketch(paint, p), 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  return Uint8Array.from({ length: w * h }, (_, i) => data[i * 4]!);
}

/** รอยแปรงเป็นภาพขาวดำ */
function sketch(paint: Paint, p: Pixels) {
  const c = new OffscreenCanvas(p.w, p.h);
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("เบราว์เซอร์เก็บรอยแปรงไม่ได้");
  const img = ctx.createImageData(p.w, p.h);
  paint.forEach((v, i) => img.data.set([v, v, v, 255], i * 4));
  ctx.putImageData(img, 0, 0);
  return c;
}

/** up สว่างขึ้น down เข้มขึ้น off ลบรอยแปรง */
export type Dab = { way: "up" | "down" | "off"; r: number; force: number; edge: boolean };

/** ลากแปรงจาก a ถึง b · edge คือระบายเฉพาะสีที่ใกล้กับจุดเริ่มลาก `from` จะได้ไม่เลยขอบ */
export function dab(p: Pixels, paint: Paint, a: [number, number], b: [number, number], from: number, d: Dab) {
  const home = colorAt(p.see, from);
  const [x0, x1] = [Math.min(a[0], b[0]) - d.r, Math.max(a[0], b[0]) + d.r];
  const [y0, y1] = [Math.min(a[1], b[1]) - d.r, Math.max(a[1], b[1]) + d.r];
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const long = dx * dx + dy * dy;
  for (let y = Math.max(0, Math.floor(y0)); y < Math.min(p.h, y1); y++) {
    for (let x = Math.max(0, Math.floor(x0)); x < Math.min(p.w, x1); x++) {
      const t = long ? clamp(((x + 0.5 - a[0]) * dx + (y + 0.5 - a[1]) * dy) / long, 0, 1) : 0;
      const far = Math.hypot(x + 0.5 - a[0] - dx * t, y + 0.5 - a[1] - dy * t) / d.r;
      if (far >= 1) continue;
      const i = y * p.w + x;
      const near = d.edge ? clamp((0.17 - apart(p.see, i, home)) / 0.06, 0, 1) : 1;
      const k = Math.min(1, (1 - far) * 2.2) * near * d.force;
      const goal = d.way === "off" ? NONE : d.way === "up" ? 255 : 1;
      paint[i] = Math.round(paint[i]! + (goal - paint[i]!) * k);
    }
  }
}

/** รอยแปรงของทั้งรูปกว้างยาวได้มากสุดเท่านี้พิกเซล ครอปแคบมากแล้วภาพที่เก็บจะได้ไม่ใหญ่เกิน */
const MOST = 2400;
/** ส่วนที่ครอปอยู่ตรงไหนของภาพรอยแปรงทั้งรูป */
const spot = ([x, y, w, h]: Part, W: number, H: number) =>
  [x * W, y * H, w * W, h * H].map(Math.round) as [number, number, number, number];

/** เก็บเป็นข้อความสั้น ๆ ไปกับสูตร ไม่มีรอยแปรงได้ข้อความว่าง · เก็บทั้งรูปเสมอ รอยเดิมนอกส่วนที่ครอปอยู่ใน `old` */
export async function pack(paint: Paint, p: Pixels, old: string) {
  const k = Math.min(1, MOST / Math.max(p.w / p.part[2], p.h / p.part[3]));
  const [w, h] = [Math.round((p.w / p.part[2]) * k), Math.round((p.h / p.part[3]) * k)];
  const c = document.createElement("canvas");
  [c.width, c.height] = [w, h];
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("เบราว์เซอร์เก็บรอยแปรงไม่ได้");
  ctx.fillStyle = `rgb(${NONE} ${NONE} ${NONE})`;
  ctx.fillRect(0, 0, w, h);
  if (old) ctx.drawImage(await unpack(old), 0, 0, w, h);
  ctx.drawImage(sketch(paint, p), ...spot(p.part, w, h));
  const { data } = ctx.getImageData(0, 0, w, h);
  return data.every((v, i) => i % 4 === 3 || v === NONE) ? "" : c.toDataURL("image/png");
}

/** ภาพรอยแปรงที่วางบนกระดาษได้ */
export async function unpack(text: string) {
  return createImageBitmap(await (await fetch(text)).blob());
}

/** อ่านส่วนที่ครอปกลับมาแก้ต่อ ขนาดไม่ตรงกันก็ยืดให้ */
export async function reopen(text: string, p: Pixels): Promise<Paint> {
  if (!text) return blank(p);
  const ctx = new OffscreenCanvas(p.w, p.h).getContext("2d");
  if (!ctx) return blank(p);
  const all = await unpack(text);
  ctx.drawImage(all, ...spot(p.part, all.width, all.height), 0, 0, p.w, p.h);
  const { data } = ctx.getImageData(0, 0, p.w, p.h);
  return Uint8ClampedArray.from({ length: p.w * p.h }, (_, i) => data[i * 4]!);
}
