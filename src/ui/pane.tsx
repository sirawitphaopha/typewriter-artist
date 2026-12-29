// วาดหนึ่งช่องของหน้าดูภาพ เป็นรูปต้นฉบับหรือภาพที่พิมพ์ ตามตำแหน่งและการขยาย
import type { Tones } from "../lib/keep";
import type { Sheet } from "../lib/paper";
import { type Mips, photoMips } from "./mips";
import type { Tiles } from "./tiles";
import type { Art } from "./useArt";

export type Box = [number, number, number, number];
/** ภาพสำเร็จทั้งแผ่นที่เก็บไว้ ใช้ตอนเห็นทั้งแผ่น ซูมใกล้กว่านี้ใช้แผ่นเล็ก จึงไม่ต้องละเอียดมาก แผ่นใหญ่ลดลงอีกให้หน่วยความจำพอ */
export const baseOf = (s: Sheet) => Math.min(2, Math.sqrt(12e6 / (s.w * s.h)));
type Job = {
  art: Art;
  tones: Tones;
  base: Mips;
  tiles: Tiles;
};

/** คืนว่ายังมีส่วนที่ปั๊มไม่เสร็จ ต้องวาดอีกเฟรม */
export function drawPane(
  ctx: CanvasRenderingContext2D,
  { art, tones, base, tiles }: Job,
  what: "photo" | "art",
  v: { k: number; x: number; y: number },
  p: Box,
  clip: Box,
): boolean {
  const { sheet, place: at } = art;
  const { k } = v;
  const r = devicePixelRatio;
  let busy = false;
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
    ctx.drawImage(photoMips(art.photo.bitmap).pick(at.img[2] * k * r), ...at.img);
  } else if (k * r <= baseOf(sheet) * 1.1) {
    ctx.drawImage(base.pick(sheet.w * k * r), 0, 0, sheet.w, sheet.h);
  } else {
    // ซูมใกล้ ใช้แผ่นเล็กที่ปั๊มไว้พอดีขนาด ขอบตัวอักษรจึงคมเสมอ
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const [x, y, scale] = [Math.round(ox * r), Math.round(oy * r), k * r];
    const cut = clip.map((n) => n * r) as Box;
    const { full } = base;
    const zoom = full.width / sheet.w / scale;
    busy = tiles.draw(ctx, { x, y, scale, clip: cut }, ([bx, by, bw, bh]) => {
      const from: Box = [(bx - x) * zoom, (by - y) * zoom, bw * zoom, bh * zoom];
      ctx.drawImage(full, ...from, bx, by, bw, bh);
    });
  }
  ctx.restore();
  return busy;
}
