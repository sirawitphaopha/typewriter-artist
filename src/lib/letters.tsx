// ตัวอักษรทุกตัวที่พิมพ์ได้ ลำดับเดียวกับในตัววาด อังกฤษ 94 ตัวก่อน แล้วต่อด้วยไทย 83 ตัว
const span = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => String.fromCharCode(a + i));
export const LATIN = span(33, 126);
export const THAI = [...span(0xe01, 0xe3a), ...span(0xe3f, 0xe3f), ...span(0xe40, 0xe4d), ...span(0xe50, 0xe59)];
export const LETTERS = [...LATIN, ...THAI];

const at = new Map(LETTERS.map((c, i) => [c, i]));
export const charOf = (glyph: number) => LETTERS[glyph] ?? "";
export const glyphOf = (c: string) => at.get(c) ?? -1;
/** สระบน สระล่าง และวรรณยุกต์ เคาะแล้วแคร่ไม่เลื่อน */
export const still = (c: string) => /[\u0e31\u0e34-\u0e3a\u0e47-\u0e4d]/.test(c);
/** ให้อ่านออกเมื่ออยู่ลำพัง สระบนกับวรรณยุกต์ต้องมีวงกลมให้เกาะ */
export const alone = (c: string) => (still(c) ? `\u25cc${c}` : c === "ำ" ? `\u00a0${c}` : c);

export const SCRIPTS = [
  { id: "en", name: "อังกฤษ" },
  { id: "th", name: "ไทย" },
  { id: "mix", name: "ไทยปนอังกฤษ" },
] as const;
export type Script = (typeof SCRIPTS)[number]["id"];
/** ตัวอักษรของภาษานี้ */
export const lettersOf = (s: Script) => (s === "en" ? LATIN : s === "th" ? THAI : LETTERS);
