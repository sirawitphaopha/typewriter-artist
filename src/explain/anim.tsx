// ผืนภาพเคลื่อนไหว เล่นเฉพาะตอนอยู่บนจอ คนที่ปิดภาพเคลื่อนไหวไว้จะเห็นภาพสุดท้ายนิ่ง ๆ
import { Pause, Play } from "lucide-react";
import { type CSSProperties, Fragment, useEffect, useRef, useState } from "react";
import { t as tr } from "../lib/lang";

export type Draw = (x: CanvasRenderingContext2D, w: number, h: number, t: number) => void;
export const ease = (v: number) => {
  const c = Math.min(1, Math.max(0, v));
  return c * c * (3 - 2 * c);
};
/** ช่วงเวลา `a` ถึง `b` คิดเป็น 0 ถึง 1 */
export const part = (t: number, a: number, b: number) => ease((t - a) / (b - a));

type Props = { draw: Draw; long: number; ratio: number; narrow?: number; label: string; still?: number };
/** `long` วินาทีต่อรอบ `ratio` กว้างต่อสูง `narrow` ใช้แทนบนจอแคบ `still` วินาทีที่ใช้เป็นภาพนิ่ง */
export function Film({ draw, long, ratio, narrow = ratio, label, still = long * 0.95 }: Props) {
  const el = useRef<HTMLCanvasElement>(null);
  const [on, setOn] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
  const clock = useRef(0);
  useEffect(() => {
    const c = el.current;
    const x = c?.getContext("2d");
    if (!c || !x) return;
    let [frame, last, seen] = [0, 0, false];
    if (!on && clock.current === 0) clock.current = still;
    const paint = () => {
      const r = Math.min(2, devicePixelRatio);
      const [w, h] = [c.clientWidth, c.clientHeight];
      if (c.width !== Math.round(w * r)) [c.width, c.height] = [Math.round(w * r), Math.round(h * r)];
      x.setTransform(r, 0, 0, r, 0, 0);
      x.globalAlpha = 1;
      x.clearRect(0, 0, w, h);
      draw(x, w, h, clock.current);
    };
    const tick = (now: number) => {
      // เวลาของเฟรมแรกอาจมาก่อนเวลาที่จดไว้นิดเดียว ห้ามเดินถอยหลัง
      clock.current = (clock.current + Math.min(0.1, Math.max(0, (now - last) / 1000))) % long;
      last = now;
      paint();
      if (on && seen) frame = requestAnimationFrame(tick);
    };
    const look = new IntersectionObserver(([e]) => {
      seen = !!e?.isIntersecting;
      cancelAnimationFrame(frame);
      if (seen && on) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    });
    const size = new ResizeObserver(paint);
    look.observe(c);
    size.observe(c);
    return () => {
      cancelAnimationFrame(frame);
      look.disconnect();
      size.disconnect();
    };
  }, [draw, long, on, still]);
  return (
    <div className="film">
      <canvas
        ref={el}
        role="img"
        aria-label={label}
        style={{ "--wide": ratio, "--narrow": narrow } as CSSProperties}
        data-film
      />
      <button type="button" onClick={() => setOn(!on)} aria-label={on ? tr("หยุดภาพเคลื่อนไหว") : tr("เล่นภาพเคลื่อนไหว")}>
        {on ? <Pause size={18} /> : <Play size={18} />}
      </button>
    </div>
  );
}

/** ข้อความกึ่งกลาง ตัดให้พอดีความกว้าง */
export function say(
  x: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  size: number,
  color: string,
  weight = 600,
) {
  x.font = `${weight} ${size}px Sarabun, sans-serif`;
  x.fillStyle = color;
  x.textAlign = "center";
  x.textBaseline = "middle";
  // ข้อความในภาพแปลที่นี่ที่เดียว ยาวเกินผืนภาพก็บีบให้พอ
  x.fillText(tr(text), cx, y, x.canvas.clientWidth * 0.98);
}

/** ข้อความที่มี `ตัวพิมพ์` กับ [ลิงก์](ที่อยู่) อยู่ข้างใน แปลทั้งประโยคได้โดยไม่ต้องหั่น */
export function Rich({ children }: { children: string }) {
  const parts = tr(children).split(/(`[^`]+`|\[[^\]]+\]\([^)]+\))/);
  return parts.map((p, i) => {
    const link = /^\[(.+)\]\((.+)\)$/.exec(p);
    const key = `${i}${p}`;
    if (link)
      return (
        <a key={key} href={link[2]}>
          {link[1]}
        </a>
      );
    if (p.length > 2 && p.startsWith("`")) return <code key={key}>{p.slice(1, -1)}</code>;
    return <Fragment key={key}>{p}</Fragment>;
  });
}
