// ตัวอย่างหมึกบนกระดาษ วาดด้วยตัวเดียวกับบนกระดาษจริง
import { useEffect, useRef } from "react";
import { FINE, type Glyphs, makeStamps, write } from "../lib/ink";
import type { InkKind } from "../lib/inkmaker";
import { still } from "../lib/letters";
import { useMoulds } from "./useMoulds";

/** ตัวอย่างหมึกบนกระดาษสีที่ใช้อยู่ */
export function Sample({ glyphs, kind, color, paper, text, w, h, scale }: SampleProps) {
  const el = useRef<HTMLCanvasElement>(null);
  const moulds = useMoulds(glyphs, kind, FINE);
  useEffect(() => {
    const c = el.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const r = devicePixelRatio;
    [c.width, c.height] = [Math.round(w * r), Math.round(h * r)];
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, c.width, c.height);
    const k = Math.min(scale, h / glyphs.tileH) * r; // ช่องของตัวไทยสูงกว่า ย่อให้วรรณยุกต์ไม่โดนตัด
    // เลื่อนทั้งผืนไปกึ่งกลาง ไม่ใช้เลขตำแหน่งติดลบ
    const cells = [...text].filter((ch) => !still(ch)).length;
    ctx.translate((c.width - cells * 10 * k) / 2, (c.height - glyphs.tileH * k) / 2);
    if (moulds || kind === "digital") write(ctx, makeStamps(glyphs, k, color, moulds), text);
  }, [glyphs, kind, color, moulds, paper, text, w, h, scale]);
  return <canvas ref={el} style={{ width: w, height: h }} className="max-w-full" aria-hidden />;
}
type SampleProps = {
  glyphs: Glyphs;
  kind: InkKind;
  color: string;
  paper: string;
  text: string;
  w: number;
  h: number;
  scale: number;
};
