// ฝั่งหน้าจอของเธรดคำนวณ ถามแล้วรอคำตอบเป็นข้อ ๆ
import type { Thai } from "../lib/faces";
import { isHuge } from "../lib/room";
import type { Ask, DrawJob, Drawn, FileJob, Reply, Way } from "./worker";

/** ทำไปแล้วเท่าไหร่ looked คือดูแสงเงาของรูปไปแล้วกี่ส่วน มีเฉพาะตอนวาด */
export type Step = (n: number, looked: number) => void;
/** again คือคำสั่งที่ส่งให้เธรดเล็กไป เธรดถูกเปลี่ยนกลางทางแล้วส่งซ้ำได้ null คืองานวาด ซึ่งส่งซ้ำไม่ได้เพราะไม่ถือรูปไว้ */
type Wait = { ok: (v: unknown) => void; fail: (e: Error) => void; step?: Step; again?: Ask | null };
type Open = Ask extends infer A ? (A extends { id: number } ? Omit<A, "id"> : never) : never;

const waits = new Map<number, Wait>();
let next = 1;
/** ส่งคำตอบให้คนที่รอ คืนว่างานนั้นจบแล้วไหม */
function tell({ id, progress, looked, error, ok }: Reply) {
  const w = waits.get(id);
  if (!w) return;
  if (progress !== undefined) return w.step?.(progress, looked ?? 1);
  waits.delete(id);
  if (error) w.fail(new Error(error));
  else w.ok(ok);
}
const hire = (hear: (r: Reply) => void) => {
  const w = new Worker(new URL("./worker.tsx", import.meta.url), { type: "module" });
  w.addEventListener("message", (e: MessageEvent<Reply>) => hear(e.data));
  return w;
};
const broken = () => new Error("เธรดคำนวณหยุดทำงาน กรุณาเปิดหน้านี้ใหม่");

/** แรมของตัววาดโตได้อย่างเดียว เกินนี้แล้วไม่มีงานค้าง เปลี่ยนเธรดใหม่ แรมคืนเครื่องทันที */
const HEAVY = 200e6;
/** เธรดเล็ก ใช้ซ้ำทุกงาน */
let worker: Worker | null = null;
/** ไว้ให้ตัวตรวจดู เปิดเธรดเล็กไปกี่ครั้ง และแรมของตัววาดตอนตอบครั้งล่าสุด */
export const pulse = { hired: 0, heap: 0 };
const mine = () => [...waits].filter(([, w]) => w.again !== undefined);
function small() {
  if (worker) return worker;
  const w = hire((r) => {
    if (w !== worker) return;
    tell(r);
    if (r.heap !== undefined) pulse.heap = r.heap;
    // ตัววาดล้มแล้วไม่คืนแรมที่จองไว้ ใช้ต่องานเล็กก็ล้มตาม
    if (r.dead || (pulse.heap > HEAVY && mine().length === 0)) renew();
  });
  w.addEventListener("error", () => {
    if (w !== worker) return;
    worker = null; // เปิดใหม่ตอนมีงานถัดไป ไม่เปิดทันที ไฟล์ของเธรดเสียจะได้ไม่วนไม่จบ
    for (const [id, x] of mine()) {
      waits.delete(id);
      x.fail(broken());
    }
  });
  pulse.hired++;
  pulse.heap = 0;
  return (worker = w);
}
/** ทิ้งเธรดเล็กแล้วเปิดใหม่ งานที่ค้างอยู่ส่งให้เธรดใหม่ทำต่อ */
function renew() {
  worker?.terminate();
  worker = null;
  const w = small();
  for (const [id, x] of mine()) {
    if (x.again) w.postMessage(x.again);
    else {
      waits.delete(id);
      x.fail(new Error("ตัววาดหยุดกลางทาง กดวาดอีกครั้ง"));
    }
  }
}
small();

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
  small().postMessage({ do: "halt", id: next++ } satisfies Ask);
}
function drawHuge(job: DrawJob, step: Step): Promise<Drawn | null> {
  halt();
  const id = next++;
  huge = { worker: hire(tell), id };
  const own = huge.worker;
  return new Promise<Drawn | null>((ok, fail) => {
    waits.set(id, { ok: ok as (v: unknown) => void, fail, step });
    own.addEventListener("error", () => {
      waits.delete(id);
      fail(broken());
    });
    // ยกรูปให้เธรดไปเลย ไม่ลอกอีกแผ่น
    own.postMessage({ do: "draw", job, id } satisfies Ask, [job.rgba.buffer, job.paint.buffer]);
  }).finally(() => drop(id));
}

function ask<T>(a: Open, step?: Step): Promise<T> {
  const id = next++;
  return new Promise<T>((ok, fail) => {
    const all = { ...a, id } as Ask;
    waits.set(id, { ok: ok as (v: unknown) => void, fail, step, again: a.do === "draw" ? null : all });
    small().postMessage(all);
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
  /** ได้ null เมื่อสั่งหยุดผ่าน `stop` */
  file: (job: FileJob, step: (n: number) => void, stop?: AbortSignal) => {
    const of = next;
    const done = ask<Blob | null>({ do: "file", job }, step);
    stop?.addEventListener("abort", () => {
      if (waits.has(of)) small().postMessage({ do: "drop", id: next++, of } satisfies Ask);
    });
    return done;
  },
};
