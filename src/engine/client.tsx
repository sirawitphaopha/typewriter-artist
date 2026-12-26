// ฝั่งหน้าจอของเธรดคำนวณ ถามแล้วรอคำตอบเป็นข้อ ๆ
import type { Ask, DrawJob, FileJob, Reply } from "./worker";

type Wait = { ok: (v: unknown) => void; fail: (e: Error) => void; step?: (n: number) => void };
type Open = Ask extends infer A ? (A extends { id: number } ? Omit<A, "id"> : never) : never;

const waits = new Map<number, Wait>();
let next = 1;
const worker = new Worker(new URL("./worker.tsx", import.meta.url), { type: "module" });

worker.addEventListener("message", (e: MessageEvent<Reply>) => {
  const w = waits.get(e.data.id);
  if (!w) return;
  if (e.data.progress !== undefined) return w.step?.(e.data.progress);
  waits.delete(e.data.id);
  if (e.data.error) w.fail(new Error(e.data.error));
  else w.ok(e.data.ok);
});
worker.addEventListener("error", () => {
  for (const w of waits.values()) w.fail(new Error("เธรดคำนวณหยุดทำงาน กรุณาเปิดหน้านี้ใหม่"));
  waits.clear();
});

function ask<T>(a: Open, step?: (n: number) => void): Promise<T> {
  const id = next++;
  return new Promise<T>((ok, fail) => {
    waits.set(id, { ok: ok as (v: unknown) => void, fail, step });
    worker.postMessage({ ...a, id });
  });
}

export const engine = {
  glyphs: (cell: number) => ask<string>({ do: "glyphs", cell }),
  /** ได้ null เมื่อมีการสั่งวาดใหม่แทรกเข้ามา */
  draw: (job: DrawJob, step: (n: number) => void) => ask<Uint16Array | null>({ do: "draw", job }, step),
  order: (raw: Uint16Array, cell: number, line: number, topDown: boolean) =>
    ask<Uint32Array>({ do: "order", raw, cell, line, topDown }),
  file: (job: FileJob, step: (n: number) => void) => ask<Blob>({ do: "file", job }, step),
};
