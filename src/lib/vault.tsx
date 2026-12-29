// งานล่าสุดทั้งชิ้น เก็บไว้ในเบราว์เซอร์ ปิดเว็บแล้วเปิดใหม่ได้งานเดิม ใบคำสั่งที่ติ๊กค้างไว้จึงทำต่อได้
import { CHECK } from "./keep";
import type { Curve, LevelId } from "./level";
import type { Recipe } from "./recipe";

export type Work = { file: File; recipe: Recipe; raw: Uint16Array; curve: Curve };
/** งานที่ทำใบคำสั่งค้างไว้ ต้องได้จำนวนครั้งเท่าเดิมด้วย ไม่งั้นใบคำสั่งเป็นคนละใบ */
export type Guided = Work & { level: LevelId; share: number | null };

// ตัวตรวจใช้ที่เก็บแยก งานจริงของคนใช้จึงไม่โดนทับ
const NAME = CHECK ? "typewriter-art-check" : "typewriter-art";
if (CHECK === "1") indexedDB.deleteDatabase(NAME); // ตรวจรอบใหม่ต้องเริ่มจากไม่มีงาน

function open() {
  return new Promise<IDBDatabase>((ok, fail) => {
    const ask = indexedDB.open(NAME, 1);
    ask.onupgradeneeded = () => ask.result.createObjectStore("work");
    ask.onsuccess = () => ok(ask.result);
    ask.onerror = () => fail(ask.error ?? new Error("เปิดที่เก็บงานไม่ได้"));
  });
}
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => Pick<IDBRequest<T>, "result">) {
  const db = await open();
  try {
    return await new Promise<T>((ok, fail) => {
      const t = db.transaction("work", mode);
      const ask = f(t.objectStore("work"));
      t.oncomplete = () => ok(ask.result);
      t.onerror = t.onabort = () => fail(t.error ?? new Error("เก็บงานไม่ได้"));
    });
  } finally {
    db.close();
  }
}

/** last คืองานล่าสุด · guide:ชื่อใบ คืองานของใบคำสั่งที่ติ๊กค้างไว้ ใบละงาน · paint:ชื่อ คือรอยแปรงของ seed
 * guide เฉย ๆ คือใบเดียวที่รุ่น 0.2.5 ลงไป เก็บไว้ ชื่อใบเป็นค่าว่าง */
export const keepWork = (w: Work) => run("readwrite", (s) => s.put(w, "last"));
export const lastWork = () => run<Work | undefined>("readonly", (s) => s.get("last"));
const sheetKey = (id: string) => (id ? `guide:${id}` : "guide");
/** งานของใบเดิมไม่เปลี่ยน เก็บครั้งแรกครั้งเดียว ติ๊กครั้งต่อไปแค่ดูว่ายังอยู่ */
export const keepGuided = (id: string, w: Guided) =>
  run("readwrite", (s) => {
    const had = s.getKey(sheetKey(id));
    had.onsuccess = () => had.result === undefined && s.put(w, sheetKey(id));
    return had;
  });
export const guidedWork = (id: string) => run<Guided | undefined>("readonly", (s) => s.get(sheetKey(id)));
export const dropGuided = (id: string) => run("readwrite", (s) => s.delete(sheetKey(id)));

export const keepPaint = (name: string, paint: string) => run("readwrite", (s) => s.put(paint, `paint:${name}`));
export const readPaint = (name: string) => run<string | undefined>("readonly", (s) => s.get(`paint:${name}`));
/** ลบรอยแปรงที่ไม่มี seed ไหนใช้แล้ว */
export const prunePaints = (used: Set<string>) =>
  run("readwrite", (s) => {
    const all = s.getAllKeys();
    all.onsuccess = () => {
      for (const k of all.result) if (String(k).startsWith("paint:") && !used.has(String(k).slice(6))) s.delete(k);
    };
    return all;
  });

export type Taken = [IDBValidKey, unknown][];
/** หยิบงานที่เก็บไว้ออกมาทั้งหมด หยิบกับลบเป็นจังหวะเดียว งานที่เก็บทีหลังจึงไม่โดนลบไปด้วย */
export const takeWorks = () =>
  run<Taken>("readwrite", (s) => {
    const [keys, works] = [s.getAllKeys(), s.getAll()];
    s.clear();
    return {
      get result(): Taken {
        return keys.result.map((k, i) => [k, works.result[i]]);
      },
    };
  });
export const returnWorks = (taken: Taken) =>
  run("readwrite", (s) => {
    for (const [k, w] of taken) s.put(w, k);
    return s.count();
  });
