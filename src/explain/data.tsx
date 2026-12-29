// ข้อมูลจริงจากตัววาด (engine/examples/trace.rs) กับภาพที่เตรียมไว้ให้ทุกฉากใช้ร่วมกัน
import { type Glyphs, makeStamps, type Stamps, stamp } from "../lib/ink";
import { H, lighthouse, W } from "./lighthouse";
import traceUrl from "./data/trace.json?url";
import wantUrl from "./data/want.png";

export type World = {
  glyphs: Glyphs;
  raw: Uint16Array;
  count: number;
  photo: HTMLCanvasElement;
  /** รูปความเข้มที่อยากได้ */
  want: HTMLCanvasElement;
  /** ภาพที่พิมพ์เสร็จ */
  done: HTMLCanvasElement;
  stamps: Stamps;
  /** หมึกของแต่ละตัว ขนาดหนึ่งช่องพิมพ์ */
  tiles: Float32Array[];
  mass: number[];
};
export const INK = "#17171a";
export const RED = "#c3222b";
export const ZOOM = 2.5; // ภาพที่เก็บไว้ละเอียดกี่เท่าของตอนคำนวณ
export { H, W };

/** จัดภาพให้พอดีกรอบ เหลือที่ข้างล่างไว้ `foot` */
export const fit = (w: number, h: number, foot = 0, iw = W, ih = H) => {
  const k = Math.min(w / iw, (h - foot) / ih);
  return { k, x: (w - iw * k) / 2, y: (h - foot - ih * k) / 2, w: iw * k, h: ih * k };
};

export function sheet(w: number, h: number) {
  const c = document.createElement("canvas");
  [c.width, c.height] = [Math.round(w), Math.round(h)];
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.fillStyle = "#fff";
  x.fillRect(0, 0, c.width, c.height);
  return x;
}

export async function load(): Promise<World> {
  const t = (await (await fetch(traceUrl)).json()) as {
    tileW: number;
    tileH: number;
    glyphs: string[];
    strikes: number[];
  };
  const img = new Image();
  img.src = wantUrl;
  await img.decode();
  const glyphs: Glyphs = { tileW: t.tileW, tileH: t.tileH, paths: t.glyphs };
  const raw = new Uint16Array(t.strikes);
  const count = raw.length / 4;
  const photo = sheet(W * 2, H * 2);
  photo.scale(2, 2);
  lighthouse(photo);
  const want = sheet(W, H);
  want.drawImage(img, 0, 0);
  const stamps = makeStamps(glyphs, ZOOM, INK);
  const done = sheet(W * ZOOM, H * ZOOM);
  for (let i = 0; i < count; i++) stamp(done, stamps, raw, i);
  done.globalAlpha = 1;
  const tiles = t.glyphs.map((d) => {
    const x = new OffscreenCanvas(t.tileW, t.tileH).getContext("2d")!;
    x.fill(new Path2D(d));
    const px = x.getImageData(0, 0, t.tileW, t.tileH).data;
    return Float32Array.from({ length: t.tileW * t.tileH }, (_, i) => px[i * 4 + 3]! / 255);
  });
  const mass = tiles.map((a) => a.reduce((s, v) => s + v, 0));
  return { glyphs, raw, count, photo: photo.canvas, want: want.canvas, done: done.canvas, stamps, tiles, mass };
}

export const char = (g: number) => String.fromCharCode(33 + g);

function blur(src: Float32Array, w: number, h: number, sigma: number) {
  const r = Math.ceil(sigma * 2.5);
  const k = Float32Array.from({ length: r * 2 + 1 }, (_, i) => Math.exp(-0.5 * ((i - r) / sigma) ** 2));
  const sum = k.reduce((a, b) => a + b);
  const pass = (from: Float32Array, step: number, along: (i: number) => number, size: number) =>
    from.map((_, i) => {
      let s = 0;
      for (let j = -r; j <= r; j++)
        s += k[j + r]! * from[i + (Math.min(size - 1, Math.max(0, along(i) + j)) - along(i)) * step]!;
      return s / sum;
    });
  return pass(
    pass(src, 1, (i) => i % w, w),
    w,
    (i) => Math.floor(i / w),
    h,
  );
}

