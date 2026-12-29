// ขอตราต้นแบบของหมึก ปั้นครั้งเดียวต่อแบบต่อความละเอียด แล้วใช้ร่วมกันทั้งหน้า
import { useEffect, useState } from "react";
import { FINE, type Glyphs } from "../lib/ink";
import type { InkKind, Moulds } from "../lib/inkmaker";

/** แยกตามชุดเส้นตัวอักษร ฟอนต์ไทยทุกแบบมีจำนวนตัวเท่ากัน จึงดูจากจำนวนไม่ได้ */
const jobs = new WeakMap<Glyphs, Map<string, Promise<Moulds>>>();
let asked = 0;
const waits = new Map<number, { ok: (m: Moulds) => void; fail: (e: Error) => void }>();
let worker: Worker | undefined;

function open() {
  const w = new Worker(new URL("../engine/inkworker.tsx", import.meta.url), { type: "module" });
  w.addEventListener("message", ({ data }: MessageEvent<{ id: number; ok?: Moulds; error?: string }>) => {
    const wait = waits.get(data.id);
    waits.delete(data.id);
    if (data.ok) wait?.ok(data.ok);
    else wait?.fail(new Error(data.error));
  });
  // โหลดไฟล์ของเธรดไม่ได้ บอกทุกงานที่รออยู่ แล้วเปิดใหม่ตอนมีงานถัดไป
  w.addEventListener("error", () => {
    if (worker !== w) return;
    worker = undefined;
    const all = [...waits.values()];
    waits.clear();
    for (const wait of all) wait.fail(new Error("เบราว์เซอร์สร้างหมึกไม่ได้"));
  });
  return w;
}

/** ใครอยากรู้ว่าปั้นหมึกที่ใช้ดูบนจอไม่สำเร็จ */
const heard = new Set<() => void>();
export function onNoInk(f: () => void) {
  heard.add(f);
  return () => void heard.delete(f);
}

export function cast(glyphs: Glyphs, kind: InkKind, m: number) {
  const key = `${kind}|${m}`;
  let mine = jobs.get(glyphs);
  if (!mine) jobs.set(glyphs, (mine = new Map()));
  let job = mine.get(key);
  if (!job) {
    worker ??= open();
    const id = ++asked;
    job = new Promise<Moulds>((ok, fail) => waits.set(id, { ok, fail }));
    mine.set(key, job);
    const box = mine;
    job.catch(() => box.delete(key)); // พลาดครั้งเดียวต้องไม่จำไว้ตลอด
    worker.postMessage({ id, glyphs, kind, m });
  }
  return job;
}

/** ได้ null ระหว่างรอ และเมื่อเป็นหมึกดิจิทัลซึ่งไม่ต้องปั้น */
export function useMoulds(glyphs: Glyphs | null, kind: InkKind, m: number): Moulds | null {
  const [got, setGot] = useState<{ of: Glyphs; moulds: Moulds } | null>(null);
  useEffect(() => {
    if (!glyphs || kind === "digital") return;
    let live = true;
    // ปั้นไม่สำเร็จก็ยังใช้หมึกดิจิทัลดูภาพได้ แต่ต้องบอก
    cast(glyphs, kind, m).then(
      (moulds) => live && setGot({ of: glyphs, moulds }),
      () => live && m === FINE && heard.forEach((f) => f()), // แบบละเอียดพลาดยังมีแบบนี้ใช้แทน
    );
    return () => {
      live = false;
    };
  }, [glyphs, kind, m]);
  return got?.moulds.kind === kind && got.of === glyphs ? got.moulds : null;
}
