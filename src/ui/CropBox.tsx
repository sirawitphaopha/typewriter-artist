// หน้าครอป เลือกว่าจะเห็นรูปครบแล้วเว้นขอบขาว หรือครอปให้เต็มกรอบ
import { Crop as CropIcon, PenLine, Scan, SunMoon } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { t } from "../lib/lang";
import { clamp, type Crop, mostMargin, type Paper, place, sheetOf } from "../lib/paper";
import { START } from "../lib/recipe";
import { Pick, Sheet, Slide } from "./bits";
import type { Photo } from "./useArt";

const MODES = [
  { id: "fit", name: "เห็นรูปครบ เว้นขอบขาว", icon: Scan },
  { id: "fill", name: "ครอปให้เต็มกรอบ", icon: CropIcon },
] as const;

/** แถบขอบขาวเลื่อนได้ไม่เกินนี้ กระดาษเล็กได้น้อยกว่า */
const WIDEST = 50;
/** ลูกศรหนึ่งครั้งเลื่อนรูปกี่จุดบนจอ */
const NUDGE = 12;
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

type Props = {
  photo: Photo;
  paper: Paper;
  crop: Crop;
  onDone: (c: Crop) => void;
  onTone: (c: Crop) => void;
  onClose: () => void;
};
export function CropBox({ photo, paper, crop, onDone, onTone, onClose }: Props) {
  const [c, setC] = useState(crop);
  const room = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState([400, 400]);
  const drag = useRef<[number, number] | null>(null);
  const sheet = sheetOf(paper, photo.bitmap);
  const at = place(sheet, c, photo.bitmap);
  const k = Math.min(size[0]! / sheet.w, size[1]! / sheet.h);

  useLayoutEffect(() => {
    const el = room.current;
    if (!el) return;
    const o = new ResizeObserver(() => setSize([el.clientWidth - 24, el.clientHeight - 24]));
    o.observe(el);
    return () => o.disconnect();
  }, []);

  const move = (dx: number, dy: number) => {
    const free = [at.box[2] - at.img[2], at.box[3] - at.img[3]];
    const step = (v: number, d: number, f: number) => (Math.abs(f) < 1 ? v : clamp(v + d / k / f, 0, 1));
    setC((o) => ({ ...o, x: step(o.x, dx, free[0]!), y: step(o.y, dy, free[1]!) }));
  };
  const zoom = (v: number) => setC((o) => ({ ...o, zoom: clamp(v, 1, 6) }));
  const px = (r: number[]) => ({ left: r[0]! * k, top: r[1]! * k, width: r[2]! * k, height: r[3]! * k });
  const fill = c.mode === "fill";
  const widest = Math.min(WIDEST, Math.floor(mostMargin(sheet.mm)));
  const margin = Math.min(c.margin, widest);

  return (
    <Sheet title={t("ครอปรูป")} wide onClose={onClose}>
      <div className="grid min-h-0 flex-1 grid-cols-[1fr_300px] max-md:grid-cols-1">
        <div
          ref={room}
          className="grid h-[62dvh] min-h-60 place-items-center overflow-hidden bg-[color-mix(in_oklab,var(--text)_12%,var(--panel))]"
        >
          <div
            data-crop
            role={fill ? "application" : undefined}
            tabIndex={fill ? 0 : undefined}
            aria-label={fill ? t("ส่วนของรูปที่จะวาด ลูกศรเลื่อน บวกกับลบขยายและย่อ") : undefined}
            onKeyDown={(e) => {
              if (!fill || e.ctrlKey || e.metaKey || e.altKey) return;
              const way = ARROWS[e.key];
              const by = e.key === "+" || e.key === "=" ? 1.1 : e.key === "-" ? 1 / 1.1 : 0;
              if (!way && !by) return;
              e.preventDefault();
              if (way) move(way[0] * NUDGE, way[1] * NUDGE);
              else zoom(c.zoom * by);
            }}
            className={`relative touch-none overflow-hidden bg-white shadow-lg ${fill ? "cursor-grab active:cursor-grabbing" : ""}`}
            style={{ width: sheet.w * k, height: sheet.h * k }}
            onPointerDown={(e) => {
              if (!fill) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = [e.clientX, e.clientY];
            }}
            onPointerMove={(e) => {
              if (!drag.current) return;
              move(e.clientX - drag.current[0], e.clientY - drag.current[1]);
              drag.current = [e.clientX, e.clientY];
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onWheel={(e) => fill && zoom(c.zoom * Math.exp(-e.deltaY * 0.0015))}
          >
            <div className="absolute overflow-hidden" style={px(at.box)}>
              <img
                src={photo.url}
                alt={photo.name}
                draggable={false}
                className="absolute max-w-none select-none"
                style={px([at.img[0] - at.box[0], at.img[1] - at.box[1], at.img[2], at.img[3]])}
              />
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-4 overflow-y-auto p-5">
          <Pick
            label={t("แบบการวางรูป")}
            value={c.mode}
            items={MODES.map((m) => ({ ...m, name: t(m.name) }))}
            onChange={(mode) => setC({ ...c, mode, margin: mode === "fit" && paper.id !== "photo" ? 10 : 0 })}
          />
          <Slide
            name={t("ขอบขาวรอบภาพ")}
            value={margin}
            show={`${margin} mm`}
            max={Math.max(1, widest)}
            disabled={widest === 0}
            hint={
              widest === 0
                ? t("กระดาษแผ่นนี้เล็กเกินกว่าจะเว้นขอบ")
                : widest < WIDEST
                  ? t("กระดาษแผ่นนี้เว้นขอบได้ถึง {n} mm", { n: widest })
                  : undefined
            }
            home={fill || paper.id === "photo" ? 0 : Math.min(START.crop.margin, widest)}
            step={1}
            onChange={(margin) => setC({ ...c, margin })}
          />
          {fill && (
            <Slide
              name={t("ขยายรูป")}
              value={c.zoom}
              show={t("{n} เท่า", { n: c.zoom.toFixed(1) })}
              min={1}
              max={6}
              home={START.crop.zoom}
              onChange={zoom}
            />
          )}
          <p className="text-soft">
            {t(fill ? "ลากรูปหรือกดลูกศรเพื่อเลือกส่วนที่จะวาด หมุนล้อเมาส์เพื่อขยาย" : "รูปอยู่กลางกระดาษทั้งรูป ไม่มีส่วนไหนถูกตัด")}
          </p>
          <div className="mt-auto space-y-1.5">
            <button type="button" className="btn-main w-full" onClick={() => onDone(c)}>
              <PenLine size={18} /> {t("ใช้การวางแบบนี้")}
            </button>
            <button type="button" className="btn w-full" onClick={() => onTone(c)}>
              <SunMoon size={18} /> {t("ปรับสีก่อนวาด")}
            </button>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
