// รูปในหน้าปรับสี เห็นผลทันทีที่เลื่อนแถบ หมุนล้อเมาส์ขยาย ลากดูไปมา ปุ่มเหนือรูปสลับดูก่อนและหลังปรับ
import { Contrast, History, Image, Maximize, ZoomIn, ZoomOut } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { engine } from "../engine/client";
import { look, type Paint, type Pixels, stretch } from "../lib/brush";
import { t } from "../lib/lang";
import { clamp, place, sheetOf } from "../lib/paper";
import { FLAT, knobsOf, type Recipe, START } from "../lib/recipe";
import { Pick } from "./bits";
import type { Draft } from "./ToneBox";
import type { Photo } from "./useArt";

const VIEWS = [
  { id: "before", name: "ก่อนปรับ", icon: History },
  { id: "after", name: "หลังปรับ", icon: Contrast },
  { id: "photo", name: "รูปสี", icon: Image },
] as const;
type View = (typeof VIEWS)[number]["id"];
/** ด้านยาวกี่พิกเซล ระหว่างเลื่อนแถบใช้ภาพเร็ว หยุดแล้วคิดใหม่ให้คมเท่าที่ตัววาดใช้ แต่อยู่ในช่วงนี้ */
const QUICK = 800;
const CRISP = [1600, 2400] as const;
/** รูปสีคมเท่าต้นฉบับ แต่ไม่เกินนี้ */
const COLOUR = 4096;
const NEAR = 12;
const FIT = { z: 1, x: 0, y: 0 };

/** แบ่งความสว่างเป็น 64 ช่อง */
const countLight = (rgba: Uint8Array) => {
  const n = Array<number>(64).fill(0);
  for (let i = 0; i < rgba.length; i += 4) n[rgba[i]! >> 2]!++;
  return n;
};

type Tuned = { photo: Photo; recipe: Recipe; small: Pixels; d: Draft; paint: Paint };
/** รูปขาวดำตามที่ปรับ · sharp คือเป็นภาพคมของค่าล่าสุดแล้ว */
function useGrey({ photo, recipe, small, d, paint }: Tuned, before: boolean, onBins: (n: number[]) => void) {
  const [grey, setGrey] = useState<{ img: ImageData; of: unknown } | null>(null);
  const [error, setError] = useState("");
  const sheet = useMemo(() => sheetOf(recipe.paper, photo.bitmap), [recipe.paper, photo]);
  const sizes = useMemo(() => {
    const { bitmap } = photo;
    const [, , w, h] = place(sheet, recipe.crop, bitmap).box;
    const real = Math.max(small.part[2] * bitmap.width, small.part[3] * bitmap.height);
    const long = Math.round(Math.min(CRISP[1], Math.max(w, h, Math.min(CRISP[0], real))));
    return (long > QUICK ? [QUICK, long] : [long]).map((n) => look(bitmap, small.part, n));
  }, [photo, sheet, recipe.crop, small]);

  const order = useMemo(
    () => ({ sizes, sheet, small, recipe, d, paint, before }),
    [sizes, sheet, small, recipe, d, paint, before],
  );
  // คิดทีละรูป ระหว่างคิดอยู่มีค่าใหม่มากี่ครั้งก็คิดแค่ค่าล่าสุด
  const job = useRef({ busy: false, next: null as (() => Promise<void>) | null });
  useEffect(() => {
    const j = job.current;
    const { sizes, sheet, small, recipe, d, paint, before } = order;
    j.next = async () => {
      const now = before ? { color: START.color, tone: FLAT, knobs: START.knobs, fine: undefined } : d;
      const knobs = knobsOf({ ...recipe, ...now }, sheet);
      for (const [i, { data, width, height }] of sizes.entries()) {
        if (i) await new Promise((ok) => setTimeout(ok, 120));
        if (j.next) return; // มีค่าใหม่แล้ว ไม่ต้องทำภาพคมของค่าเก่า
        const strokes = before ? new Uint8Array() : stretch(paint, small, width, height);
        const out = await engine.want(data, [width, height, 0, 0, width, height], knobs, strokes);
        onBins(countLight(out));
        setGrey({ img: new ImageData(new Uint8ClampedArray(out), width), of: i === sizes.length - 1 && order });
      }
    };
    const go = async () => {
      if (j.busy) return;
      j.busy = true;
      while (j.next) {
        const f = j.next;
        j.next = null;
        await f().then(
          () => setError(""),
          (e: Error) => setError(e.message),
        );
      }
      j.busy = false;
    };
    void go();
  }, [order, onBins]);
  return { img: grey?.img, sharp: grey?.of === order, error };
}

