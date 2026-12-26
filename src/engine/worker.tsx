// เธรดคำนวณ เรียกตัววาดที่เขียนด้วย Rust และสร้างไฟล์ส่งออก หน้าจอจึงไม่ค้าง
import init, { Studio, document as makeDocument, glyphs, sequence } from "../../engine/target/pkg/typist.js";
import { type Glyphs, makeStamps, parseGlyphs, stamp } from "../lib/ink";

export type DrawJob = {
  rgba: Uint8ClampedArray;
  w: number;
  h: number;
  area: number[];
  cell: number;
  knobs: number[];
  seed: number;
};
export type FileJob = {
  kind: "svg" | "html" | "png" | "jpeg" | "webp";
  raw: Uint16Array;
  cell: number;
  line: number;
  w: number;
  h: number;
  mm: [number, number];
  ink: string;
  paper: string | null;
  fontUrl: string;
  scale: number;
};
export type Ask =
  | { id: number; do: "glyphs"; cell: number }
  | { id: number; do: "draw"; job: DrawJob }
  | { id: number; do: "order"; raw: Uint16Array; cell: number; line: number; topDown: boolean }
  | { id: number; do: "file"; job: FileJob };
export type Reply = { id: number; ok?: unknown; error?: string; progress?: number };

const ready = init();
let latestDraw = 0;
const say = (r: Reply, move: Transferable[] = []) => postMessage(r, { transfer: move });
const rest = () => new Promise((r) => setTimeout(r));

async function draw(id: number, job: DrawJob) {
  latestDraw = id;
  const s = new Studio(
    new Uint8Array(job.rgba.buffer),
    job.w,
    job.h,
    new Uint32Array(job.area),
    job.cell,
    new Float32Array(job.knobs),
    job.seed,
  );
  try {
    let more = true;
    while (more) {
      more = s.work(1500);
      say({ id, progress: s.count() });
      await rest(); // ให้รับคำสั่งใหม่ได้ระหว่างวาด
      if (latestDraw !== id) return null;
    }
    return s.strikes();
  } finally {
    s.free();
  }
}

async function picture(id: number, job: FileJob, g: Glyphs) {
  const canvas = new OffscreenCanvas(Math.round(job.w * job.scale), Math.round(job.h * job.scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("เบราว์เซอร์สร้างภาพขนาดนี้ไม่ได้ ลองลดความละเอียด");
  if (job.paper) {
    ctx.fillStyle = job.paper;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  const stamps = makeStamps(g, job.scale, job.ink);
  const n = job.raw.length / 4;
  for (let i = 0; i < n; i++) {
    stamp(ctx, stamps, job.raw, i);
    if (i % 4000 === 0) {
      say({ id, progress: i / n });
      await rest();
    }
  }
  const blob = await canvas.convertToBlob({ type: `image/${job.kind}`, quality: 0.95 });
  if (blob.type !== `image/${job.kind}`) throw new Error("เบราว์เซอร์สร้างไฟล์ชนิดนี้ไม่ได้");
  return blob;
}

async function file(id: number, job: FileJob) {
  if (job.kind === "svg" || job.kind === "html") {
    const html = job.kind === "html";
    const size = new Float32Array([job.w, job.h, ...job.mm]);
    const url = html ? job.fontUrl : undefined;
    const text = makeDocument(job.raw, job.cell, job.line, size, job.ink, job.paper ?? undefined, url);
    return new Blob([text], { type: html ? "text/html" : "image/svg+xml" });
  }
  return picture(id, job, parseGlyphs(glyphs(job.cell)));
}

addEventListener("message", async (e: MessageEvent<Ask>) => {
  const a = e.data;
  try {
    await ready;
    if (a.do === "glyphs") say({ id: a.id, ok: glyphs(a.cell) });
    else if (a.do === "order") say({ id: a.id, ok: sequence(a.raw, a.cell, a.line, a.topDown) });
    else if (a.do === "draw") say({ id: a.id, ok: await draw(a.id, a.job) });
    else say({ id: a.id, ok: await file(a.id, a.job) });
  } catch (err) {
    say({ id: a.id, error: err instanceof Error ? err.message : String(err) });
  }
});
