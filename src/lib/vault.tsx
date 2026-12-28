// งานล่าสุดทั้งชิ้น เก็บไว้ในเบราว์เซอร์ ปิดเว็บแล้วเปิดใหม่ได้งานเดิม ใบคำสั่งที่ติ๊กค้างไว้จึงทำต่อได้
import type { Curve, LevelId } from "./level";
import type { Recipe } from "./recipe";

export type Work = { file: File; recipe: Recipe; raw: Uint16Array; curve: Curve };
/** งานที่ทำใบคำสั่งค้างไว้ ต้องได้จำนวนครั้งเท่าเดิมด้วย ไม่งั้นใบคำสั่งเป็นคนละใบ */
export type Guided = Work & { level: LevelId; share: number | null };

// ตัวตรวจใช้ที่เก็บแยก งานจริงของคนใช้จึงไม่โดนทับ
const check = new URLSearchParams(location.search).get("check");
const NAME = check ? "typewriter-art-check" : "typewriter-art";
if (check === "1") indexedDB.deleteDatabase(NAME); // ตรวจรอบใหม่ต้องเริ่มจากไม่มีงาน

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

/** last คืองานล่าสุด · guide คืองานที่ติ๊กใบคำสั่งค้างไว้ วาดรูปอื่นต่อแล้วก็ยังอยู่ */
export const keepWork = (w: Work) => run("readwrite", (s) => s.put(w, "last"));
export const lastWork = () => run<Work | undefined>("readonly", (s) => s.get("last"));
export const keepGuided = (w: Guided) => run("readwrite", (s) => s.put(w, "guide"));
/** หยิบงานที่เก็บไว้ออกมาทั้งหมด หยิบกับลบเป็นจังหวะเดียว งานที่เก็บทีหลังจึงไม่โดนลบไปด้วย */
export const takeWorks = () =>
  run("readwrite", (s) => {
    const [last, guide] = [s.get("last"), s.get("guide")];
    s.clear();
    return {
      get result(): { last?: Work; guide?: Guided } {
        return { last: last.result, guide: guide.result };
      },
    };
  });
export const guidedWork = () => run<Guided | undefined>("readonly", (s) => s.get("guide"));