export type Try = { g: number; x: number; y: number; score: number };
export type Search = { box: [number, number, number, number]; before: number; probes: Try[]; climb: Try[] };

/** ลองหาตัวถัดไปในบริเวณเล็ก ๆ ด้วยสูตรคะแนนเดียวกับตัววาดจริง หลังจากพิมพ์ไปแล้ว `before` ครั้ง */
export function search(world: World, before: number, box: Search["box"]): Search {
  const [bx, by, bw, bh] = box;
  const { tileW: tw, tileH: th } = world.glyphs;
  const m = 14;
  const [w, h] = [bw + m * 2, bh + m * 2];
  const part = sheet(w, h);
  part.drawImage(world.want, bx - m, by - m, w, h, 0, 0, w, h);
  const px = part.getImageData(0, 0, w, h).data;
  const want = Float32Array.from({ length: w * h }, (_, i) => 1 - px[i * 4]! / 255);
  const ink = new Float32Array(w * h);
  for (let i = 0; i < before; i++) {
    const [sx, sy] = [world.raw[i * 4]! - bx + m, world.raw[i * 4 + 1]! - by + m];
    if (sx < 0 || sy < 0 || sx + tw > w || sy + th > h) continue;
    const force = world.raw[i * 4 + 3]! / 255;
    world.tiles[world.raw[i * 4 + 2]!]!.forEach((v, k) => {
      const at = (sy + Math.floor(k / tw)) * w + sx + (k % tw);
      ink[at] = ink[at]! + v * force * (1 - ink[at]!);
    });
  }
  const rest = want.map((v, i) => v - ink[i]!);
  const haze = blur(rest, w, h, 2.4 * Math.SQRT2);
  const soft = blur(want, w, h, 1.6);
  const focus = blur(
    want.map((v, i) => Math.abs(v - soft[i]!)),
    w,
    h,
    1.6,
  ).map((v) => Math.min(1, Math.max(0.04, v * 14)));
  const HAND = 0.87;
  const score = (g: number, x: number, y: number) => {
    let [push, cost, fresh] = [0, 0, 0];
    world.tiles[g]!.forEach((v, k) => {
      const at = (y + m + Math.floor(k / tw)) * w + x + m + (k % tw);
      const room = 1 - ink[at]!;
      const sharp = 0.46 * focus[at]!;
      push += v * 2 * room * (sharp * rest[at]! + 0.85 * haze[at]!);
      cost += v * v * sharp * room * room;
      fresh += v * room;
    });
    // พลังงานหลังเบลอ ประมาณจากขนาดตัวอักษร
    return push * HAND - HAND * HAND * (cost + (0.85 * fresh * fresh) / 190);
  };
  let seed = 11;
  const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  const [mx, my] = [bw - tw, bh - th];
  const all: Try[] = [];
  for (let p = 0; p < 7; p++) {
    const [x, y] = [rnd(mx), rnd(my)];
    for (let g = 0; g < 94; g++) all.push({ g, x, y, score: score(g, x, y) });
  }
  all.sort((a, b) => b.score - a.score);
  const best = all.find((t) => t.x > 1 && t.y > 1 && t.x < mx - 1 && t.y < my - 1) ?? all[0]!;
  const climb = [best];
  for (let step = 0; step < 6; step++) {
    const at = climb.at(-1)!;
    const near = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ]
      .map(([dx, dy]) => ({ g: at.g, x: at.x + dx!, y: at.y + dy! }))
      .filter((t) => t.x >= 0 && t.y >= 0 && t.x <= mx && t.y <= my)
      .map((t) => ({ ...t, score: score(t.g, t.x, t.y) }));
    const next = near.sort((a, b) => b.score - a.score)[0];
    if (!next || next.score <= at.score) break;
    climb.push(next);
  }
  const pick = [0.99, 0.8, 0.6, 0.38, 0.2, 0.08, 0.03].map((q) => all[Math.floor(q * (all.length - 1))]!);
  return { box, before, probes: [...pick, best], climb };
}
