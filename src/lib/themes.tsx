// ธีมสีของเว็บ สีเก็บใน themes.json ใช้ร่วมกับมอคอัป · ตัวเครื่องพิมพ์ดีดตามธีม เว้นแต่เลือกสีเครื่องไว้เอง
import { isDark, shadeOf, type Tones, write } from "./keep";
import THEMES from "./themes.json";

export { THEMES };
export type Theme = (typeof THEMES)[number];
/** สีเครื่องที่มีให้เลือก สีซ้ำเอาธีมแรก */
export const BODIES = THEMES.filter((t, i) => THEMES.findIndex((o) => o.body === t.body) === i);

/** ใช้ธีมนี้ ธีมมืดนับเป็นโหมดมืด สีของฝั่งที่เพิ่งออกมาจำไว้ให้ปุ่มโหมดมืดพากลับ */
export function wear(t: Tones, theme: Theme): Tones {
  const shade = shadeOf(theme);
  const next = { ...t, ...shade, body: t.own ? t.body : theme.body };
  next.night = isDark(next);
  if (next.night !== !!t.night) write(t.night ? "night" : "day", shadeOf(t));
  return next;
}
/** ธีมที่ใช้อยู่ แต่งสีเองแล้วไม่ตรงกับธีมไหนได้ undefined */
export const worn = (t: Tones) => {
  const now = JSON.stringify(shadeOf(t));
  return THEMES.find((x) => JSON.stringify(shadeOf(x)) === now);
};
/** เลือกสีเครื่องเอง ไม่ส่งสีคือกลับไปตามธีม */
export const dye = (t: Tones, body?: string): Tones =>
  body ? { ...t, body, own: true } : { ...t, body: worn(t)?.body ?? t.body, own: false };