type Eye = typeof FIT;
/** ขยายและเลื่อนรูปขนาด w × h ในกรอบ เล็กสุดคือเห็นทั้งรูป เลื่อนได้ไม่เลยขอบรูป */
function useEye(w: number, h: number) {
  const room = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<[number, number]>([400, 400]);
  const [eye, setEye] = useState(FIT);
  const fit = Math.min((size[0] - 32) / w, (size[1] - 32) / h);
  const hold = useCallback(
    ({ z, x, y }: Eye): Eye => {
      // ขอบรูปเข้ามาได้แค่ที่ขอบเคยอยู่ตอนเห็นทั้งรูป ย่อสุดจึงกลับมาตรงกลางเอง และขยายตรงไหนจุดนั้นอยู่ที่เดิม
      const [fx, fy] = [(w * fit * (z - 1)) / 2, (h * fit * (z - 1)) / 2];
      return { z, x: clamp(x, -fx, fx), y: clamp(y, -fy, fy) };
    },
    [w, h, fit],
  );
  const move = (dx: number, dy: number) => setEye((e) => hold({ ...e, x: e.x + dx, y: e.y + dy }));
  /** px py คือจุดที่ให้อยู่ที่เดิม วัดจากกลางกรอบ */
  const zoom = useCallback(
    (by: number, px = 0, py = 0) =>
      setEye((e) => {
        const z = clamp(e.z * by, 1, NEAR);
        const k = z / e.z;
        return hold({ z, x: px - (px - e.x) * k, y: py - (py - e.y) * k });
      }),
    [hold],
  );
  useEffect(() => {
    const el = room.current;
    if (!el) return;
    const o = new ResizeObserver(() => setSize([el.clientWidth, el.clientHeight]));
    o.observe(el);
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const b = el.getBoundingClientRect();
      zoom(Math.exp(-e.deltaY * 0.0016), e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      o.disconnect();
      el.removeEventListener("wheel", wheel);
    };
  }, [zoom]);
  // กรอบเปลี่ยนขนาดแล้ว รูปที่เลื่อนไว้ต้องไม่เลยขอบ
  return { room, eye: hold(eye), k: fit * eye.z, move, zoom, whole: () => setEye(FIT) };
}

