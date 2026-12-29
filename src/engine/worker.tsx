// เธรดคำนวณ เรียกตัววาดที่เขียนด้วย Rust และสร้างไฟล์ส่งออก หน้าจอจึงไม่ค้าง
import init, {
  Studio,
  document as makeDocument,
  glyphs,
  grey_photo,
  reserve,
  real_sequence,
  sequence,
  want_photo,
} from "../../engine/target/pkg/typist.js";
import { type Face, faceUrl, type Thai } from "../lib/faces";
import { FINE, type Glyphs, makeStamps, parseGlyphs, SHARP, stamp } from "../lib/ink";
import { castMoulds, type InkKind, type Moulds } from "../lib/inkmaker";
import { type Curve, marksOf } from "../lib/level";
import { BYTES, isHuge } from "../lib/room";

export type DrawJob = {
  rgba: Uint8ClampedArray;
  /** กระดาษกว้าง สูง แล้ว x y กว้าง สูง ของรูป */
  sheet: number[];
  knobs: number[];
  /** รอยแปรงที่ระบายเอง หนึ่งไบต์ต่อหนึ่งพิกเซลของกระดาษ ว่างคือไม่ได้ระบาย */
  paint: Uint8Array;
  /** เลขตัวอักษรที่เปิดไว้ */
  keys: number[];
  seed: number;
  /** ฟอนต์ไทยที่ใช้ null คืออังกฤษล้วน */
  thai: Thai;
};
export type Drawn = { raw: Uint16Array; curve: Curve };
export type FileJob = {
  kind: "svg" | "html" | "png" | "jpeg" | "webp";
  raw: Uint16Array;
  cell: number;
  line: number;
  w: number;
  h: number;
  mm: [number, number];
  ink: string;
  inkKind: InkKind;
  paper: string | null;
  /** ฟอนต์ที่ฝังในไฟล์ HTML อังกฤษ แล้วตามด้วยไทยถ้าใช้ */
  fonts: string[];
  thai: Thai;
  /** บรรทัดข้อมูลใต้ภาพ ว่างคือไม่พิมพ์ */
  caption: string;
  scale: number;
  /** ตราหมึกที่ปั้นไว้แล้ว ไม่มีก็ปั้นเอง */
  moulds?: Moulds | null;
};
export type Ask =
  | { id: number; do: "glyphs"; cell: number; thai: Thai }
  | { id: number; do: "draw"; job: DrawJob }
  | { id: number; do: "order"; raw: Uint16Array; cell: number; line: number; way: Way }
  | { id: number; do: "want"; rgba: Uint8ClampedArray; sheet: number[]; knobs: number[]; paint: Uint8Array }
  | { id: number; do: "grey"; rgba: Uint8ClampedArray; w: number; tint: number[] }
  | { id: number; do: "file"; job: FileJob }
  /** เลิกทำไฟล์ของคำสั่ง `of` ไฟล์นั้นได้ null */
  | { id: number; do: "drop"; of: number }
  /** เลิกวาดภาพที่ค้างอยู่ ไม่มีคำตอบกลับ */
  | { id: number; do: "halt" };
/** real คือลำดับของแบบพิมพ์ตามได้จริง line ต้องเป็นค่าที่ยังไม่ปัด */
export type Way = "main" | "down" | "real";
/** looked คือดูแสงเงาของรูปไปแล้วกี่ส่วน 1 คือเริ่มเลือกตัวอักษรแล้ว */
/** heap คือแรมที่ตัววาดขอไปแล้วกี่ไบต์ · dead คือตัววาดล้ม เธรดนี้ใช้ต่อไม่ได้ */
export type Reply = {
  id: number;
  ok?: unknown;
  error?: string;
  progress?: number;
  looked?: number;
  heap?: number;
  dead?: boolean;
};

