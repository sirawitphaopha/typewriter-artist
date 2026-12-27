// รอยแปรงที่ระบายบนรูป เก็บเป็นภาพเล็กหนึ่งช่องสี 128 คือไม่แตะ มากกว่าคือสว่างขึ้น น้อยกว่าคือเข้มขึ้น
import { apart, colorAt, seen } from "./eye";
import { clamp } from "./paper";

export const NONE = 128;
/** รูปย่อที่ใช้ระบาย ด้านยาวเท่านี้พิกเซล ละเอียดกว่าตัวอักษรบน A4 ราวห้าเท่า */
export const WIDE = 480;
/** see คือสีแบบที่ตาเห็น ช่องละสามค่า */
export type Pixels = { rgba: Uint8ClampedArray; see: Float32Array; w: number; h: number };
export type Paint = Uint8ClampedArray;

export const blank = (p: Pixels): Paint => new Uint8ClampedArray(p.w * p.h).fill(NONE);
export const clean = (p: Paint) => p.every((v) => v === NONE);

/** รูปย่อบนพื้นขาว */
export function shrink(bitmap: ImageBitmap, wide = WIDE): Pixels {
  const k = Math.min(1, wide / Math.max(bitmap.width, bitmap.height));
  const [w, h] = [Math.max(1, Math.round(bitmap.width * k)), Math.max(1, Math.round(bitmap.height * k))];
  const ctx = new OffscreenCanvas(w, h).getContext("2d");
  if (!ctx) throw new Error("เบราว์เซอร์เตรียมรูปไม่ได้");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, w, h);
  const rgba = ctx.getImageData(0, 0, w, h).data;
  return { rgba, see: seen(rgba), w, h };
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

/** เก็บเป็นข้อความสั้น ๆ ไปกับสูตร ไม่มีรอยแปรงได้ข้อความว่าง */
export function pack(paint: Paint, w: number, h: number) {
  if (clean(paint)) return "";
  const c = document.createElement("canvas");
  [c.width, c.height] = [w, h];
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("เบราว์เซอร์เก็บรอยแปรงไม่ได้");
  const img = ctx.createImageData(w, h);
  paint.forEach((v, i) => img.data.set([v, v, v, 255], i * 4));
  ctx.putImageData(img, 0, 0);
  return c.toDataURL("image/png");
}

/** ภาพรอยแปรงที่วางบนกระดาษได้ */
export async function unpack(text: string) {
  return createImageBitmap(await (await fetch(text)).blob());
}

/** อ่านกลับมาแก้ต่อ รูปย่อขนาดไม่ตรงกันก็ยืดให้ */
export async function reopen(text: string, p: Pixels): Promise<Paint> {
  if (!text) return blank(p);
  const ctx = new OffscreenCanvas(p.w, p.h).getContext("2d");
  if (!ctx) return blank(p);
  ctx.drawImage(await unpack(text), 0, 0, p.w, p.h);
  const { data } = ctx.getImageData(0, 0, p.w, p.h);
  return Uint8ClampedArray.from({ length: p.w * p.h }, (_, i) => data[i * 4]!);
}
