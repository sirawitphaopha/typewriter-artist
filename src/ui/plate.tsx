// ภาพที่พิมพ์ทั้งแผ่นของหน้าดูภาพ ลากแถบความเหมือนหรือเปลี่ยนสีหมึกแล้วทยอยปั๊มทีละเฟรม หน้าเว็บจึงไม่ค้าง
import { makeStamps, stamp, type Stamps } from "../lib/ink";
import type { Moulds } from "../lib/inkmaker";
import { Mips } from "./mips";
import { baseOf } from "./pane";
import type { Art } from "./useArt";

const SLICE = 8; // หนึ่งเฟรมปั๊มได้ไม่เกินกี่มิลลิวินาที
const EACH = 4000; // และไม่เกินกี่ครั้ง เผื่อการ์ดจอที่แรงน้อย
const GAP = 40; // ระหว่างลาก ภาพบนจอเปลี่ยนห่างกันอย่างน้อยเท่านี้ เครื่องช้าห่างกว่านี้เอง
const CALM = 90; // มือหยุดนานเท่านี้แล้วขึ้นภาพเลย ไม่ต้องเว้น

export type Want = { count: number; ink: string };
/** at คือปั๊มไปแล้วกี่ครั้ง */
type Half = { ctx: CanvasRenderingContext2D; at: number };

export class Plate {
  /** ภาพที่ขึ้นจออยู่ กับจำนวนและสีของภาพนั้น */
  mips: Mips;
  shown: Want;
  private live: Half;
  /** แผ่นใหม่ที่เริ่มจากศูนย์ ใช้ตอนลดจำนวน เสร็จแล้วค่อยแทนแผ่นเดิม */
  private next: Half | null = null;
  private want: Want;
  private stamps: Stamps;
  private dyed: string;
  /** จุดเล็กที่แตะภาพทุกเฟรม เบราว์เซอร์จึงปั๊มจริงทันที ไม่สะสมไว้ทำรวดเดียวตอนจบจนหน้าค้าง */
  private tap = new OffscreenCanvas(1, 1).getContext("2d");
  private frame = 0;
  private since = 0;
  private gap = GAP;
  private moved = 0;

  constructor(
    private art: Art,
    private moulds: Moulds | null,
    want: Want,
    private ready: () => void,
  ) {
    this.shown = this.want = want;
    this.dyed = want.ink;
    this.stamps = this.cut();
    this.live = this.blank();
    while (this.live.at < want.count) this.press(this.live);
    this.mips = new Mips(this.live.ctx.canvas);
  }

  set(want: Want) {
    this.want = want;
    this.moved = performance.now();
    this.frame ||= requestAnimationFrame(this.work);
  }

  free() {
    cancelAnimationFrame(this.frame);
    this.toss(this.live);
    this.toss(this.next);
  }

  private cut() {
    return makeStamps(this.art.glyphs, baseOf(this.art.sheet), this.dyed, this.moulds);
  }
  private blank(): Half {
    const c = document.createElement("canvas");
    const k = baseOf(this.art.sheet);
    [c.width, c.height] = [this.art.sheet.w * k, this.art.sheet.h * k];
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("เบราว์เซอร์เตรียมรูปไม่ได้");
    return { ctx, at: 0 };
  }
  /** คืนแรมทันที ไม่รอเบราว์เซอร์เก็บกวาด */
  private toss(h: Half | null) {
    if (h) h.ctx.canvas.width = 0;
  }
  private press(h: Half) {
    stamp(h.ctx, this.stamps, this.art.raw, h.at++);
  }
  /** ย้อมหมึกที่ปั๊มไปแล้วเป็นสีใหม่ ไม่ต้องปั๊มซ้ำ */
  private dye({ ctx }: Half) {
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = this.dyed;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.globalCompositeOperation = "source-over";
  }

  /** แผ่นที่ปั๊มต่อจนถึงจำนวนที่ต้องการได้ ปั๊มเกินไปแล้วเอาออกไม่ได้ ต้องเริ่มแผ่นใหม่ */
  private pick(count: number): Half {
    if (this.live.at <= count) {
      this.toss(this.next);
      this.next = null;
      return this.live;
    }
    if (this.next && this.next.at <= count) return this.next;
    this.toss(this.next);
    return (this.next = this.blank());
  }

  private work = () => {
    this.frame = 0;
    const start = performance.now();
    const { count, ink } = this.want;
    if (count === this.shown.count && ink === this.shown.ink && this.live.at === count && this.dyed === ink) return;
    const h = this.pick(count);
    if (this.dyed !== ink) {
      this.dyed = ink;
      this.stamps = this.cut();
      this.dye(this.live);
      if (this.next) this.dye(this.next);
    }
    const most = Math.min(count, h.at + EACH);
    while (h.at < most && (h.at % 64 || performance.now() - start < SLICE)) this.press(h);
    this.tap?.drawImage(h.ctx.canvas, 0, 0, 1, 1);
    if (h.at < count || (start - this.since < this.gap && start - this.moved < CALM)) {
      this.frame = requestAnimationFrame(this.work);
      return;
    }
    if (h === this.next) {
      this.toss(this.live);
      [this.live, this.next] = [h, null];
    }
    const from = performance.now();
    this.mips = new Mips(this.live.ctx.canvas);
    this.shown = { count, ink };
    this.since = performance.now();
    this.gap = Math.max(GAP, (this.since - from) * 6);
    this.ready();
  };
}