const ready = init();
const thaiFonts = new Map<Face, Promise<Uint8Array>>();
/** ไฟล์ฟอนต์ไทย โหลดครั้งแรกที่ใช้ */
const thaiOf = (face: Thai) => {
  if (!face) return undefined;
  let font = thaiFonts.get(face);
  if (!font) {
    font = fetch(faceUrl(face)).then(async (r) => {
      if (!r.ok) throw new Error("โหลดฟอนต์ไทยไม่ได้ ลองอีกครั้ง");
      return new Uint8Array(await r.arrayBuffer());
    });
    font.catch(() => thaiFonts.delete(face));
    thaiFonts.set(face, font);
  }
  return font;
};
let latestDraw = 0;
const SHORT = "แรมไม่พอวาดภาพขนาดนี้ ปิดโปรแกรมหรือแท็บอื่นก่อน หรือเลือกตัวอักษรใหญ่ขึ้น ภาพเดิมยังอยู่";
const CUT = "ตัวคำนวณหยุดกลางทาง แรมอาจไม่พอ ลองอีกครั้ง";
const say = (r: Reply, move: Transferable[] = []) => postMessage(r, { transfer: move });
/** พักให้รับคำสั่งใหม่ ไม่ใช้ setTimeout เพราะแท็บที่อยู่ข้างหลังถูกหน่วงเหลือวินาทีละครั้ง วาดนานเป็นสิบเท่า */
const pause = new MessageChannel();
const rested: (() => void)[] = [];
pause.port1.onmessage = () => rested.shift()?.();
const rest = () =>
  new Promise<void>((r) => {
    rested.push(r);
    pause.port2.postMessage(0);
  });

async function draw(id: number, job: DrawJob): Promise<Drawn | null> {
  latestDraw = id;
  const thai = await thaiOf(job.thai);
  await rest(); // สั่งวาดติดกันหลายครั้ง เตรียมรูปแค่ครั้งสุดท้าย
  if (latestDraw !== id) return null;
  const [w = 0, h = 0] = job.sheet;
  if (isHuge(w, h) && !reserve(w * h * BYTES)) throw new Error(SHORT);
  const s = new Studio(
    new Uint8Array(job.rgba.buffer),
    new Uint32Array(job.sheet),
    new Float32Array(job.knobs),
    job.paint,
    new Uint8Array(job.keys),
    job.seed,
    thai,
  );
  job.rgba = new Uint8ClampedArray(); // ตัววาดอ่านเสร็จแล้ว ไม่ต้องถือรูปทั้งแผ่นไว้ตลอดการวาด
  try {
    let more = true;
    while (more) {
      more = s.work(1500);
      say({ id, progress: s.count(), looked: s.looked() });
      await rest(); // ให้รับคำสั่งใหม่ได้ระหว่างวาด
      if (latestDraw !== id) return null;
    }
    const at = marksOf(s.count());
    return { raw: s.strikes(), curve: { at, like: [...s.like(new Uint32Array(at))] } };
  } finally {
    try {
      s.free();
    } catch {
      // ตัววาดล้มไปแล้วคืนแรมไม่ได้ ข้อผิดพลาดตัวจริงต้องไปถึงหน้าจอ เธรดนี้ถูกทิ้งอยู่แล้ว
    }
  }
}

