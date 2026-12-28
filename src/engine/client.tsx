// ฝั่งหน้าจอของเธรดคำนวณ ถามแล้วรอคำตอบเป็นข้อ ๆ
import type { Ask, DrawJob, Drawn, FileJob, Reply, Way } from "./worker";

/** ทำไปแล้วเท่าไหร่ looked คือดูแสงเงาของรูปไปแล้วกี่ส่วน มีเฉพาะตอนวาด */
export type Step = (n: number, looked: number) => void;
type Wait = { ok: (v: unknown) => void; fail: (e: Error) => void; step?: Step };
type Open = Ask extends infer A ? (A extends { id: number } ? Omit<A, "id"> : never) : never;

const waits = new Map<number, Wait>();
let next = 1;
const worker = new Worker(new URL("./worker.tsx", import.meta.url), { type: "module" });

worker.addEventListener("message", (e: MessageEvent<Reply>) => {
  const w = waits.get(e.data.id);
  if (!w) return;
  if (e.data.progress !== undefined) return w.step?.(e.data.progress, e.data.looked ?? 1);
  waits.delete(e.data.id);
  if (e.data.error) w.fail(new Error(e.data.error));
  else w.ok(e.data.ok);
});
worker.addEventListener("error", () => {
  for (const w of waits.values()) w.fail(new Error("เธรดคำนวณหยุดทำงาน กรุณาเปิดหน้านี้ใหม่"));
  waits.clear();
});

function ask<T>(a: Open, step?: Step): Promise<T> {
  const id = next++;
  return new Promise<T>((ok, fail) => {
    waits.set(id, { ok: ok as (v: unknown) => void, fail, step });
    worker.postMessage({ ...a, id });
  });
}

export const engine = {
  glyphs: (cell: number, thai = false) => ask<string>({ do: "glyphs", cell, thai }),
  /** ได้ null เมื่อมีการสั่งวาดใหม่แทรกเข้ามา */
  draw: (job: DrawJob, step: Step) => ask<Drawn | null>({ do: "draw", job }, step),
  order: (raw: Uint16Array, cell: number, line: number, way: Way) =>
    ask<Uint32Array>({ do: "order", raw, cell, line, way }),
  /** รูปขาวดำที่ได้จากส่วนผสมสีนี้ */
  grey: (rgba: Uint8ClampedArray, w: number, tint: number[]) => ask<Uint8Array>({ do: "grey", rgba, w, tint }),
  /** รูปความเข้มที่ตัววาดตั้งใจจะทำให้ได้ */
  want: (rgba: Uint8ClampedArray, sheet: number[], knobs: number[], paint = new Uint8Array()) =>
    ask<Uint8Array>({ do: "want", rgba, sheet, knobs, paint }),
  file: (job: FileJob, step: (n: number) => void) => ask<Blob>({ do: "file", job }, step),
};
