// ฉากระหว่างวาด รูปค่อย ๆ กลายเป็นตัวอักษรทีละตัว บอกให้รู้ว่ากำลังสร้าง ไม่ใช่ค้าง
import { useEffect, useRef, useState } from "react";
import { type Glyphs, makeStamps, type Stamps, stamp } from "../lib/ink";
import { COLS } from "../lib/inkmaker";
import type { Tones } from "../lib/keep";
import { t } from "../lib/lang";
import { charOf, still } from "../lib/letters";
import { CELL, clamp, place, sheetOf } from "../lib/paper";
import { faceOf } from "../lib/faces";
import { openKeys, type Recipe } from "../lib/recipe";
import { loadGlyphs } from "./glyphs";
import { Since } from "./Since";
import type { Photo } from "./useArt";

const LATER = 250; // วาดเสร็จเร็วกว่านี้ไม่ต้องขึ้นฉาก จะได้ไม่วาบ
const ACROSS = 92; // กว้างกี่ตัวอักษร
const DOWN = 0.62; // บรรทัดซ้อนกันได้ ส่วนมืดจึงแน่น
const FILL = 8; // กี่วินาทีจึงเต็มแผ่น
const HEAD = 0.05; // เปิดมาก็มีตัวอักษรแล้วส่วนหนึ่ง กระดาษจะได้ไม่ว่าง
const AFTER = 40; // เต็มแผ่นแล้วยังตกลงมาซ้ำที่เดิมวินาทีละกี่ตัว รูปอยู่ครบจนวาดเสร็จ
const HOT = 46; // ตัวที่กำลังตกลงมามีกี่ตัว

/** เรียงตัวอักษรจากโปร่งไปทึบ ใช้เลือกตัวให้เข้ากับความมืดของรูป */
function byInk(s: Stamps, keys: number[]) {
  const ctx = s.sheet.getContext("2d")!;
  const mass = (g: number) => {
    const d = ctx.getImageData((g % COLS) * s.w, Math.floor(g / COLS) * s.h, s.w, s.h).data;
    let sum = 0;
    for (let i = 3; i < d.length; i += 4) sum += d[i]!;
    return sum;
  };
  return keys
    .map((g) => ({ g, m: mass(g) }))
    .sort((a, b) => a.m - b.m)
    .map((x) => x.g);
}

/** รายการเคาะของฉาก ส่วนมืดได้ตัวทึบ ส่วนสว่างปล่อยว่าง สลับลำดับให้ผุดขึ้นทั่วแผ่น */
function strikesOf(photo: Photo, recipe: Recipe, glyphs: Glyphs, s: Stamps, rows: number) {
  const sheet = sheetOf(recipe.paper, photo.bitmap);
  const ctx = new OffscreenCanvas(ACROSS, rows).getContext("2d", { willReadFrequently: true });
  if (!ctx) return new Uint16Array();
  const at = place(sheet, recipe.crop, photo.bitmap);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, ACROSS, rows);
  ctx.scale(ACROSS / sheet.w, rows / sheet.h);
  ctx.beginPath();
  ctx.rect(...at.box);
  ctx.clip();
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(photo.bitmap, ...at.img);
  const px = ctx.getImageData(0, 0, ACROSS, rows).data;
  const dark = Float32Array.from(
    { length: ACROSS * rows },
    (_, i) => 1 - (px[i * 4]! * 0.3 + px[i * 4 + 1]! * 0.59 + px[i * 4 + 2]! * 0.11) / 255,
  );
  // ดึงมืดกับสว่างให้ห่างกันสุด รูปทึม ๆ ก็ยังเห็นเป็นรูป
  const sorted = dark.toSorted();
  const [lo, hi] = [sorted[Math.floor(sorted.length * 0.04)]!, sorted[Math.floor(sorted.length * 0.97)]!];
  const keys = byInk(
    s,
    openKeys(recipe.letters).filter((g) => !still(charOf(g))),
  );
  const list: number[][] = [];
  const down = glyphs.tileH * DOWN;
  dark.forEach((v, i) => {
    const d = (v - lo) / Math.max(0.05, hi - lo);
    const [x, y] = [(i % ACROSS) * CELL, Math.round(Math.floor(i / ACROSS) * down)];
    if (d < 0.1) return;
    const near = Math.min(1, d) ** 0.8 * (keys.length - 1) + (Math.random() - 0.5) * keys.length * 0.16;
    const g = keys[Math.round(clamp(near, 0, keys.length - 1))]!;
    list.push([x, y, g, Math.round(255 * Math.min(1, 0.25 + d * 0.85))]);
    if (d > 0.72) list.push([x + 4, y + 3, keys[Math.floor(keys.length * (0.7 + Math.random() * 0.3))]!, 230]);
  });
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return Uint16Array.from(list.flat());
}

/** ย้ายตราปั๊มมาไว้ในแรมของซีพียู ระหว่างวาดภาพใหญ่ การ์ดจออาจทิ้งแผ่นที่เก็บไว้ แล้วฉากจะว่าง */
function safe(s: Stamps): Stamps {
  const sheet = new OffscreenCanvas(s.sheet.width, s.sheet.height);
  sheet.getContext("2d", { willReadFrequently: true })?.drawImage(s.sheet, 0, 0);
  return { ...s, sheet };
}

