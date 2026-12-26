// ของที่จำไว้ในเบราว์เซอร์ สีของหน้าจอ และทุก seed ที่เคยวาด
import type { Crop, Knobs, Paper } from "./paper";

export const COLORS = [
  { id: "screen", name: "พื้นหลังหน้าจอ", first: "#ffffff" },
  { id: "panel", name: "แผงเครื่องมือ", first: "#ffffff" },
  { id: "text", name: "ตัวหนังสือ", first: "#23262b" },
  { id: "accent", name: "ปุ่มและแถบเลื่อน", first: "#9c2f2f" },
  { id: "body", name: "ตัวเครื่องพิมพ์ดีด", first: "#17181b" },
  { id: "ink", name: "หมึก", first: "#17171a" },
  { id: "paper", name: "กระดาษ", first: "#ffffff" },
] as const;
export type Tones = Record<(typeof COLORS)[number]["id"], string>;
export const FIRST_TONES = Object.fromEntries(COLORS.map((c) => [c.id, c.first])) as Tones;

export type Recipe = { seed: number; knobs: Knobs; paper: Paper; crop: Crop };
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

/** คืนว่าเก็บสำเร็จไหม */
export function write(key: string, v: unknown): boolean {
  try {
    localStorage.setItem(NAME + key, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}

export const addSeed = (list: Seed[], s: Seed) => [s, ...list.filter((x) => x.id !== s.id)].slice(0, LIMIT);
export const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]! % 1_000_000;

/** ตัวหนังสือบนปุ่มสีหลัก เลือกขาวหรือดำตามความสว่างของปุ่ม */
export function readable(hex: string) {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.299 * r + 0.587 * g + 0.114 * b > 0.6 ? "#1a1a1a" : "#ffffff";
}
