// ภาพใหญ่ที่ต้องย่อให้พอดีจอทุกเฟรม เตรียมฉบับย่อครึ่งไว้หลายขนาด แล้วหยิบใบที่ใหญ่พอดีมาใช้ การ์ดจอที่แรงน้อยจึงไม่ต้องย่อจากใบเต็ม
type Picture = HTMLCanvasElement | OffscreenCanvas | ImageBitmap;
const SMALL = 700; // เล็กกว่านี้ไม่ต้องย่อต่อ

export class Mips {
  private levels: Picture[];
  constructor(readonly full: Picture) {
    this.levels = [full];
    let from = full;
    while (Math.max(from.width, from.height) > SMALL * 2) {
      const half = new OffscreenCanvas(Math.ceil(from.width / 2), Math.ceil(from.height / 2));
      const ctx = half.getContext("2d");
      if (!ctx) break;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(from, 0, 0, half.width, half.height);
      this.levels.push(half);
      from = half;
    }
  }
  /** ใบเล็กสุดที่ยังละเอียดพอจะวาดกว้าง `width` พิกเซลจอ */
  pick(width: number): Picture {
    return this.levels.findLast((p) => p.width >= width) ?? this.full;
  }
}
