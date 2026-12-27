// ผังแป้นพิมพ์ แป้นละสี่ตัว อังกฤษสองตัวกับไทยสองตัว ตัวบนคือตัวที่ต้องกดยกแคร่
import { charOf } from "../lib/letters";

export const ROWS = ["1234567890-=", "qwertyuiop[]\\", "asdfghjkl;'", "`zxcvbnm,./"] as const;
const UPPER: Record<string, string> = Object.fromEntries(
  [..."1234567890-=[]\\;'`,./"].map((c, i) => [c, '!@#$%^&*()_+{}|:"~<>?'[i] ?? c]),
);
/** แป้นเกษมณี ช่องว่างคือแป้นที่เป็นเครื่องหมาย ซึ่งใช้ตัวอังกฤษแทน */
const THAI_LOW = ["ๅ  ภถุึคตจขช", "ๆไำพะัีรนยบลฃ", "ฟหกดเ้่าสวง", " ผปแอิืทมใฝ"];
const THAI_HIGH = [" ๑๒๓๔ู฿๕๖๗๘๙", "๐ ฎฑธํ๊ณฯญฐ ฅ", "ฤฆฏโฌ็๋ษศซ ", "   ฉฮฺ์ ฒฬฦ"];

/** thai คือตัวไทยของแป้นนี้ ว่างคือไม่มี */
export type KeySpot = { low: string; high: string; thai: [string, string]; row: number; col: number; count: number };
export const KEYS: KeySpot[] = ROWS.flatMap((r, row) =>
  [...r].map((low, col) => ({
    low,
    high: UPPER[low] ?? low.toUpperCase(),
    thai: [THAI_LOW[row]![col]!.trim(), THAI_HIGH[row]![col]!.trim()],
    row,
    col,
    count: r.length,
  })),
);

const byChar = new Map<string, { key: number; shift: boolean }>();
KEYS.forEach((k, key) => {
  for (const c of [k.low, k.thai[0]]) if (c) byChar.set(c, { key, shift: false });
  for (const c of [k.high, k.thai[1]]) if (c) byChar.set(c, { key, shift: true });
});

/** ตัวอักษรลำดับที่ `glyph` อยู่แป้นไหน และต้องกดยกแคร่ไหม */
export const keyOf = (glyph: number) => byChar.get(charOf(glyph)) ?? { key: 0, shift: false };
