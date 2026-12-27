// สีแบบที่ตาเห็น (OKLab) ใช้วัดว่าสองสีต่างกันแค่ไหน น้ำเงินเข้มกับดำต่างกันชัด ซึ่งวัดจากแดงเขียวน้ำเงินตรง ๆ จะเกือบเท่ากัน
const line = Float32Array.from({ length: 256 }, (_, i) => {
  const v = i / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
});

export type Color = readonly [number, number, number];

/** แปลงทั้งรูป ช่องละสามค่า ความสว่าง แดงถึงเขียว เหลืองถึงน้ำเงิน */
export function seen(rgba: Uint8ClampedArray) {
  const out = new Float32Array((rgba.length / 4) * 3);
  for (let i = 0, k = 0; i < rgba.length; i += 4, k += 3) {
    const [r, g, b] = [line[rgba[i]!]!, line[rgba[i + 1]!]!, line[rgba[i + 2]!]!];
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    out[k] = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
    out[k + 1] = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    out[k + 2] = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  }
  return out;
}

export const colorAt = (see: Float32Array, i: number): Color => [see[i * 3]!, see[i * 3 + 1]!, see[i * 3 + 2]!];

/** ต่างกันแค่ไหน 0 คือสีเดียวกัน ดำกับขาวได้ 1 · เฉดสีนับสองเท่าของความสว่าง เงาบนของชิ้นเดียวกันจึงยังนับว่าใกล้ */
export const apart = (see: Float32Array, i: number, c: Color) =>
  Math.hypot(see[i * 3]! - c[0], (see[i * 3 + 1]! - c[1]) * 2, (see[i * 3 + 2]! - c[2]) * 2);
