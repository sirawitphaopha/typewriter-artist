// ภาพที่พิมพ์แบบซูมใกล้ แบ่งเป็นแผ่นเล็กแล้วจำไว้ ลากดูจึงแค่เลื่อนแผ่นที่มีอยู่ ไม่ต้องปั๊มทุกตัวใหม่ทุกเฟรม
import { type Glyphs, makeStamps, type Stamps, stamp } from "../lib/ink";
import { BLEED, type Moulds } from "../lib/inkmaker";
import type { Sheet } from "../lib/paper";

const SIDE = 512; // หนึ่งแผ่นเล็กกว้างกี่พิกเซลบนจอ
const MOST = 90; // จำไว้มากสุดกี่แผ่น ราวแผ่นละ 1 MB
const BUDGET = 9; // หนึ่งเฟรมปั๊มแผ่นใหม่ได้ไม่เกินกี่มิลลิวินาที ภาพจึงไม่สะดุด
const EACH = 3; // และไม่เกินกี่แผ่น เผื่อการ์ดจอที่แรงน้อย
const REST = 130; // หยุดซูมนานเท่านี้ค่อยปั๊มใหม่ให้คมพอดีขนาด
const BOX = 48; // ช่องที่ใช้หาว่าตัวไหนอยู่ใกล้ ๆ เป็นพิกเซลของกระดาษ

export type Ink = {
  raw: Uint16Array;
  count: number;
  sheet: Sheet;
  glyphs: Glyphs;
  color: string;
  moulds: Moulds | null;
};
/** x y คือมุมกระดาษบนจอ scale คือหนึ่งพิกเซลของกระดาษกว้างกี่พิกเซลจอ clip คือส่วนที่เห็น [ซ้าย บน กว้าง สูง] */
export type Sight = { x: number; y: number; scale: number; clip: [number, number, number, number] };

export class Tiles {
  private cols: number;
  private rows: number;
  /** ตัวที่อยู่ในช่อง n คือ ids ตั้งแต่ from[n] ถึงก่อน from[n + 1] */
  private from: Uint32Array;
  private ids: Uint32Array;
  private stamps: Stamps | null = null;
  private made = new Map<string, OffscreenCanvas>();
  private scale = 0;
  private asked = 0;
  private since = 0;

  constructor(private ink: Ink) {
    const { raw, count, sheet } = ink;
    this.cols = Math.ceil(sheet.w / BOX) + 1;
    this.rows = Math.ceil(sheet.h / BOX) + 1;
    const boxOf = (i: number) => Math.floor(raw[i * 4 + 1]! / BOX) * this.cols + Math.floor(raw[i * 4]! / BOX);
    this.from = new Uint32Array(this.cols * this.rows + 1);
    for (let i = 0; i < count; i++) this.from[boxOf(i) + 1]!++;
    for (let n = 0; n < this.from.length - 1; n++) this.from[n + 1]! += this.from[n]!;
    const at = this.from.slice();
    this.ids = new Uint32Array(count);
    for (let i = 0; i < count; i++) this.ids[at[boxOf(i)]!++] = i;
  }

  /** ปั๊มแผ่นเล็กที่ตำแหน่งนี้ หมึกสีเดียวกันซ้อนกันสลับลำดับได้ ผลเท่าเดิม */
  private make(tx: number, ty: number) {
    const { raw, glyphs, color, moulds } = this.ink;
    const s = (this.stamps ??= makeStamps(glyphs, this.scale, color, moulds));
    const c = new OffscreenCanvas(SIDE, SIDE);
    const ctx = c.getContext("2d");
    if (!ctx) return c;
    ctx.imageSmoothingQuality = "high";
    ctx.setTransform(1, 0, 0, 1, -tx * SIDE, -ty * SIDE);
    const side = SIDE / this.scale;
    const [x0, y0] = [tx * side - glyphs.tileW - BLEED, ty * side - glyphs.tileH - BLEED];
    const [x1, y1] = [(tx + 1) * side + BLEED, (ty + 1) * side + BLEED];
    const col = [Math.max(0, Math.floor(x0 / BOX)), Math.min(this.cols - 1, Math.floor(x1 / BOX))] as const;
    const row = [Math.max(0, Math.floor(y0 / BOX)), Math.min(this.rows - 1, Math.floor(y1 / BOX))] as const;
    for (let r = row[0]; r <= row[1]; r++)
      for (let n = this.from[r * this.cols + col[0]]!; n < this.from[r * this.cols + col[1] + 1]!; n++) {
        const i = this.ids[n]!;
        const [x, y] = [raw[i * 4]!, raw[i * 4 + 1]!];
        if (x > x0 && x < x1 && y > y0 && y < y1) stamp(ctx, s, raw, i);
      }
    return c;
  }

  /** ระหว่างซูมใช้แผ่นเดิมยืดไปก่อน หยุดแล้วเริ่มแผ่นชุดใหม่ที่คมพอดี */
  private settle(scale: number, now: number) {
    if (scale !== this.asked) {
      this.asked = scale;
      this.since = now;
    }
    if (scale === this.scale) return true;
    if (this.scale && now - this.since < REST) return false;
    this.scale = scale;
    this.stamps = null;
    this.made.clear();
    return true;
  }

  /** วาดส่วนที่เห็น แผ่นไหนยังไม่พร้อมให้ `under` วาดแทนไปก่อน คืนว่ายังมีงานค้างต้องวาดอีกเฟรมไหม */
  draw(
    ctx: CanvasRenderingContext2D,
    { x, y, scale, clip }: Sight,
    under: (box: [number, number, number, number]) => void,
  ) {
    const start = performance.now();
    const calm = this.settle(scale, start);
    const side = (SIDE * scale) / this.scale;
    const { w, h } = this.ink.sheet;
    const last = (long: number) => Math.ceil((long * this.scale) / SIDE) - 1;
    const range = (from: number, long: number, edge: number) => [
      Math.max(0, Math.floor(from / side)),
      Math.min(edge, Math.floor((from + long) / side)),
    ];
    const [c0, c1] = range(clip[0] - x, clip[2], last(w)) as [number, number];
    const [r0, r1] = range(clip[1] - y, clip[3], last(h)) as [number, number];
    let left = !calm;
    let fresh = 0;
    // เริ่มจากกลางจอ ตรงที่ตามองอยู่
    const spots: [number, number][] = [];
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) spots.push([c, r]);
    const far = ([c, r]: [number, number]) => Math.hypot(c - (c0 + c1) / 2, r - (r0 + r1) / 2);
    spots.sort((a, b) => far(a) - far(b));
    for (const [c, r] of spots) {
      const key = `${c},${r}`;
      let tile = this.made.get(key);
      if (!tile && calm && fresh < EACH && performance.now() - start < BUDGET) {
        tile = this.make(c, r);
        fresh++;
      }
      const box: [number, number, number, number] = [x + c * side, y + r * side, side, side];
      if (!tile) {
        left = true;
        under(box);
        continue;
      }
      // เอาไปต่อท้าย แผ่นที่ไม่ได้ใช้นานสุดจะอยู่ต้นแถวและถูกทิ้งก่อน
      this.made.delete(key);
      this.made.set(key, tile);
      ctx.drawImage(tile, ...box);
    }
    for (const key of this.made.keys()) {
      if (this.made.size <= Math.max(MOST, spots.length)) break;
      this.made.delete(key);
    }
    return left;
  }

  /** มีแผ่นที่จำไว้กี่แผ่น ใช้ตอนตรวจ */
  get size() {
    return this.made.size;
  }
}
