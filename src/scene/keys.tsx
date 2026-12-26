// ผังแป้นพิมพ์อังกฤษ แป้นละสองตัว ตัวล่างกับตัวที่ต้องกดยกแคร่
export const ROWS = ["1234567890-=", "qwertyuiop[]\\", "asdfghjkl;'", "`zxcvbnm,./"] as const;
const UPPER: Record<string, string> = Object.fromEntries(
  [..."1234567890-=[]\\;'`,./"].map((c, i) => [c, '!@#$%^&*()_+{}|:"~<>?'[i] ?? c]),
);

export type KeySpot = { low: string; high: string; row: number; col: number; count: number };
export const KEYS: KeySpot[] = ROWS.flatMap((r, row) =>
  [...r].map((low, col) => ({ low, high: UPPER[low] ?? low.toUpperCase(), row, col, count: r.length })),
);

const byChar = new Map<string, number>();
KEYS.forEach((k, i) => byChar.set(k.low, i).set(k.high, i));

/** ตัวอักษรลำดับที่ `glyph` (นับจาก !) อยู่แป้นไหน และต้องกดยกแคร่ไหม */
export function keyOf(glyph: number) {
  const ch = String.fromCharCode(33 + glyph);
  const key = byChar.get(ch) ?? 0;
  return { key, shift: KEYS[key]?.high === ch };
}
