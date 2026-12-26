// หน้าครอป เลือกว่าจะเห็นรูปครบแล้วเว้นขอบขาว หรือครอปให้เต็มกรอบ
import { useLayoutEffect, useRef, useState } from "react";
import { clamp, type Crop, type Paper, place, sheetOf } from "../lib/paper";
import { Pick, Sheet, Slide } from "./bits";
import type { Photo } from "./useArt";

const MODES = [
  { id: "fit", name: "เห็นรูปครบ เว้นขอบขาว" },
  { id: "fill", name: "ครอปให้เต็มกรอบ" },
] as const;

type Props = { photo: Photo; paper: Paper; crop: Crop; onDone: (c: Crop) => void; onClose: () => void };
export function CropBox({ photo, paper, crop, onDone, onClose }: Props) {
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

  return (
    <Sheet title="ครอปรูป" wide onClose={onClose}>
      <div className="grid min-h-0 flex-1 grid-cols-[1fr_300px] max-md:grid-cols-1">
        <div
          ref={room}
          className="grid h-[62dvh] min-h-60 place-items-center overflow-hidden bg-[color-mix(in_oklab,var(--text)_12%,var(--panel))]"
        >
          <div
            data-crop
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
            label="แบบการวางรูป"
            value={c.mode}
            items={MODES}
            onChange={(mode) => setC({ ...c, mode, margin: mode === "fit" ? 10 : 0 })}
          />
          <Slide
            name="ขอบขาวรอบภาพ"
            value={c.margin}
            show={`${c.margin} mm`}
            max={50}
            step={1}
            onChange={(margin) => setC({ ...c, margin })}
          />
          {fill && (
            <Slide name="ขยายรูป" value={c.zoom} show={`${c.zoom.toFixed(1)} เท่า`} min={1} max={6} onChange={zoom} />
          )}
          <p className="text-soft">
            {fill ? "ลากรูปเพื่อเลือกส่วนที่จะวาด หมุนล้อเมาส์เพื่อขยาย" : "รูปอยู่กลางกระดาษทั้งรูป ไม่มีส่วนไหนถูกตัด"}
          </p>
          <button type="button" className="btn-main mt-auto" onClick={() => onDone(c)}>
            ใช้การวางแบบนี้
          </button>
        </div>
      </div>
    </Sheet>
  );
}