/** เดินฉาก คืนตัวหยุด · clock คือนาฬิกาเป็นมิลลิวินาที */
export function film(
  c: HTMLCanvasElement,
  box: HTMLElement,
  { photo, recipe, tones }: Pick<Props, "photo" | "recipe" | "tones">,
  glyphs: Glyphs,
  clock = () => performance.now(),
) {
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  const sheet = sheetOf(recipe.paper, photo.bitmap);
  const ratio = sheet.w / sheet.h;
  const dpr = Math.min(devicePixelRatio, 2);
  const high = Math.min(box.clientHeight * 0.72, (box.clientWidth * 0.62) / ratio);
  [c.width, c.height] = [Math.round(high * ratio * dpr), Math.round(high * dpr)];
  c.style.width = `${high * ratio}px`;
  c.style.height = `${high}px`;
  const scale = c.width / (ACROSS * CELL);
  const rows = Math.ceil(c.height / (glyphs.tileH * DOWN * scale));
  const ink = safe(makeStamps(glyphs, scale, tones.ink));
  const red = safe(makeStamps(glyphs, scale * 2, tones.accent));
  const raw = strikesOf(photo, recipe, glyphs, ink, rows);
  const total = raw.length / 4;
  // ตัวที่ลงแล้วเก็บไว้ในแผ่นเดียว แต่ละเฟรมวาดใหม่เฉพาะตัวที่กำลังตกลงมา
  const done = new OffscreenCanvas(c.width, c.height);
  const under = done.getContext("2d", { willReadFrequently: true })!;
  let laid = 0;
  under.fillStyle = tones.paper;
  under.fillRect(0, 0, c.width, c.height);
  const plain = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const start = clock();
  let frame = 0;
  const draw = () => {
    const s = plain ? FILL : (clock() - start) / 1000;
    const share = HEAD + (1 - HEAD) * Math.min(1, s / FILL) ** 1.5;
    const to = Math.floor((total + HOT) * share + Math.max(0, s - FILL) * AFTER);
    for (; laid < Math.min(total, to - HOT); laid++) stamp(under, ink, raw, laid);
    ctx.globalAlpha = 1;
    ctx.drawImage(done, 0, 0);
    // ตัวที่กำลังตกลงมา ใหญ่และเป็นสีเด่น แล้วหดลงพอดีช่อง เหมือนก้านพิมพ์ตีลงกระดาษ
    for (let n = Math.max(0, to - HOT); total && !plain && n < to; n++) {
      const fall = 1 - (to - n) / HOT;
      const i = n % total;
      const big = (1 + fall ** 2 * 2.4) / 2;
      const [x, y] = [(raw[i * 4]! + CELL / 2) * scale, (raw[i * 4 + 1]! + glyphs.tileH / 2) * scale];
      const one = Uint16Array.of(0, 0, raw[i * 4 + 2]!, 255 * (1 - fall * 0.75));
      ctx.setTransform(big, 0, 0, big, x - CELL * scale * big, y - glyphs.tileH * scale * big);
      stamp(ctx, red, one, 0);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!plain) frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(frame);
}

/** since คือเริ่มวาดเมื่อไหร่ ไม่บอกคือนับตั้งแต่ฉากขึ้น */
type Props = { photo: Photo; recipe: Recipe; tones: Tones; count: number; looked: number; since?: number };
export function Making({ photo, recipe, tones: now, count, looked, since }: Props) {
  const el = useRef<HTMLCanvasElement>(null);
  const [on, setOn] = useState(false);
  /** สีตอนเริ่ม เปลี่ยนสีระหว่างวาดแล้วฉากไม่เริ่มใหม่ */
  const [tones] = useState(now);
  const [born] = useState(() => performance.now());
  useEffect(() => {
    const id = setTimeout(() => setOn(true), LATER);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    const c = el.current;
    const box = c?.parentElement;
    if (!on || !c || !box) return;
    let stop: (() => void) | null = null;
    let live = true;
    loadGlyphs(faceOf(recipe.letters)).then(
      (glyphs) => live && (stop = film(c, box, { photo, recipe, tones }, glyphs)),
      () => undefined, // โหลดฟอนต์ไม่ได้ ตัววาดบอกข้อผิดพลาดเองอยู่แล้ว
    );
    return () => {
      live = false;
      stop?.();
    };
  }, [on, photo, recipe, tones]);

  if (!on) return null;
  return (
    <div data-making className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-5 bg-screen">
      <canvas ref={el} aria-hidden className="rounded-sm shadow-xl ring-1 ring-line" />
      {/* โปรแกรมอ่านจออ่านเฉพาะตอนเปลี่ยนขั้น ตัวเลขที่วิ่งข้างล่างเปลี่ยนวินาทีละหลายครั้ง */}
      <span role="status" className="sr-only">
        {t("กำลังสร้างภาพจากตัวอักษร")} {t(count ? "กำลังเลือกตัวอักษร" : looked ? "กำลังดูแสงเงาของรูป" : "กำลังเตรียมรูป")}
      </span>
      <div className="text-center">
        <p className="text-lg font-semibold">{t("กำลังสร้างภาพจากตัวอักษร")}</p>
        <p className="text-soft tabular-nums">
          {count
            ? t("เลือกไปแล้ว {n} ตัวอักษร", { n: count.toLocaleString() })
            : looked
              ? t("กำลังดูแสงเงาของรูป {n}%", { n: Math.floor(looked * 100) })
              : t("กำลังเตรียมรูป")}
        </p>
        <p className="text-soft">
          <Since from={since ?? born} />
        </p>
      </div>
    </div>
  );
}
