// ดูภาพที่วาดแบบซูมได้ เทียบกับรูปต้นฉบับแบบคู่กันหรือเลื่อนเส้นแบ่ง
import { Maximize, ZoomIn, ZoomOut } from "lucide-react";
import { useCallback, useEffect, useRef } from "react";
import { FINE, makeStamps, SHARP, type Stamps, stamp } from "../lib/ink";
import type { Tones } from "../lib/keep";
import { t } from "../lib/lang";
import { clamp } from "../lib/paper";
import { baseOf, type Box, drawPane } from "./pane";
import type { Art } from "./useArt";
import { useMoulds } from "./useMoulds";

export type Look = "art" | "pair" | "wipe";
type Props = { art: Art; count: number; tones: Tones; look: Look };

export function Compare({ art, count, tones, look }: Props) {
  const { glyphs } = art;
  const el = useRef<HTMLCanvasElement>(null);
  const view = useRef({ k: 0, x: 0, y: 0, split: 0.5 }); // k = 0 คือพอดีจอ
  const base = useRef<HTMLCanvasElement | null>(null);
  const near = useRef<Stamps | null>(null);
  const grab = useRef<{ x: number; y: number; line: boolean } | null>(null);
  const asked = useRef(0);
  const fine = useMoulds(glyphs, tones.kind, FINE);
  const sharp = useMoulds(glyphs, tones.kind, SHARP);

  const panes = useCallback((): Box[] => {
    const c = el.current;
    if (!c) return [];
    const [w, h] = [c.clientWidth, c.clientHeight];
    return look === "pair"
      ? [
          [0, 0, w / 2, h],
          [w / 2, 0, w / 2, h],
        ]
      : [[0, 0, w, h]];
  }, [look]);

  /** ขนาดที่เห็นทั้งแผ่นพอดีหนึ่งช่อง */
  const fitK = useCallback(() => {
    const [p] = panes();
    return p ? Math.min((p[2] - 32) / art.sheet.w, (p[3] - 32) / art.sheet.h) : 1;
  }, [art, panes]);

  const paint = useCallback(() => {
    asked.current = 0;
    const c = el.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx || !base.current) return;
    const r = devicePixelRatio;
    const [w, h] = [Math.round(c.clientWidth * r), Math.round(c.clientHeight * r)];
    if (c.width !== w || c.height !== h) [c.width, c.height] = [w, h];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = `color-mix(in oklab, ${tones.text} 12%, ${tones.screen})`;
    ctx.fillRect(0, 0, w, h);
    const v = view.current;
    const k = v.k || fitK();
    const show = (what: "photo" | "art", p: Box, clip: Box) => {
      if (base.current)
        near.current = drawPane(
          ctx,
          { art, count, glyphs, tones, base: base.current, near: near.current, moulds: sharp ?? fine },
          what,
          { ...v, k },
          p,
          clip,
        );
    };
    const ps = panes();
    if (look === "pair") {
      show("photo", ps[0]!, ps[0]!);
      show("art", ps[1]!, ps[1]!);
    } else {
      show("art", ps[0]!, ps[0]!);
      if (look === "wipe") {
        const cut = ps[0]![2] * v.split;
        show("photo", ps[0]!, [0, 0, cut, ps[0]![3]]);
        ctx.fillStyle = tones.accent;
        ctx.fillRect(cut * r - 1.5 * r, 0, 3 * r, h);
        ctx.beginPath();
        ctx.arc(cut * r, h / 2, 13 * r, 0, 7);
        ctx.fill();
      }
    }
  }, [art, count, fine, fitK, glyphs, look, panes, sharp, tones]);

  const ask = useCallback(() => {
    asked.current ||= requestAnimationFrame(paint);
  }, [paint]);

  useEffect(() => {
    const c = document.createElement("canvas");
    const k = baseOf(art.sheet);
    [c.width, c.height] = [art.sheet.w * k, art.sheet.h * k];
    const ctx = c.getContext("2d");
    const s = makeStamps(glyphs, k, tones.ink, fine);
    if (ctx) for (let i = 0; i < count; i++) stamp(ctx, s, art.raw, i);
    base.current = c;
    near.current = null;
  }, [art, count, glyphs, tones.ink, fine]);
  useEffect(() => void (near.current = null), [sharp]);

  useEffect(() => {
    ask();
    const c = el.current;
    if (!c) return;
    const o = new ResizeObserver(ask);
    o.observe(c);
    return () => {
      o.disconnect();
      cancelAnimationFrame(asked.current);
      asked.current = 0;
    };
  }, [ask]);

  /** ขยายโดยให้จุดใต้เมาส์อยู่ที่เดิม */
  const zoom = useCallback(
    (by: number, px?: number, py?: number) => {
      const v = view.current;
      const p = panes().find((b) => px === undefined || (px >= b[0] && px <= b[0] + b[2]));
      const from = v.k || fitK();
      const to = clamp(from * by, fitK() * 0.8, Math.max(16, fitK() * 8));
      if (p && px !== undefined && py !== undefined) {
        const [dx, dy] = [px - p[0] - p[2] / 2, py - p[1] - p[3] / 2];
        v.x += dx / to - dx / from;
        v.y += dy / to - dy / from;
      }
      v.k = to;
      ask();
    },
    [ask, fitK, panes],
  );

  useEffect(() => {
    const c = el.current;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      zoom(Math.exp(-e.deltaY * 0.0016), e.offsetX, e.offsetY);
    };
    c?.addEventListener("wheel", wheel, { passive: false });
    return () => c?.removeEventListener("wheel", wheel);
  }, [zoom]);

  const fit = () => {
    Object.assign(view.current, { k: 0, x: 0, y: 0 });
    ask();
  };

  return (
    <div className="relative h-full">
      <canvas
        ref={el}
        data-compare={look}
        aria-label={t("ภาพที่วาด หมุนล้อเมาส์เพื่อขยาย ลากเพื่อเลื่อน")}
        className="block size-full cursor-grab touch-none active:cursor-grabbing"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          const x = e.nativeEvent.offsetX;
          const line = look === "wipe" && Math.abs(x - e.currentTarget.clientWidth * view.current.split) < 18;
          grab.current = { x: e.clientX, y: e.clientY, line };
        }}
        onPointerMove={(e) => {
          const g = grab.current;
          if (!g) return;
          const v = view.current;
          const k = v.k || fitK();
          if (g.line) v.split = clamp(v.split + (e.clientX - g.x) / e.currentTarget.clientWidth, 0.02, 0.98);
          else {
            v.x += (e.clientX - g.x) / k;
            v.y += (e.clientY - g.y) / k;
          }
          [g.x, g.y] = [e.clientX, e.clientY];
          ask();
        }}
        onPointerUp={() => (grab.current = null)}
        onPointerCancel={() => (grab.current = null)}
      />
      {look !== "art" && (
        <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-around">
          <span className="rounded-full bg-panel/90 px-3 py-0.5 shadow">{t("รูปต้นฉบับ")}</span>
          <span className="rounded-full bg-panel/90 px-3 py-0.5 shadow">{t("ภาพที่พิมพ์")}</span>
        </div>
      )}
      <div className="absolute right-4 bottom-4 flex gap-1.5">
        <button type="button" className="btn px-2 shadow" aria-label={t("ขยาย")} onClick={() => zoom(1.5)}>
          <ZoomIn size={18} />
        </button>
        <button type="button" className="btn px-2 shadow" aria-label={t("ย่อ")} onClick={() => zoom(1 / 1.5)}>
          <ZoomOut size={18} />
        </button>
        <button type="button" className="btn shadow" onClick={fit}>
          <Maximize size={18} /> {t("เห็นทั้งแผ่น")}
        </button>
      </div>
    </div>
  );
}
