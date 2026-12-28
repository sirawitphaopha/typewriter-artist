// ของที่จำไว้ในเบราว์เซอร์ สีของหน้าจอ และทุก seed ที่เคยวาด
import type { InkKind } from "./inkmaker";
import { idOf, type Recipe, recipeOf } from "./recipe";

export const COLORS = [
  { id: "screen", name: "พื้นหลังหน้าจอ", first: "#ffffff" },
  { id: "panel", name: "แผงเครื่องมือ", first: "#ffffff" },
  { id: "text", name: "ตัวหนังสือ", first: "#23262b" },
  { id: "accent", name: "ปุ่มและแถบเลื่อน", first: "#9c2f2f" },
  { id: "body", name: "ตัวเครื่องพิมพ์ดีด", first: "#17181b" },
  { id: "ink", name: "หมึก", first: "#17171a" },
  { id: "paper", name: "กระดาษ", first: "#ffffff" },
] as const;
export type Tones = Record<(typeof COLORS)[number]["id"], string> & { kind: InkKind };
export const FIRST_COLORS = Object.fromEntries(COLORS.map((c) => [c.id, c.first])) as Omit<Tones, "kind">;
export const FIRST_TONES: Tones = { ...FIRST_COLORS, kind: "typewriter" };

export type Seed = Recipe & { id: string; at: number; photo: string; photoKey: string; thumb: string; count: number };

const NAME = "typewriter-art:";
const LIMIT = 80;

export function read<T>(key: string, other: T): T {
  try {
    const v = localStorage.getItem(NAME + key);
    return v ? (JSON.parse(v) as T) : other;
  } catch {
    return other; // เบราว์เซอร์ไม่ให้เก็บ หรือของที่เก็บไว้เสีย ใช้ค่าตั้งต้นแทน
  }
}

/** ของที่เป็นความชอบ ล้างงานแล้วยังอยู่ */
const TASTE = ["lang", "tones", "noise", "folds"].map((k) => NAME + k);
/** ล้างทุกอย่างที่เป็นงาน คืนของเดิมไว้เผื่อเอากลับ */
export function wipeKept(): Record<string, string> {
  const old = Object.fromEntries(
    Object.entries(localStorage).filter(([k]) => k.startsWith(NAME) && !TASTE.includes(k)),
  ) as Record<string, string>;
  for (const k of Object.keys(old)) localStorage.removeItem(k);
  return old;
}
export function putBack(old: Record<string, string>) {
  for (const [k, v] of Object.entries(old)) localStorage.setItem(k, v);
}

/** คืนว่าเก็บสำเร็จไหม */
export function write(key: string, v: unknown): boolean {
  try {
    localStorage.setItem(NAME + key, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}

/** seed ที่เก็บจากรุ่นก่อนไม่มีค่าของใหม่ เติมให้ครบ */
export const readSeeds = () =>
  read<Seed[]>("seeds", []).map((s) => ({ ...s, ...recipeOf(s), id: idOf(s.photoKey, s) }));
export const addSeed = (list: Seed[], s: Seed) => [s, ...list.filter((x) => x.id !== s.id)].slice(0, LIMIT);
export const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]! % 1_000_000;

/** ตัวหนังสือบนปุ่มสีหลัก เลือกขาวหรือดำตามความสว่างของปุ่ม */
export function readable(hex: string) {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.299 * r + 0.587 * g + 0.114 * b > 0.6 ? "#1a1a1a" : "#ffffff";
}
