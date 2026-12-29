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
export type Tones = Record<(typeof COLORS)[number]["id"], string> & {
  kind: InkKind;
  night?: boolean;
  /** เลือกสีเครื่องพิมพ์ดีดเอง เปลี่ยนธีมแล้วสีเครื่องอยู่เดิม */
  own?: boolean;
};
export const FIRST_COLORS = Object.fromEntries(COLORS.map((c) => [c.id, c.first])) as Omit<
  Tones,
  "kind" | "night" | "own"
>;
export const FIRST_TONES: Tones = { ...FIRST_COLORS, kind: "typewriter" };

/** สีที่โหมดมืดเปลี่ยน ตัวเครื่อง หมึก และกระดาษคงเดิม เพราะเป็นของจริงบนโต๊ะ */
type Shade = Pick<Tones, "screen" | "panel" | "text" | "accent">;
const NIGHT: Shade = { screen: "#3a3b41", panel: "#222328", text: "#ecebe6", accent: "#d9736d" };
export const shadeOf = ({ screen, panel, text, accent }: Shade): Shade => ({ screen, panel, text, accent });
/** แผงมืดจริงไหม รวมที่เลือกสีเองตอนอยู่โหมดสว่าง ใช้เลือกสีข้อความเตือน */
export const isDark = (t: Tones) => light(t.panel) < 0.4;
/** สลับสว่างกับมืด จำสีที่แต่งไว้ของแต่ละฝั่ง สลับกลับมาแล้วยังอยู่ */
export function flipNight(t: Tones): Tones {
  const [from, to, first] = t.night
    ? (["night", "day", shadeOf(FIRST_COLORS)] as const)
    : (["day", "night", NIGHT] as const);
  write(from, shadeOf(t));
  return { ...t, ...first, ...read<Partial<Shade>>(to, {}), night: !t.night };
}
/** สีตั้งต้นของโหมดที่ใช้อยู่ */
export const resetTones = (t: Tones): Tones => ({ ...t, ...FIRST_COLORS, ...(t.night ? NIGHT : {}), own: false });

export type Seed = Recipe & { id: string; at: number; photo: string; photoKey: string; thumb: string; count: number };

/** มีค่าเมื่อเป็นหน้าของตัวตรวจ */
export const CHECK = new URLSearchParams(location.search).get("check");
/** ตัวตรวจใช้ที่เก็บคนละชุด งานจริงของคนใช้จึงไม่มีทางโดนลบหรือทับ */
export const NAME = CHECK ? "typewriter-art-check:" : "typewriter-art:";
const LIMIT = 80;

// ตรวจรอบใหม่ต้องเริ่มจากว่าง
if (CHECK === "1")
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(NAME)) localStorage.removeItem(k);
  } catch {
    // เบราว์เซอร์ไม่ให้เก็บ ก็ไม่มีอะไรค้าง
  }

export function read<T>(key: string, other: T): T {
  try {
    const v = localStorage.getItem(NAME + key);
    return v ? (JSON.parse(v) as T) : other;
  } catch {
    return other; // เบราว์เซอร์ไม่ให้เก็บ หรือของที่เก็บไว้เสีย ใช้ค่าตั้งต้นแทน
  }
}

/** ของที่เป็นความชอบ ล้างงานแล้วยังอยู่ */
const TASTE = ["lang", "tones", "day", "night", "noise", "folds", "thai-marks"].map((k) => NAME + k);
/** ล้างทุกอย่างที่เป็นงาน คืนของเดิมไว้เผื่อเอากลับ */
export function wipeKept(): Record<string, string> {
  try {
    const old = Object.fromEntries(
      Object.entries(localStorage).filter(([k]) => k.startsWith(NAME) && !TASTE.includes(k)),
    ) as Record<string, string>;
    for (const k of Object.keys(old)) localStorage.removeItem(k);
    return old;
  } catch {
    return {}; // เบราว์เซอร์ไม่ให้เก็บ ไม่มีอะไรให้ล้าง แต่จอต้องล้างต่อได้
  }
}
/** คืนว่าเก็บกลับลงเครื่องได้ครบไหม */
export function putBack(old: Record<string, string>): boolean {
  // ระหว่างที่ล้างไว้ อีกแท็บอาจวาดเพิ่มแล้ว seed ต้องอยู่ครบทั้งสองฝั่ง
  const since = readSeeds();
  let whole = true;
  for (const [k, v] of Object.entries(old))
    try {
      localStorage.setItem(k, v);
    } catch {
      whole = false;
    }
  return since.length ? saveSeeds(since.reduceRight(addSeed, readSeeds())).ok && whole : whole;
}

/** ของที่เก็บครั้งล่าสุดไม่ลง ในเครื่องจึงเก่ากว่าที่แท็บนี้จำไว้ */
const unsaved = new Set<string>();
/** คืนว่าเก็บสำเร็จไหม */
export function write(key: string, v: unknown): boolean {
  try {
    localStorage.setItem(NAME + key, JSON.stringify(v));
    unsaved.delete(key);
    return true;
  } catch {
    unsaved.add(key);
    return false;
  }
}
export function forget(key: string) {
  try {
    localStorage.removeItem(NAME + key);
  } catch {
    // เบราว์เซอร์ไม่ให้เก็บ ก็ไม่มีอะไรให้ลบ
  }
}
/** ฉบับล่าสุดก่อนแก้ อีกแท็บอาจเพิ่มไว้แล้ว เขียนจากที่แท็บนี้จำไว้จะทับของอีกแท็บ */
export const newest = <T,>(key: string, mine: T, load: () => T) => (unsaved.has(key) ? mine : load());
/** อีกแท็บแก้ของชิ้นนี้เมื่อไหร่เรียก `f` คืนตัวเลิกฟัง */
export function onOther(key: string, f: () => void) {
  const hear = (e: StorageEvent) => {
    if (e.key === NAME + key || e.key === null) f();
  };
  addEventListener("storage", hear);
  return () => removeEventListener("storage", hear);
}

/** seed ที่เก็บจากรุ่นก่อนไม่มีค่าของใหม่ เติมให้ครบ */
export const readSeeds = () =>
  read<Seed[]>("seeds", []).map((s) => ({ ...s, ...recipeOf(s), id: idOf(s.photoKey, s) }));
export const addSeed = (list: Seed[], s: Seed) => [s, ...list.filter((x) => x.id !== s.id)].slice(0, LIMIT);
/** เก็บรายการ ที่เต็มแล้วทิ้งอันเก่าสุดทีละน้อยจนพอ คืนรายการที่เก็บได้จริง */
export function saveSeeds(list: Seed[]): { list: Seed[]; ok: boolean } {
  // ชื่อคิดใหม่ได้จากสูตร ไม่ต้องเก็บซ้ำ
  const bare = list.map((s) => ({ ...s, id: undefined }));
  for (let n = list.length; n >= Math.min(1, list.length); n--) {
    if (write("seeds", bare.slice(0, n))) return { list: list.slice(0, n), ok: true };
  }
  return { list, ok: false };
}
export const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]! % 1_000_000;

/** สว่างแค่ไหนตามที่ตาเห็น 0 ถึง 1 */
function light(hex: string) {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}
/** ตัวหนังสือบนปุ่มสีหลัก เลือกขาวหรือดำตามความสว่างของปุ่ม */
export const readable = (hex: string) => (light(hex) > 0.55 ? "#1a1a1a" : "#ffffff");
