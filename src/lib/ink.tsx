// ปั๊มตัวอักษรลงภาพ ใช้ทั้งบนกระดาษของเครื่องพิมพ์ดีด หน้าดูภาพ และตอนส่งออก

export type Glyphs = { tileW: number; tileH: number; paths: string[] };
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function parseGlyphs(text: string): Glyphs {
  const [head = "", ...paths] = text.split("\n");
  const [tileW = 10, tileH = 14] = head.split(" ").map(Number);
  return { tileW, tileH, paths };
}

export type Stamps = { scale: number; pad: number; tiles: OffscreenCanvas[] };

/** ทำตราปั๊มของทุกตัวไว้ก่อน แล้วค่อยปั๊มซ้ำ เร็วกว่าวาดเส้นใหม่ทุกครั้ง */
export function makeStamps(g: Glyphs, scale: number, ink: string): Stamps {
  const pad = 1;
  const tiles = g.paths.map((d) => {
    const c = new OffscreenCanvas(Math.ceil(g.tileW * scale) + pad * 2, Math.ceil(g.tileH * scale) + pad * 2);
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.setTransform(scale, 0, 0, scale, pad, pad);
      ctx.fillStyle = ink;
      ctx.fill(new Path2D(d));
    }
    return c;
  });
  return { scale, pad, tiles };
}

/** ปั๊มครั้งที่ `i` ของรายการ ซึ่งเก็บเป็นเลขสี่ตัว x y ตัวอักษร น้ำหนักมือ */
export function stamp(ctx: Ctx, s: Stamps, raw: Uint16Array, i: number) {
  const tile = s.tiles[raw[i * 4 + 2] ?? 0];
  if (!tile) return;
  ctx.globalAlpha = (raw[i * 4 + 3] ?? 255) / 255;
  ctx.drawImage(tile, (raw[i * 4] ?? 0) * s.scale - s.pad, (raw[i * 4 + 1] ?? 0) * s.scale - s.pad);
}
