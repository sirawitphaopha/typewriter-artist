// กระดาษที่คนพิมพ์เอง จำว่าหัวพิมพ์อยู่ตรงไหน พิมพ์อะไรไปแล้ว สุดขอบเมื่อไหร่ เหมือนเครื่องจริงคือลบไม่ได้
import { charOf, still } from "./letters";
import { CELL, clamp, type Sheet } from "./paper";

const MARGIN = 12; // มิลลิเมตร ขอบซ้าย ขวา และบน
const BELL = 8; // กระดิ่งดังก่อนสุดขอบกี่ช่อง
const TAB = 5;
/** jam คือสุดขอบแล้วกดไม่ลง · ring คือถึงจุดที่กระดิ่งดัง */
export type Struck = { jam: boolean; ring: boolean };
/** gap ไม่มีคือแผ่นที่เก็บถึงรุ่น 0.2.6 */
export type Page = { sheet: Sheet; raw: number[]; x: number; y: number; gap?: number };

export class Desk {
  raw = new Uint16Array(4096);
  order = new Uint32Array(1024);
  count = 0;
  x: number;
  y: number;
  /** ระยะบรรทัด 1 1.5 หรือ 2 เท่า */
  gap = 1.5;
  /** กดปลดกั้นหน้าไว้ พิมพ์เลยขอบได้จนกว่าจะขึ้นบรรทัดใหม่ */
  loose = false;
  readonly left: number;
  readonly right: number;
  readonly top: number;

  constructor(
    readonly sheet: Sheet,
    readonly tileH: number,
  ) {
    const m = MARGIN * sheet.perMm;
    this.left = Math.ceil(m / CELL) * CELL;
    this.right = Math.max(this.left + CELL, Math.floor((sheet.w - m) / CELL) * CELL);
    this.top = Math.round(Math.min(m, Math.max(0, sheet.h - tileH)));
    this.x = this.left;
    this.y = this.top;
  }

  private get end() {
    return this.loose ? this.sheet.w : this.right;
  }
  private get low() {
    return this.sheet.h - this.tileH;
  }

  /** สุดขอบแล้ว ตัวที่แคร่ต้องเลื่อนกดไม่ลง */
  get full() {
    return this.x + CELL > this.end;
  }

  /** เลื่อนไปข้างหน้า บอกว่าผ่านจุดที่กระดิ่งดังไหม */
  private step(to: number) {
    const bell = this.right - BELL * CELL;
    const ring = this.x < bell && to >= bell;
    this.x = to;
    return ring;
  }

  /** เคาะหนึ่งตัว force 0 ถึง 255 สระบนล่างกับวรรณยุกต์ลงบนตัวที่เพิ่งพิมพ์ แคร่ไม่เลื่อน */
  strike(glyph: number, force: number): Struck {
    const over = still(charOf(glyph));
    if (!over && this.full) return { jam: true, ring: false };
    if (this.count === this.order.length) this.grow();
    const x = Math.max(0, over ? this.x - CELL : this.x);
    this.raw.set([Math.round(x), Math.round(this.y), glyph, clamp(Math.round(force), 1, 255)], this.count * 4);
    this.order[this.count] = this.count;
    this.count++;
    return { jam: false, ring: !over && this.step(this.x + CELL) };
  }

  private grow() {
    const [raw, order] = [new Uint16Array(this.raw.length * 2), new Uint32Array(this.order.length * 2)];
    raw.set(this.raw);
    order.set(this.order);
    [this.raw, this.order] = [raw, order];
  }

  space(): Struck {
    if (this.full) return { jam: true, ring: false };
    return { jam: false, ring: this.step(this.x + CELL) };
  }
  tab(): Struck {
    const to = this.left + (Math.floor((this.x - this.left) / CELL / TAB) + 1) * TAB * CELL;
    if (to + CELL > this.end) return { jam: true, ring: false };
    return { jam: false, ring: this.step(to) };
  }
  /** ถอยหนึ่งช่อง ตัวที่พิมพ์แล้วยังอยู่ คืนว่าถอยได้ไหม */
  back() {
    return this.move(-CELL, 0);
  }
  /** ปัดแคร่ขึ้นบรรทัดใหม่ คืนว่าแคร่วิ่งกี่ช่อง กับยังมีกระดาษเหลือไหม */
  enter() {
    const cols = (this.x - this.left) / CELL;
    this.loose = false;
    const more = this.move(0, this.sheet.lineExact * this.gap);
    if (more) this.x = this.left;
    return { cols: Math.max(0, cols), more };
  }
  /** เลื่อนหัวพิมพ์เป็นพิกเซล คืนว่าขยับได้ไหม บรรทัดใหม่ที่ล้นกระดาษไม่ให้ไป */
  move(dx: number, dy: number) {
    const [x, y] = [clamp(this.x + dx, 0, this.sheet.w - CELL), clamp(this.y + dy, 0, this.low)];
    const moved = Math.abs(x - this.x) + Math.abs(y - this.y) > 0.01;
    if (dy > this.sheet.lineExact * 0.9 && this.y + dy > this.low + 0.01) return false;
    [this.x, this.y] = [x, y];
    return moved;
  }
  /** ไปที่จุดที่กดบนกระดาษ ลงครึ่งช่องที่ใกล้สุด */
  go(px: number, py: number) {
    const [cell, line] = [CELL / 2, this.sheet.lineExact / 2];
    const x = this.left + Math.round((px - CELL / 2 - this.left) / cell) * cell;
    const y = this.top + Math.round((py - this.tileH / 2 - this.top) / line) * line;
    this.move(x - this.x, 0);
    this.y = clamp(y, 0, this.low);
  }

  /** เปลี่ยนเมื่อมีอะไรต้องเก็บใหม่ รวมหัวพิมพ์ที่ขยับโดยไม่ได้พิมพ์ */
  get mark() {
    return [this.count, this.x, this.y, this.gap].join();
  }
  get page(): Page {
    const raw = [...this.raw.subarray(0, this.count * 4)];
    return { sheet: this.sheet, raw, x: this.x, y: this.y, gap: this.gap };
  }
  static open(p: Page, tileH: number) {
    const d = new Desk(p.sheet, tileH);
    while (d.order.length * 4 < p.raw.length) d.grow();
    d.raw.set(p.raw);
    d.count = p.raw.length / 4;
    for (let i = 0; i < d.count; i++) d.order[i] = i;
    [d.x, d.y, d.gap] = [p.x, p.y, p.gap ?? d.gap];
    return d;
  }
}
