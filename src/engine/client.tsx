// ฝั่งหน้าจอของเธรดคำนวณ ถามแล้วรอคำตอบเป็นข้อ ๆ
import type { Thai } from "../lib/faces";
import { isHuge } from "../lib/room";
import type { Ask, DrawJob, Drawn, FileJob, Reply, Way } from "./worker";

/** ทำไปแล้วเท่าไหร่ looked คือดูแสงเงาของรูปไปแล้วกี่ส่วน มีเฉพาะตอนวาด */
export type Step = (n: number, looked: number) => void;
type Wait = { ok: (v: unknown) => void; fail: (e: Error) => void; step?: Step };
type Open = Ask extends infer A ? (A extends { id: number } ? Omit<A, "id"> : never) : never;

const waits = new Map<number, Wait>();
let next = 1;
const hear = (e: MessageEvent<Reply>) => {
  const w = waits.get(e.data.id);
  if (!w) return;
  if (e.data.progress !== undefined) return w.step?.(e.data.progress, e.data.looked ?? 1);
  waits.delete(e.data.id);
  if (e.data.error) w.fail(new Error(e.data.error));
  else w.ok(e.data.ok);
};
const hire = () => {
  const w = new Worker(new URL("./worker.tsx", import.meta.url), { type: "module" });
  w.addEventListener("message", hear);
  return w;
};
const broken = () => new Error("เธรดคำนวณหยุดทำงาน กรุณาเปิดหน้านี้ใหม่");
const worker = hire();
worker.addEventListener("error", () => {
  for (const w of waits.values()) w.fail(broken());
  waits.clear();
});

/** เธรดของภาพใหญ่ แรมที่ตัววาดขอไปแล้วคืนไม่ได้จนกว่าเธรดจะจบ จึงใช้ครั้งเดียวแล้วเลิก */
let huge: { worker: Worker; id: number } | null = null;
function drop(id?: number) {
  if (!huge || (id !== undefined && huge.id !== id)) return;
  huge.worker.terminate();
  waits.get(huge.id)?.ok(null);
  waits.delete(huge.id);
  huge = null;
}
/** เลิกวาดทั้งเธรดเล็กและเธรดใหญ่ งานที่ค้างอยู่ได้ null */
function halt() {
  drop();
  worker.postMessage({ do: "halt", id: next++ } satisfies Ask);
}
function drawHuge(job: DrawJob, step: Step): Promise<Drawn | null> {
  halt();
  const id = next++;
  huge = { worker: hire(), id };
  const mine = huge.worker;
  return new Promise<Drawn | null>((ok, fail) => {
    waits.set(id, { ok: ok as (v: unknown) => void, fail, step });
    mine.addEventListener("error", () => {
      waits.delete(id);
      fail(broken());
    });
    // ยกรูปให้เธรดไปเลย ไม่ลอกอีกแผ่น
    mine.postMessage({ do: "draw", job, id } satisfies Ask, [job.rgba.buffer, job.paint.buffer]);
  }).finally(() => drop(id));
}

function ask<T>(a: Open, step?: Step): Promise<T> {
  const id = next++;
  return new Promise<T>((ok, fail) => {
    waits.set(id, { ok: ok as (v: unknown) => void, fail, step });
    worker.postMessage({ ...a, id });
  });
}

export const engine = {
  glyphs: (cell: number, thai: Thai) => ask<string>({ do: "glyphs", cell, thai }),
  /** ได้ null เมื่อมีการสั่งวาดใหม่แทรกเข้ามา ภาพใหญ่ยก `rgba` กับ `paint` ไปเลย ใช้ต่อไม่ได้ */
  draw: (job: DrawJob, step: Step) => {
    if (isHuge(job.sheet[0]!, job.sheet[1]!)) return drawHuge(job, step);
    drop();
    return ask<Drawn | null>({ do: "draw", job }, step);
  },
  halt,
  order: (raw: Uint16Array, cell: number, line: number, way: Way) =>
    ask<Uint32Array>({ do: "order", raw, cell, line, way }),
  /** รูปขาวดำที่ได้จากส่วนผสมสีนี้ */
  grey: (rgba: Uint8ClampedArray, w: number, tint: number[]) => ask<Uint8Array>({ do: "grey", rgba, w, tint }),
  /** รูปความเข้มที่ตัววาดตั้งใจจะทำให้ได้ */
  want: (rgba: Uint8ClampedArray, sheet: number[], knobs: number[], paint = new Uint8Array()) =>
    ask<Uint8Array>({ do: "want", rgba, sheet, knobs, paint }),
  file: (job: FileJob, step: (n: number) => void) => ask<Blob>({ do: "file", job }, step),
};
