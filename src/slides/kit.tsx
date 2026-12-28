// ห้องทดลองของสไลด์ เรียกตัววาดตัวจริงกับรูปประภาคาร ทุกภาพในสไลด์จึงเป็นผลจริง ไม่ใช่ภาพประกอบ
import { t as tr } from "../lib/lang";
import { engine } from "../engine/client";
import { type Draw, ease, part, say } from "../explain/anim";
import { INK, RED, sheet } from "../explain/data";
import { H, lighthouse, W } from "../explain/lighthouse";
import { type Glyphs, makeStamps, parseGlyphs, type Stamps, stamp } from "../lib/ink";
import type { Curve } from "../lib/level";
import { CELL, type Sheet } from "../lib/paper";
import { faceOf, type Thai } from "../lib/faces";
import { knobsOf, openKeys, type Recipe, START, CRISP } from "../lib/recipe";

export { ease, H, INK, part, RED, say, sheet, W };
export const PALE = "#e6e6ea";
export const SOFT = "#5c5c64";
/** more คือหนังฉบับเต็มที่ตามมาทีหลัง ใช้เมื่อบางภาพวาดนาน */
export type Made = { draw: Draw; long: number; more?: Promise<Made> };
export type Drawn = { raw: Uint16Array; curve: Curve; picture: HTMLCanvasElement };

const ZOOM = 2;
export const SHEET: Sheet = {
  mm: [(W / 100) * 25.4, (H / 100) * 25.4],
  w: W,
  h: H,
  line: 17,
  lineExact: 100 / 6,
  perMm: 100 / 25.4,
};
export const photo = (() => {
  const x = sheet(W, H);
  lighthouse(x);
  return x.canvas;
})();
const rgba = () => sheetData(photo);
export const sheetData = (c: HTMLCanvasElement) => c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;

const sets = new Map<Thai, Promise<{ glyphs: Glyphs; stamps: Stamps }>>();
/** ตราปั๊มพร้อมใช้ `thai` คือชุดที่มีตัวไทยด้วย */
export function tools(thai: Thai = null) {
  let set = sets.get(thai);
  if (!set) {
    set = engine.glyphs(CELL, thai).then((text) => {
      const glyphs = parseGlyphs(text);
      return { glyphs, stamps: makeStamps(glyphs, ZOOM, INK) };
    });
    sets.set(thai, set);
  }
  return set;
}

export type Change = Partial<Omit<Recipe, "knobs">> & { knobs?: Partial<Recipe["knobs"]> };
const recipe = (c: Change): Recipe => ({
  ...START,
  ...CRISP,
  seed: 7,
  letters: { off: "", cap: 100, script: "en" },
  ...c,
  knobs: { ...CRISP.knobs, ...c.knobs },
});

/** วาดรายการเคาะแป้นลงกระดาษ */
export function print(raw: Uint16Array, s: Stamps, count = raw.length / 4, k = ZOOM) {
  const x = sheet(W * k, H * k);
  for (let i = 0; i < count; i++) stamp(x, s, raw, i);
  return x.canvas;
}

const cache = new Map<string, Promise<Drawn>>();
/** วาดประภาคารจริงด้วยค่าที่เปลี่ยน */
export function draw(c: Change = {}): Promise<Drawn> {
  const r = recipe(c);
  const key = JSON.stringify(r);
  const run = async () => {
    const thai = faceOf(r.letters);
    const { stamps } = await tools(thai);
    const job = {
      rgba: rgba(),
      sheet: [W, H, 0, 0, W, H],
      knobs: knobsOf(r, SHEET),
      paint: new Uint8Array(),
      thai,
      keys: openKeys(r.letters),
      seed: r.seed,
    };
    const got = await engine.draw(job, () => undefined);
    // มีสไลด์อื่นสั่งวาดแทรก ต่อคิวใหม่
    if (!got) return new Promise<Drawn>((ok, fail) => setTimeout(() => run().then(ok, fail), 60));
    return { ...got, picture: print(got.raw, stamps) };
  };
  let job = cache.get(key);
  if (!job) {
    job = line.then(run);
    line = job.catch(() => undefined);
    cache.set(key, job);
  }
  return job;
}
let line: Promise<unknown> = Promise.resolve();

/** แผนที่ความเข้มของค่าที่เปลี่ยน */
export async function want(c: Change = {}) {
  const out = await engine.want(rgba(), [W, H, 0, 0, W, H], knobsOf(recipe(c), SHEET));
  const x = sheet(W, H);
  x.putImageData(new ImageData(new Uint8ClampedArray(out), W), 0, 0);
  return x.canvas;
}

/** จัดภาพให้พอดีกรอบ เหลือที่ข้างล่างไว้ `foot` */
export const fit = (w: number, h: number, foot = 0, iw = W, ih = H) => {
  const k = Math.min(w / iw, (h - foot) / ih);
  return { k, x: (w - iw * k) / 2, y: (h - foot - ih * k) / 2, w: iw * k, h: ih * k };
};

