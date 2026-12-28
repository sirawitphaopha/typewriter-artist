// ปั๊มตัวอักษรลงภาพ ใช้ทั้งบนกระดาษของเครื่องพิมพ์ดีด หน้าดูภาพ และตอนส่งออก
import { glyphOf, still } from "./letters";
import { BLEED, COLS, hash, type InkKind, type Moulds, VARIANTS } from "./inkmaker";

export const INK_KINDS: { id: InkKind; name: string; hint: string }[] = [
  { id: "typewriter", name: "พิมพ์ดีด", hint: "ผ้าหมึก ขอบแหว่งตามเนื้อกระดาษ แต่ละแป้นมีตำหนิประจำตัว" },
  { id: "laser", name: "เลเซอร์", hint: "ผงหมึก ขอบคม ดำแน่น มีเม็ดผงกระเด็น" },
  { id: "digital", name: "ดิจิทัล", hint: "สีเรียบ ขอบคมสนิท เหมือนบนจอ" },
  { id: "pen", name: "เขียนด้วยปากกา", hint: "หมึกซึม ปลายเส้นมน หนาบางตามแรงกด" },
];
export const INK_COLORS = [
  { name: "ดำ", hex: "#17171a" },
  { name: "น้ำเงินดำ", hex: "#1f2b4d" },
  { name: "น้ำเงิน", hex: "#1d4fa3" },
  { name: "ม่วง", hex: "#5b2f8a" },
  { name: "แดง", hex: "#b3261e" },
  { name: "เขียว", hex: "#1f6b45" },
  { name: "น้ำตาล", hex: "#6b4428" },
] as const;

export type Glyphs = { tileW: number; tileH: number; paths: string[] };
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function parseGlyphs(text: string): Glyphs {
  const [head = "", ...paths] = text.split("\n");
  const [tileW = 10, tileH = 14] = head.split(" ").map(Number);
  return { tileW, tileH, paths };
}

/** ครั้งที่ `i` ใช้ตราปั๊มแบบไหน ครั้งเดิมได้แบบเดิมเสมอ ทั้งบนจอและในไฟล์ */
export const turnOf = (kind: InkKind, i: number) => Math.floor(hash(i, 99) * VARIANTS[kind]);

/** ตราต้นแบบละเอียดสองระดับ ธรรมดาใช้ดูทั้งแผ่น ละเอียดใช้ตอนซูมใกล้และส่งออกไฟล์ใหญ่ */
export const FINE = 6;
export const SHARP = 12;
/** ตราปั๊มพร้อมใช้ ทุกตัวทุกแบบอยู่ในแผ่นเดียว w กับ h คือขนาดหนึ่งช่องรวมขอบกันล้น · draw คือช่องนั้นกว้างสูงเท่าไหร่ตอนปั๊มจริง */
export type Stamps = {
  scale: number;
  kind: InkKind;
  sheet: OffscreenCanvas;
  w: number;
  h: number;
  draw: [number, number];
  /** มีกี่ตัวอักษร ตราแบบที่สองของตัวเดิมอยู่ถัดไปเท่านี้ช่อง */
  glyphs: number;
};

/** ย่อขยายตราต้นแบบให้พอดีขนาด แล้วย้อมสี ไม่มีตราต้นแบบคือหมึกดิจิทัล ใช้เส้นตัวอักษรตรง ๆ */
export function makeStamps(g: Glyphs, scale: number, color: string, moulds?: Moulds | null): Stamps {
  const kind = moulds?.kind ?? "digital";
  const at = Math.min(scale, kind === "digital" ? 32 : SHARP);
  const size = [(g.tileW + BLEED * 2) * at, (g.tileH + BLEED * 2) * at] as const;
  const [w, h] = size.map((v) => Math.ceil(v) + 1) as [number, number];
  const total = g.paths.length * VARIANTS[kind];
  const sheet = new OffscreenCanvas(w * COLS, h * Math.ceil(total / COLS));
  const ctx = sheet.getContext("2d");
  if (ctx) {
    ctx.imageSmoothingQuality = "high";
    for (let i = 0; i < total; i++) {
      const [col, row] = [i % COLS, Math.floor(i / COLS)];
      if (moulds && kind !== "digital") {
        const [mw, mh] = [(g.tileW + BLEED * 2) * moulds.m, (g.tileH + BLEED * 2) * moulds.m];
        ctx.drawImage(moulds.sheet, col * mw, row * mh, mw, mh, col * w, row * h, ...size);
      } else {
        ctx.setTransform(at, 0, 0, at, col * w + BLEED * at, row * h + BLEED * at);
        ctx.fill(new Path2D(g.paths[i]));
      }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, sheet.width, sheet.height);
  }
  return { scale, kind, sheet, w, h, draw: [(w * scale) / at, (h * scale) / at], glyphs: g.paths.length };
}

/** ปั๊มครั้งที่ `i` ของรายการ ซึ่งเก็บเป็นเลขสี่ตัว x y ตัวอักษร น้ำหนักมือ */
export function stamp(ctx: Ctx, s: Stamps, raw: Uint16Array, i: number) {
  const cell = (raw[i * 4 + 2] ?? 0) + turnOf(s.kind, i) * s.glyphs;
  const [x, y] = [(raw[i * 4] ?? 0) - BLEED, (raw[i * 4 + 1] ?? 0) - BLEED];
  ctx.globalAlpha = (raw[i * 4 + 3] ?? 255) / 255;
  ctx.drawImage(
    s.sheet,
    (cell % COLS) * s.w,
    Math.floor(cell / COLS) * s.h,
    s.w,
    s.h,
    x * s.scale,
    y * s.scale,
    ...s.draw,
  );
}

/** เขียนข้อความสั้น ๆ ด้วยหมึกจริง ใช้ทำปุ่มตัวอย่าง */
export function write(ctx: Ctx, s: Stamps, text: string, at: [number, number] = [0, 0]) {
  let col = -1;
  // สระบนล่างกับวรรณยุกต์ลงช่องเดียวกับตัวหน้า เหมือนแคร่ที่ไม่เลื่อน
  const raw = Uint16Array.from(
    [...text].flatMap((ch) => [at[0] + (still(ch) ? col : ++col) * 10, at[1], Math.max(0, glyphOf(ch)), 245]),
  );
  for (let i = 0; i < text.length; i++) if (text[i] !== " ") stamp(ctx, s, raw, i);
  ctx.globalAlpha = 1;
}
