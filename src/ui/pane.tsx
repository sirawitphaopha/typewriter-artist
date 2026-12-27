// วาดหนึ่งช่องของหน้าดูภาพ เป็นรูปต้นฉบับหรือภาพที่พิมพ์ ตามตำแหน่งและการขยาย
import { type Glyphs, makeStamps, type Stamps, stamp } from "../lib/ink";
import type { Moulds } from "../lib/inkmaker";
import type { Tones } from "../lib/keep";
import type { Sheet } from "../lib/paper";
import type { Art } from "./useArt";

export type Box = [number, number, number, number];
/** ภาพสำเร็จที่เก็บไว้ ละเอียดเป็นสองเท่าของตอนคำนวณ แผ่นใหญ่มากลดลงให้หน่วยความจำพอ */
export const baseOf = (s: Sheet) => Math.min(2, Math.sqrt(50e6 / (s.w * s.h)));
type Job = {
  art: Art;
  count: number;
  glyphs: Glyphs;
  tones: Tones;
  base: HTMLCanvasElement;
  near: Stamps | null;
  moulds: Moulds | null;
};

/** คืนตราปั๊มของขนาดที่ซูมอยู่ ไว้ใช้ซ้ำรอบหน้า */
export function drawPane(
  ctx: CanvasRenderingContext2D,
  { art, count, glyphs, tones, base, near, moulds }: Job,
  what: "photo" | "art",
  v: { k: number; x: number; y: number },
  p: Box,
  clip: Box,
): Stamps | null {
  const { sheet, place: at, photo } = art;
  const { k } = v;
  const r = devicePixelRatio;
  const ox = p[0] + p[2] / 2 + v.x * k - (sheet.w * k) / 2;
  const oy = p[1] + p[3] / 2 + v.y * k - (sheet.h * k) / 2;
  ctx.save();
  ctx.setTransform(r, 0, 0, r, 0, 0);
  ctx.beginPath();
  ctx.rect(...clip);
  ctx.clip();
  ctx.translate(ox, oy);
  ctx.scale(k, k);
  ctx.fillStyle = what === "art" ? tones.paper : "#fff";
  ctx.fillRect(0, 0, sheet.w, sheet.h);
  ctx.imageSmoothingQuality = "high";
  if (what === "photo") {
    ctx.beginPath();
    ctx.rect(...at.box);
    ctx.clip();
    ctx.drawImage(photo.bitmap, ...at.img);
  } else if (k * r <= baseOf(sheet) * 1.1) {
    ctx.drawImage(base, 0, 0, sheet.w, sheet.h);
  } else {
    // ซูมใกล้ ปั๊มใหม่เฉพาะตัวที่เห็น ขอบตัวอักษรจึงคมเสมอ
    const s = k * r;
    if (near?.scale !== s) near = makeStamps(glyphs, s, tones.ink, moulds);
    ctx.setTransform(1, 0, 0, 1, Math.round(ox * r), Math.round(oy * r));
    const [x0, y0] = [(clip[0] - ox) / k - glyphs.tileW, (clip[1] - oy) / k - glyphs.tileH];
    const [x1, y1] = [(clip[0] + clip[2] - ox) / k, (clip[1] + clip[3] - oy) / k];
    for (let i = 0; i < count; i++) {
      const [x, y] = [art.raw[i * 4]!, art.raw[i * 4 + 1]!];
      if (x > x0 && x < x1 && y > y0 && y < y1) stamp(ctx, near, art.raw, i);
    }
  }
  ctx.restore();
  return near;
}