export type Frame = { pic: HTMLCanvasElement; label: string };
/** แถบปรับที่เลื่อนไปเรื่อย ๆ ภาพเปลี่ยนตาม */
export function dial(name: string, frames: Frame[], hold = 1.5): Made {
  return {
    long: frames.length * hold,
    draw: (x, w, h, t) => {
      const f = fit(w, h, 74);
      const i = Math.min(frames.length - 1, Math.floor(t / hold));
      const u = part(t - i * hold, hold - 0.45, hold);
      const next = frames[(i + 1) % frames.length]!;
      x.imageSmoothingQuality = "high";
      x.drawImage(frames[i]!.pic, f.x, f.y, f.w, f.h);
      if (i < frames.length - 1) {
        x.globalAlpha = u;
        x.drawImage(next.pic, f.x, f.y, f.w, f.h);
        x.globalAlpha = 1;
      }
      const [x0, x1, y] = [w * 0.16, w * 0.84, h - 44];
      const at =
        x0 + ((x1 - x0) * Math.min(frames.length - 1, i + (i < frames.length - 1 ? u : 0))) / (frames.length - 1);
      x.fillStyle = PALE;
      x.fillRect(x0, y - 3, x1 - x0, 6);
      x.fillStyle = RED;
      x.fillRect(x0, y - 3, at - x0, 6);
      x.beginPath();
      x.arc(at, y, 10, 0, 7);
      x.fill();
      say(x, `${tr(name)} ${tr(frames[u > 0.5 && i < frames.length - 1 ? i + 1 : i]!.label)}`, w / 2, h - 14, 16, INK);
    },
  };
}

/** สองภาพ เส้นแบ่งกวาดไปมา */
export function wipe(a: Frame, b: Frame): Made {
  return {
    long: 8,
    draw: (x, w, h, t) => {
      const f = fit(w, h, 40);
      const p = t < 4 ? part(t, 0.8, 3) : 1 - part(t, 5, 7.2);
      const cut = f.w * p;
      x.imageSmoothingQuality = "high";
      x.drawImage(a.pic, f.x, f.y, f.w, f.h);
      if (cut > 1) x.drawImage(b.pic, 0, 0, b.pic.width * p, b.pic.height, f.x, f.y, cut, f.h);
      x.fillStyle = RED;
      if (p > 0 && p < 1) x.fillRect(f.x + cut - 1.5, f.y, 3, f.h);
      say(x, p > 0.5 ? b.label : a.label, w / 2, h - 16, 17, INK);
    },
  };
}

/** กราฟแท่งแนวนอน ค่าโตขึ้นทีละแท่ง */
export function bars(
  x: CanvasRenderingContext2D,
  box: [number, number, number, number],
  list: { name: string; v: number; show: string; hot?: boolean }[],
  grow: number,
) {
  const [bx, by, bw, bh] = box;
  const row = bh / list.length;
  const most = Math.max(...list.map((l) => l.v), 1e-6);
  list.forEach((l, i) => {
    const y = by + i * row + row / 2;
    x.font = "600 15px Sarabun, sans-serif";
    x.fillStyle = INK;
    x.textAlign = "right";
    x.textBaseline = "middle";
    x.fillText(l.name, bx + 74, y);
    x.fillStyle = PALE;
    x.fillRect(bx + 84, y - row * 0.28, bw - 150, row * 0.56);
    x.fillStyle = l.hot ? RED : INK;
    const long = ((bw - 150) * l.v * part(grow, i * 0.06, 0.5 + i * 0.06)) / most;
    x.fillRect(bx + 84, y - row * 0.28, long, row * 0.56);
    x.textAlign = "left";
    x.fillText(l.show, bx + bw - 58, y);
  });
}

/** วาดทั้งภาพด้วยตัวที่ใหญ่หรือเล็กลง `fine` 2 คือตัวเล็กลงครึ่งหนึ่ง */
export async function sized(fine: number): Promise<HTMLCanvasElement> {
  const { glyphs } = await tools();
  const small = sheet(Math.round(W * fine), Math.round(H * fine));
  small.imageSmoothingQuality = "high";
  small.drawImage(photo, 0, 0, small.canvas.width, small.canvas.height);
  const [w, h] = [small.canvas.width, small.canvas.height];
  const r = recipe({});
  const job = {
    rgba: sheetData(small.canvas),
    sheet: [w, h, 0, 0, w, h],
    knobs: knobsOf(r, SHEET),
    paint: new Uint8Array(),
    thai: null,
    keys: openKeys(r.letters),
    seed: r.seed,
  };
  const run = async (): Promise<HTMLCanvasElement> => {
    const got = await engine.draw(job, () => undefined);
    if (!got) return new Promise((ok, fail) => setTimeout(() => run().then(ok, fail), 60));
    const page = sheet(W * ZOOM, H * ZOOM);
    const stamps = makeStamps(glyphs, ZOOM / fine, INK);
    for (let i = 0; i < got.raw.length / 4; i++) stamp(page, stamps, got.raw, i);
    return page.canvas;
  };
  const done = line.then(run);
  line = done.catch(() => undefined);
  return done;
}

/** แผนที่ความเข้มหลังระบายรอยแปรง */
export async function painted(paint: Uint8Array<ArrayBuffer>) {
  const out = await engine.want(rgba(), [W, H, 0, 0, W, H], knobsOf(recipe({}), SHEET), paint);
  const x = sheet(W, H);
  x.putImageData(new ImageData(new Uint8ClampedArray(out), W), 0, 0);
  return x.canvas;
}
