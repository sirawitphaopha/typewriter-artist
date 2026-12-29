// สีข้อความเตือนกับข้อความว่าเรียบร้อย ให้อ่านออกบนแผงทุกสี รวมสีที่คนใช้เลือกเอง
type Rgb = [number, number, number];
const rgb = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as Rgb;
/** ความสว่างตามสูตร WCAG */
const glow = (c: Rgb) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** สองสีต่างกันกี่เท่า */
export function apart(a: Rgb, b: Rgb) {
  const [x, y] = [glow(a), glow(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
const BLACK: Rgb = [0, 0, 0];
const WHITE: Rgb = [255, 255, 255];
/** เกณฑ์อ่านสบายคือ 4.5 เผื่อไว้ให้ปุ่มที่ย้อมสีบาง ๆ */
const ENOUGH = 4.9;
/** ตัวแรกใช้บนพื้นสว่าง ตัวหลังใช้บนพื้นมืด */
const BAD = ["#c10007", "#ff9f98"] as const;
const GOOD = ["#008236", "#86d8a0"] as const;

/** เข้มขึ้นหรือสว่างขึ้นจากสีตั้งต้นเท่าที่จำเป็น พื้นสีกลางมากจนไปไม่ถึงเกณฑ์ได้ดำหรือขาว */
function legible([deep, pale]: readonly [string, string], ground: string) {
  const back = rgb(ground);
  const dark = apart(BLACK, back) < apart(WHITE, back);
  const [from, to] = [rgb(dark ? pale : deep), dark ? WHITE : BLACK];
  for (let k = 0; k < 1; k += 0.04) {
    const c = from.map((v, i) => Math.round(v + (to[i]! - v) * k)) as Rgb;
    if (apart(c, back) >= ENOUGH) return `rgb(${c.join(" ")})`;
  }
  return `rgb(${to.join(" ")})`;
}
export const badOn = (panel: string) => legible(BAD, panel);
export const goodOn = (panel: string) => legible(GOOD, panel);
