// ดูภาพที่วาดแบบซูมได้ เทียบกับรูปต้นฉบับแบบคู่กันหรือเลื่อนเส้นแบ่ง
import { Maximize, ZoomIn, ZoomOut } from "lucide-react";
import { useCallback, useEffect, useRef } from "react";
import { FINE, SHARP } from "../lib/ink";
import type { Tones } from "../lib/keep";
import { t } from "../lib/lang";
import { clamp } from "../lib/paper";
import { Mips } from "./mips";
import { type Box, drawPane } from "./pane";
import { Plate, type Want } from "./plate";
import { Tiles } from "./tiles";
import type { Art } from "./useArt";
import { useMoulds } from "./useMoulds";

export type Look = "art" | "pair" | "wipe";
/** z คือขยายกี่เท่าของตอนเห็นทั้งแผ่น x y คือเลื่อนไปกี่ส่วนของความกว้างกระดาษ */
type Eye = { z: number; x: number; y: number; split: number };
/** ให้หลายภาพซูมและเลื่อนพร้อมกัน กระดาษแผ่นเดียวกันแต่ตัวอักษรคนละขนาดก็ตรงกัน */
export type Link = { eye: Eye; asks: Set<() => void> };
export const newLink = (): Link => ({ eye: { z: 1, x: 0, y: 0, split: 0.5 }, asks: new Set() });
type Props = { art: Art; count: number; tones: Tones; look: Look; link?: Link };

export function Compare({ art, count, tones, look, link }: Props) {
  const { glyphs } = art;
  const el = useRef<HTMLCanvasElement>(null);
  const shared = useRef(link ?? newLink());
  const plate = useRef<Plate | null>(null);
  const want = useRef<Want>({ count, ink: tones.ink });
  const photo = useRef<{ of: ImageBitmap; mips: Mips } | null>(null);
  const tiles = useRef<Tiles | null>(null);
  const grab = useRef<{ x: number; y: number; line: boolean } | null>(null);
  const asked = useRef(0);
  /** ขอวาดอีกเฟรม ใช้ตอนแผ่นเล็กยังปั๊มไม่ครบ */
  const again = useRef<() => void>(() => {});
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
    if (!c || !ctx || !plate.current || !tiles.current) return;
    const r = devicePixelRatio;
    const [w, h] = [Math.round(c.clientWidth * r), Math.round(c.clientHeight * r)];
    if (c.width !== w || c.height !== h) [c.width, c.height] = [w, h];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = `color-mix(in oklab, ${tones.text} 12%, ${tones.screen})`;
    ctx.fillRect(0, 0, w, h);
    const { eye } = shared.current;
    const k = eye.z * fitK();
    const at = { k, x: eye.x * art.sheet.w, y: eye.y * art.sheet.w };
    const { bitmap } = art.photo;
    if (photo.current?.of !== bitmap) photo.current = { of: bitmap, mips: new Mips(bitmap) };
    const job = { art, tones, base: plate.current.mips, photo: photo.current.mips, tiles: tiles.current };
    let busy = false;
    const show = (what: "photo" | "art", p: Box, clip: Box) => {
      busy = drawPane(ctx, job, what, at, p, clip) || busy;
    };
    const ps = panes();
    if (look === "pair") {
      show("photo", ps[0]!, ps[0]!);
      show("art", ps[1]!, ps[1]!);
    } else {
      const cut = look === "wipe" ? ps[0]![2] * eye.split : 0;
      show("art", ps[0]!, [cut, 0, ps[0]![2] - cut, ps[0]![3]]);
      if (look === "wipe") {
        show("photo", ps[0]!, [0, 0, cut, ps[0]![3]]);
        ctx.fillStyle = tones.accent;
        ctx.fillRect(cut * r - 1.5 * r, 0, 3 * r, h);
        ctx.beginPath();
        ctx.arc(cut * r, h / 2, 13 * r, 0, 7);
        ctx.fill();
      }
    }
    if (busy) again.current();
  }, [art, fitK, look, panes, tones]);

  const ask = useCallback(() => {
    asked.current ||= requestAnimationFrame(paint);
  }, [paint]);
  useEffect(() => {
    const { asks } = shared.current;
    again.current = ask;
    asks.add(ask);
    return () => void asks.delete(ask);
  }, [ask]);
  /** ขยับมุมมองแล้ว วาดใหม่ทุกภาพที่ดูพร้อมกัน */
  const moved = useCallback(() => {
    for (const f of shared.current.asks) f();
  }, []);

  /** แผ่นเล็กตอนซูมใกล้ ใช้จำนวนกับสีเดียวกับภาพทั้งแผ่นที่ขึ้นจออยู่ */
  const cut = useCallback(() => {
    if (!plate.current) return;
    const { count, ink } = plate.current.shown;
    tiles.current = new Tiles({ raw: art.raw, count, sheet: art.sheet, glyphs, color: ink, moulds: sharp ?? fine });
    again.current();
  }, [art, glyphs, sharp, fine]);
  const fresh = useRef(cut);
  useEffect(() => {
    want.current = { count, ink: tones.ink };
    plate.current?.set(want.current);
  }, [count, tones.ink]);
  useEffect(() => {
    const p = new Plate(art, fine, want.current, () => fresh.current());
    plate.current = p;
    return () => {
      p.free();
      plate.current = null;
    };
  }, [art, fine]);
  useEffect(() => {
    fresh.current = cut;
    cut();
  }, [cut]);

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
      const p = panes().find((b) => px === undefined || (px >= b[0] && px <= b[0] + b[2]));
      const { eye } = shared.current;
      const fit = fitK();
      const from = eye.z * fit;
      const to = clamp(from * by, fit * 0.8, Math.max(16, fit * 8));
      if (p && px !== undefined && py !== undefined) {
        const [dx, dy] = [px - p[0] - p[2] / 2, py - p[1] - p[3] / 2];
        eye.x += (dx / to - dx / from) / art.sheet.w;
        eye.y += (dy / to - dy / from) / art.sheet.w;
      }
      eye.z = to / fit;
      moved();
    },
    [art, fitK, moved, panes],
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
    Object.assign(shared.current.eye, { z: 1, x: 0, y: 0 });
    moved();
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
          const line = look === "wipe" && Math.abs(x - e.currentTarget.clientWidth * shared.current.eye.split) < 18;
          grab.current = { x: e.clientX, y: e.clientY, line };
        }}
        onPointerMove={(e) => {
          const g = grab.current;
          if (!g) return;
          const { eye } = shared.current;
          const wide = eye.z * fitK() * art.sheet.w;
          if (g.line) eye.split = clamp(eye.split + (e.clientX - g.x) / e.currentTarget.clientWidth, 0.02, 0.98);
          else {
            eye.x += (e.clientX - g.x) / wide;
            eye.y += (e.clientY - g.y) / wide;
          }
          [g.x, g.y] = [e.clientX, e.clientY];
          moved();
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
      <div className="absolute right-4 bottom-4 flex gap-2">
        <button type="button" className="btn px-2" aria-label={t("ขยาย")} onClick={() => zoom(1.5)}>
          <ZoomIn size={18} />
        </button>
        <button type="button" className="btn px-2" aria-label={t("ย่อ")} onClick={() => zoom(1 / 1.5)}>
          <ZoomOut size={18} />
        </button>
        <button type="button" className="btn" onClick={fit}>
          <Maximize size={18} /> {t("เห็นทั้งแผ่น")}
        </button>
      </div>
    </div>
  );
}