/** แถบข้อมูลใต้ภาพสูงกี่ส่วนของความกว้าง */
const STRIP = 0.04;
const safe = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
/** ขนาดตัวของบรรทัดข้อมูล ข้อความยาวย่อลงให้อยู่บรรทัดเดียว สระบนล่างไม่กินที่ */
const small = (say: string, w: number) =>
  Math.min(w * STRIP * 0.42, (w * 0.96) / (say.replace(/[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/g, "").length * 0.56));
/** หน้าเว็บวัดเป็นพิกเซล ขยายให้กระดาษกว้างเท่าของจริงทุกขนาดตัวอักษร */
const lifeSize = (text: string, { w, mm }: FileJob) =>
  text.replace("<style>", `<style>body{zoom:${(((mm[0] / 25.4) * 96) / w).toFixed(4)}}`);
/** เติมบรรทัดข้อมูลใต้ภาพของไฟล์ที่เป็นเส้นหรือข้อความ */
function signed(text: string, job: FileJob) {
  if (!job.caption) return text;
  const { w, h, ink, mm } = job;
  const strip = w * STRIP;
  const say = safe(job.caption);
  if (job.kind === "html")
    return text.replace(
      /<\/div><\/body>/,
      () =>
        `</div><p style="margin:0;width:${w}px;font:${small(job.caption, w)}px/${strip}px sans-serif;white-space:nowrap;text-align:center;color:${ink}">${say}</p></body>`,
    );
  const tall = h + strip;
  return text
    .replace(/height="[^"]*mm"/, `height="${(mm[1] * tall) / h}mm"`)
    .replace(/viewBox="[^"]*"/, `viewBox="0 0 ${w} ${tall}"`)
    .replace(/(<rect width="\d+" height=")\d+/, `$1${tall}`)
    .replace(
      /<\/svg>$/,
      () =>
        `<text x="${w / 2}" y="${h + strip * 0.6}" font-family="sans-serif" font-size="${small(job.caption, w)}" text-anchor="middle" fill="${ink}">${say}</text></svg>`,
    );
}

/** งานทำไฟล์ที่สั่งหยุด */
const dropped = new Set<number>();
async function picture(id: number, job: FileJob, g: Glyphs) {
  const [w, h] = [Math.round(job.w * job.scale), Math.round(job.h * job.scale)];
  const strip = job.caption ? Math.round(w * STRIP) : 0;
  const canvas = new OffscreenCanvas(w, h + strip);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("เบราว์เซอร์สร้างภาพขนาดนี้ไม่ได้ ลองลดความละเอียด");
  if (job.paper) {
    ctx.fillStyle = job.paper;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  if (strip) {
    ctx.fillStyle = job.ink;
    ctx.font = `${small(job.caption, w)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(job.caption, w / 2, h + strip * 0.6, w * 0.96);
  }
  const moulds =
    job.inkKind === "digital" ? null : (job.moulds ?? castMoulds(g, job.inkKind, job.scale > 4 ? SHARP : FINE));
  const stamps = makeStamps(g, job.scale, job.ink, moulds);
  const n = job.raw.length / 4;
  for (let i = 0; i < n; i++) {
    stamp(ctx, stamps, job.raw, i);
    if (i % 4000 === 0) {
      say({ id, progress: i / n });
      await rest();
      if (dropped.delete(id)) return null;
    }
  }
  const blob = await canvas.convertToBlob({ type: `image/${job.kind}`, quality: 0.95 });
  if (blob.type !== `image/${job.kind}`) throw new Error("เบราว์เซอร์สร้างไฟล์ชนิดนี้ไม่ได้");
  return blob;
}

async function file(id: number, job: FileJob) {
  if (job.kind === "svg" || job.kind === "html") {
    const html = job.kind === "html";
    const size = new Float32Array([job.cell, job.line, job.w, job.h, ...job.mm]);
    const thai = await thaiOf(job.thai);
    const text = makeDocument(job.raw, size, job.ink, job.paper ?? undefined, html ? job.fonts : undefined, thai);
    return new Blob([signed(html ? lifeSize(text, job) : text, job)], { type: html ? "text/html" : "image/svg+xml" });
  }
  return picture(id, job, parseGlyphs(glyphs(job.cell, await thaiOf(job.thai))));
}

addEventListener("message", async (e: MessageEvent<Ask>) => {
  const a = e.data;
  let memory: WebAssembly.Memory | undefined;
  const done = (ok: unknown) => say({ id: a.id, ok, heap: memory?.buffer.byteLength });
  try {
    memory = (await ready).memory;
    if (a.do === "glyphs") done(glyphs(a.cell, await thaiOf(a.thai)));
    else if (a.do === "order")
      done(a.way === "real" ? real_sequence(a.raw, a.cell, a.line) : sequence(a.raw, a.cell, a.line, a.way === "down"));
    else if (a.do === "want")
      done(want_photo(new Uint8Array(a.rgba.buffer), new Uint32Array(a.sheet), new Float32Array(a.knobs), a.paint));
    else if (a.do === "grey") done(grey_photo(new Uint8Array(a.rgba.buffer), a.w, new Float32Array(a.tint)));
    else if (a.do === "draw") done(await draw(a.id, a.job));
    else if (a.do === "halt") latestDraw = a.id;
    else if (a.do === "drop") dropped.add(a.of);
    else {
      const blob = await file(a.id, a.job);
      done(dropped.delete(a.id) ? null : blob);
    }
  } catch (err) {
    // ตัววาดหยุดกลางทางเพราะขอแรมเพิ่มไม่ได้ ข้อความของเบราว์เซอร์อ่านไม่รู้เรื่อง
    if (err instanceof WebAssembly.RuntimeError)
      return say({ id: a.id, error: a.do === "draw" ? SHORT : CUT, dead: true });
    say({ id: a.id, error: err instanceof Error ? err.message : String(err) });
  }
});