type Props = Tuned & {
  /** นับว่าแต่ละความสว่างมีกี่จุดในภาพ */
  onBins: (n: number[]) => void;
  /** รัศมีแปรง 0 คือไม่ได้ใช้แปรง */
  ring: number;
  onStart: () => void;
  onDrag: (a: [number, number], b: [number, number], from: number) => void;
};
export function ToneView({ onBins, ring, onStart, onDrag, ...tuned }: Props) {
  const { small, photo } = tuned;
  const el = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState<View>("after");
  const [mouse, setMouse] = useState<[number, number] | null>(null);
  const brush = useRef<{ at: [number, number]; from: number } | null>(null);
  const hand = useRef<[number, number] | null>(null);
  const grey = useGrey(tuned, view === "before", onBins);
  const { room, eye, k, move, zoom, whole } = useEye(small.w, small.h);

  const colour = useMemo(() => {
    if (view !== "photo") return null;
    const { bitmap } = photo;
    const real = Math.max(small.part[2] * bitmap.width, small.part[3] * bitmap.height);
    return look(bitmap, small.part, Math.min(COLOUR, Math.max(small.w, small.h, Math.round(real))));
  }, [view, photo, small]);
  useEffect(() => {
    const c = el.current;
    const img = colour ?? grey.img;
    if (!c || !img) return;
    [c.width, c.height] = [img.width, img.height];
    c.getContext("2d")?.putImageData(img, 0, 0);
  }, [grey.img, colour]);

  const at = (e: React.PointerEvent): [number, number] => {
    const b = el.current!.getBoundingClientRect();
    return [((e.clientX - b.left) / b.width) * small.w, ((e.clientY - b.top) / b.height) * small.h];
  };
  const drop = () => {
    brush.current = null;
    hand.current = null;
  };
  return (
    <div className="flex h-full min-h-60 min-w-0 flex-col bg-[color-mix(in_oklab,var(--text)_12%,var(--panel))]">
      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4 pt-3 pb-2 min-[2000px]:[zoom:1.4]">
        <Pick
          label={t("ดูรูปแบบไหน")}
          value={view}
          items={VIEWS.map((x) => ({ ...x, name: t(x.name) }))}
          onChange={setView}
        />
        <div className="flex gap-2">
          <button type="button" className="btn px-2" aria-label={t("ขยาย")} onClick={() => zoom(1.5)}>
            <ZoomIn size={18} />
          </button>
          <button type="button" className="btn px-2" aria-label={t("ย่อ")} onClick={() => zoom(1 / 1.5)}>
            <ZoomOut size={18} />
          </button>
          <button type="button" className="btn" onClick={whole}>
            <Maximize size={18} /> {t("เห็นทั้งรูป")}
          </button>
        </div>
        <span className="text-soft max-lg:hidden">{t("หมุนล้อเมาส์เพื่อขยาย ลากเพื่อเลื่อน")}</span>
      </div>
      <div ref={room} data-room className="relative min-h-0 flex-1 overflow-hidden">
        {grey.error && !colour && (
          <p
            role="alert"
            className="absolute inset-x-0 top-3 z-10 mx-auto w-fit max-w-[90%] rounded-lg bg-red-50 px-4 py-2 text-red-800 shadow min-[2000px]:[zoom:1.4]"
          >
            {t("คิดภาพตัวอย่างไม่ได้")} {t(grey.error)}
          </p>
        )}
        <div
          className="absolute top-1/2 left-1/2 shadow-lg"
          style={{
            width: small.w * k,
            height: small.h * k,
            transform: `translate(calc(-50% + ${eye.x}px), calc(-50% + ${eye.y}px))`,
          }}
        >
          <canvas
            ref={el}
            data-tone
            aria-busy={!colour && !grey.sharp}
            aria-label={t("รูปที่กำลังปรับ")}
            className={`block size-full touch-none ${ring ? "cursor-none" : "cursor-grab active:cursor-grabbing"}`}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              if (!ring || e.button === 1) {
                e.preventDefault(); // กดล้อค้าง เบราว์เซอร์จะเลื่อนหน้าเอง
                hand.current = [e.clientX, e.clientY];
                return;
              }
              const p = at(e);
              const [x, y] = p.map(Math.floor) as [number, number];
              const from = clamp(y, 0, small.h - 1) * small.w + clamp(x, 0, small.w - 1);
              brush.current = { at: p, from };
              onStart();
              onDrag(p, p, from);
            }}
            onPointerMove={(e) => {
              const p = at(e);
              setMouse(p);
              if (hand.current) {
                move(e.clientX - hand.current[0], e.clientY - hand.current[1]);
                hand.current = [e.clientX, e.clientY];
              }
              if (!brush.current) return;
              onDrag(brush.current.at, p, brush.current.from);
              brush.current.at = p;
            }}
            onPointerUp={drop}
            onPointerCancel={drop}
            onPointerLeave={() => setMouse(null)}
          />
          {ring > 0 && mouse && (
            <span
              className="pointer-events-none absolute rounded-full border-2 border-white shadow-[0_0_0_1.5px_#000]"
              style={{
                width: ring * 2 * k,
                height: ring * 2 * k,
                left: (mouse[0] - ring) * k,
                top: (mouse[1] - ring) * k,
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
