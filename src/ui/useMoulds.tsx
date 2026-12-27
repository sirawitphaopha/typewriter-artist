// ขอตราต้นแบบของหมึก ปั้นครั้งเดียวต่อแบบต่อความละเอียด แล้วใช้ร่วมกันทั้งหน้า
import { useEffect, useState } from "react";
import type { Glyphs } from "../lib/ink";
import type { InkKind, Moulds } from "../lib/inkmaker";

const jobs = new Map<string, Promise<Moulds>>();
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
  return w;
}

export function cast(glyphs: Glyphs, kind: InkKind, m: number) {
  const key = `${kind}|${m}|${glyphs.paths.length}`;
  let job = jobs.get(key);
  if (!job) {
    worker ??= open();
    const id = jobs.size + 1;
    job = new Promise<Moulds>((ok, fail) => waits.set(id, { ok, fail }));
    jobs.set(key, job);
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
    // ปั้นไม่สำเร็จก็ยังใช้หมึกดิจิทัลดูภาพได้
    cast(glyphs, kind, m).then(
      (moulds) => live && setGot({ of: glyphs, moulds }),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [glyphs, kind, m]);
  return got?.moulds.kind === kind && got.of === glyphs ? got.moulds : null;
}
