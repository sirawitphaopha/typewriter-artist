// หน้าปรับสีและแสงเงา ปรับทั้งภาพ ไม่ตัดหรือลบส่วนไหน และมีแปรงไว้ระบายเอง เห็นรูปขาวดำที่จะใช้วาดทันที
import {
  Ban,
  Brush,
  Contrast,
  Eraser,
  Image,
  Moon,
  Palette,
  History,
  ScanLine,
  Sparkles,
  Spline,
  PenLine,
  RotateCcw,
  Sun,
  SunMedium,
  SunMoon,
  Trash2,
  Undo2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { engine } from "../engine/client";
import { blank, clean, dab, type Dab, pack, type Paint, type Pixels, reopen, shrink } from "../lib/brush";
import { EVEN, FINES, isEven } from "../lib/develop";
import { t } from "../lib/lang";
import { type KnobId, KNOBS, sheetOf } from "../lib/paper";
import { FLAT, knobsOf, type Recipe, START } from "../lib/recipe";
import { Head, Pick, Sheet, Slide } from "./bits";
import { CurveBox } from "./CurveBox";
import { Info } from "./Info";
import { Presets } from "./Presets";
import { sayTone, TintSlides } from "./Tint";
import type { Photo } from "./useArt";

const RANGES = [
  { id: "dark", name: "ส่วนมืดและเงา", icon: Moon },
  { id: "mid", name: "ส่วนกลาง", icon: SunMedium },
  { id: "light", name: "ส่วนสว่าง", icon: Sun },
] as const;
const VIEWS = [
  { id: "grey", name: "ขาวดำที่จะวาด", icon: Contrast },
  { id: "before", name: "ก่อนปรับ", icon: History },
  { id: "photo", name: "รูปสี", icon: Image },
] as const;
const WAYS = [
  { id: "none", name: "ไม่ใช้แปรง", icon: Ban },
  { id: "up", name: "สว่างขึ้น", icon: Sun },
  { id: "down", name: "เข้มขึ้น", icon: Moon },
  { id: "off", name: "ลบรอยแปรง", icon: Eraser },
] as const;
const BRUSH = { r: 26, force: 0.35, edge: true };
type Way = Dab["way"] | "none";
type View = (typeof VIEWS)[number]["id"];
type Draft = Pick<Recipe, "color" | "tone" | "knobs" | "fine">;
/** แถบของหน้าตาภาพที่อยู่ในหน้านี้ด้วย ที่เหลือเป็นเรื่องเลือกตัวอักษร อยู่แผงซ้ายที่เดียว */
const LIGHT: KnobId[] = ["bright", "contrast"];
const DETAIL: KnobId[] = ["edges", "local", "depth"];
const signed = (v: number) => `${v > 0 ? "+" : ""}${Math.round(v * 100)}`;
type Props = { photo: Photo; recipe: Recipe; onDone: (d: Draft) => void; onClose: () => void };

export function ToneBox({ photo, recipe, onDone, onClose }: Props) {
  const [d, setD] = useState<Draft>({ color: recipe.color, tone: recipe.tone, knobs: recipe.knobs, fine: recipe.fine });
  const small = useMemo(() => shrink(photo.bitmap), [photo]);
  const [paint, setPaint] = useState<Paint>(() => blank(small));
  const [past, setPast] = useState<Paint[]>([]);
  const [way, setWay] = useState<Way>("none");
  const [brush, setBrush] = useState(BRUSH);
  const [view, setView] = useState<View>("grey");
  const [bins, setBins] = useState<number[]>([]);

  const saved = recipe.tone.paint;
  useEffect(() => {
    let live = true;
    void reopen(saved, small).then((p) => live && setPaint(p));
    return () => {
      live = false;
    };
  }, [saved, small]);

  const mark = () => setPast((old) => [...old.slice(-19), paint]);
  const undo = () => {
    const last = past.at(-1);
    if (!last) return;
    setPaint(last);
    setPast(past.slice(0, -1));
  };
  const wipe = () => {
    mark();
    setPaint(blank(small));
  };
  const { tone, knobs, fine = EVEN } = d;
  const nudge = (v: Partial<typeof fine>) => setD((o) => ({ ...o, fine: { ...(o.fine ?? EVEN), ...v } }));
  const knobSlides = (ids: KnobId[]) =>
    KNOBS.filter((k) => ids.includes(k.id)).map((k) => (
      <Slide
        key={k.id}
        name={t(k.name)}
        tip={k.id}
        value={knobs[k.id]}
        home={START.knobs[k.id]}
        onChange={(v) => setD((o) => ({ ...o, knobs: { ...o.knobs, [k.id]: v } }))}
      />
    ));
  const fineSlides = (part: (typeof FINES)[number]["part"]) =>
    FINES.filter((x) => x.part === part).map((x) => (
      <Slide
        key={x.id}
        name={t(x.name)}
        tip={x.id}
        value={fine[x.id]}
        min={x.min}
        home={0}
        show={signed(fine[x.id])}
        onChange={(v) => nudge({ [x.id]: v })}
      />
    ));
  const plain =
    clean(paint) &&
    isEven(fine) &&
    KNOBS.every((k) => knobs[k.id] === START.knobs[k.id]) &&
    RANGES.every((x) => tone[x.id] === 0.5) &&
    JSON.stringify(d.color) === JSON.stringify(START.color);
  return (
    <Sheet title={t("ปรับสีและแสงเงา")} wide="full" onClose={onClose}>
      <div className="grid h-[86dvh] min-h-0 grid-cols-[minmax(0,1fr)_400px] max-md:grid-cols-1 min-[2000px]:grid-cols-[minmax(0,1fr)_560px]">
        <Canvas
          {...{ small, photo, recipe, d, paint, view }}
          onBins={setBins}
          ring={way === "none" ? 0 : brush.r}
          onStart={() => way !== "none" && mark()}
          onDrag={(a, b, from) => {
            if (way === "none") return;
            setPaint((old) => {
              const next = old.slice();
              dab(small, next, a, b, from, { ...brush, way });
              return next;
            });
          }}
        />
        <div className="flex min-h-0 flex-col border-l border-line min-[2000px]:[zoom:1.4]">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
            <Pick
              label={t("ดูรูปแบบไหน")}
              value={view}
              items={VIEWS.map((x) => ({ ...x, name: t(x.name) }))}
              onChange={setView}
            />
            <Presets value={d} set={(v) => setD((o) => ({ ...o, ...v, color: { ...o.color, ...v.color } }))} />
            <p className="text-soft">{t("ดับเบิลคลิกที่แถบไหน แถบนั้นกลับไปค่าตั้งต้น")}</p>
            <section className="space-y-2.5">
              <h3>
                <Head icon={SunMoon}>{t("แสงเงาทั้งภาพ")}</Head>
              </h3>
              {knobSlides(LIGHT)}
              {RANGES.map((x) => (
                <Slide
                  key={x.id}
                  name={t(x.name)}
                  icon={x.icon}
                  tip={x.id}
                  value={tone[x.id]}
                  show={sayTone(tone[x.id])}
                  home={0.5}
                  onChange={(v) => setD((o) => ({ ...o, tone: { ...o.tone, [x.id]: v } }))}
                />
              ))}
              {fineSlides("light")}
            </section>
            <section className="space-y-2.5">
              <div className="flex items-center gap-1.5">
                <h3>
                  <Head icon={Spline}>Tone Curve</Head>
                </h3>
                <Info id="curve" />
              </div>
              <CurveBox points={fine.curve} bins={bins} set={(curve) => nudge({ curve })} />
            </section>
            <section className="space-y-2.5">
              <div className="flex items-center gap-1.5">
                <h3>
                  <Head icon={Palette}>{t("ปรับสี")}</Head>
                </h3>
                <Info id="mix" />
              </div>
              <p className="text-soft">{t("ฉากหลังหรือเสื้อเป็นสีไหน เลื่อนสีนั้น ขวาจางลง ซ้ายเข้มขึ้น ดำ เทา ขาวไม่เปลี่ยน")}</p>
              <TintSlides value={d} set={(v) => setD((o) => ({ ...o, ...v }))} />
            </section>
            <section className="space-y-2.5">
              <h3>
                <Head icon={Sparkles}>{t("รายละเอียด")}</Head>
              </h3>
              {fineSlides("detail")}
              {knobSlides(DETAIL)}
            </section>
            <section className="space-y-2.5">
              <h3>
                <Head icon={ScanLine}>{t("รอบภาพ")}</Head>
              </h3>
              {fineSlides("rim")}
            </section>
            <section className="space-y-2.5">
              <h3>
                <Head icon={Brush}>{t("ระบายเองเฉพาะจุด")}</Head>
              </h3>
              <Pick
                pairs
                label={t("แปรงทำอะไร")}
                value={way}
                items={WAYS.map((x) => ({ ...x, name: t(x.name) }))}
                onChange={setWay}
              />
              {way !== "none" && (
                <>
                  <p className="text-soft">{t("ลากบนรูปเพื่อระบาย ลากซ้ำที่เดิมแล้วแรงขึ้น")}</p>
                  <Slide
                    name={t("ขนาดแปรง")}
                    value={brush.r}
                    min={3}
                    max={120}
                    home={BRUSH.r}
                    step={1}
                    show={`${Math.round((brush.r * 200) / Math.max(small.w, small.h))}%`}
                    onChange={(v) => setBrush({ ...brush, r: v })}
                  />
                  <Slide
                    name={t("ความแรง")}
                    value={brush.force}
                    min={0.05}
                    home={BRUSH.force}
                    onChange={(force) => setBrush({ ...brush, force })}
                  />
                  <label className="flex cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      className="size-4 accent-accent"
                      checked={brush.edge}
                      onChange={(e) => setBrush({ ...brush, edge: e.target.checked })}
                    />
                    {t("ระบายเฉพาะสีที่ใกล้กับจุดเริ่มลาก")}
                  </label>
                </>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  className="btn"
                  disabled={past.length === 0}
                  title={past.length ? undefined : t("ยังไม่ได้ระบาย")}
                  onClick={undo}
                >
                  <Undo2 size={18} /> {t("ย้อนหนึ่งขั้น")}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={clean(paint)}
                  title={clean(paint) ? t("ยังไม่ได้ระบาย") : undefined}
                  onClick={wipe}
                >
                  <Trash2 size={18} /> {t("ล้างที่ระบาย")}
                </button>
              </div>
            </section>
          </div>
          <div className="space-y-1.5 border-t border-line p-4">
            <button
              type="button"
              className="btn-main w-full"
              onClick={() => onDone({ ...d, tone: { ...tone, paint: pack(paint, small.w, small.h) } })}
            >
              <PenLine size={18} /> {t("วาดตามที่ปรับ")}
            </button>
            <button
              type="button"
              className="btn w-full"
              disabled={plain}
              title={plain ? t("ยังไม่ได้ปรับอะไร") : undefined}
              onClick={() => {
                wipe();
                setD({
                  color: START.color,
                  tone: FLAT,
                  knobs: START.knobs,
                  fine: undefined,
                });
              }}
            >
              <RotateCcw size={18} /> {t("คืนค่าตั้งต้นทั้งหมด")}
            </button>
          </div>
        </div>
      </div>
    </Sheet>
  );
}

/** แบ่งความสว่างเป็น 64 ช่อง */
const countLight = (rgba: Uint8Array) => {
  const n = Array<number>(64).fill(0);
  for (let i = 0; i < rgba.length; i += 4) n[rgba[i]! >> 2]!++;
  return n;
};

type CanvasProps = {
  small: Pixels;
  photo: Photo;
  recipe: Recipe;
  d: Draft;
  paint: Paint;
  view: View;
  /** นับว่าแต่ละความสว่างมีกี่จุดในภาพ */
  onBins: (n: number[]) => void;
  /** รัศมีแปรง 0 คือไม่ได้ใช้แปรง */
  ring: number;
  onStart: () => void;
  onDrag: (a: [number, number], b: [number, number], from: number) => void;
};
function Canvas({ small, photo, recipe, d, paint, view, onBins, ring, onStart, onDrag }: CanvasProps) {
  const room = useRef<HTMLDivElement>(null);
  const el = useRef<HTMLCanvasElement>(null);
  const [k, setK] = useState(1);
  const [grey, setGrey] = useState<ImageData | null>(null);
  const [mouse, setMouse] = useState<[number, number] | null>(null);
  const drag = useRef<{ at: [number, number]; from: number } | null>(null);

  useEffect(() => {
    const box = room.current;
    if (!box) return;
    const o = new ResizeObserver(() =>
      setK(Math.min((box.clientWidth - 32) / small.w, (box.clientHeight - 32) / small.h)),
    );
    o.observe(box);
    return () => o.disconnect();
  }, [small]);

  // คิดทีละรูป ระหว่างคิดอยู่มีค่าใหม่มากี่ครั้งก็คิดแค่ค่าล่าสุด
  const job = useRef({ busy: false, next: null as (() => Promise<void>) | null });
  useEffect(() => {
    const before = view === "before";
    const run = async () => {
      const now = before ? { color: START.color, tone: FLAT, knobs: START.knobs, fine: undefined } : d;
      const knobs = knobsOf({ ...recipe, ...now }, sheetOf(recipe.paper, photo.bitmap));
      const out = await engine.want(
        small.rgba,
        [small.w, small.h, 0, 0, small.w, small.h],
        knobs,
        before ? new Uint8Array() : new Uint8Array(paint),
      );
      onBins(countLight(out));
      setGrey(new ImageData(new Uint8ClampedArray(out), small.w));
    };
    const j = job.current;
    j.next = run;
    const go = async () => {
      if (j.busy) return;
      j.busy = true;
      while (j.next) {
        const f = j.next;
        j.next = null;
        await f().catch(() => undefined);
      }
      j.busy = false;
    };
    void go();
  }, [small, photo, recipe, d, paint, view, onBins]);

  useEffect(() => {
    const c = el.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx || !grey) return;
    [c.width, c.height] = [small.w, small.h];
    const img =
      view === "photo" ? new ImageData(small.rgba.slice(), small.w) : new ImageData(grey.data.slice(), small.w);
    ctx.putImageData(img, 0, 0);
  }, [grey, view, small]);

  const at = (e: React.PointerEvent): [number, number] => {
    const b = el.current!.getBoundingClientRect();
    return [((e.clientX - b.left) / b.width) * small.w, ((e.clientY - b.top) / b.height) * small.h];
  };
  return (
    <div
      ref={room}
      className="relative grid h-full min-h-60 place-items-center overflow-hidden bg-[color-mix(in_oklab,var(--text)_12%,var(--panel))]"
    >
      <canvas
        ref={el}
        data-tone
        aria-label={t("รูปที่กำลังปรับ")}
        className={`touch-none shadow-lg ${ring ? "cursor-none" : ""}`}
        style={{ width: small.w * k, height: small.h * k }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          const p = at(e);
          const [x, y] = p.map(Math.floor) as [number, number];
          const from = Math.min(small.h - 1, Math.max(0, y)) * small.w + Math.min(small.w - 1, Math.max(0, x));
          drag.current = { at: p, from };
          onStart();
          onDrag(p, p, from);
        }}
        onPointerMove={(e) => {
          const p = at(e);
          setMouse(p);
          if (!drag.current) return;
          onDrag(drag.current.at, p, drag.current.from);
          drag.current.at = p;
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onPointerLeave={() => setMouse(null)}
      />
      {ring > 0 && mouse && (
        <span
          className="pointer-events-none absolute rounded-full border-2 border-white shadow-[0_0_0_1.5px_#000]"
          style={{
            width: ring * 2 * k,
            height: ring * 2 * k,
            left: `calc(50% + ${(mouse[0] - small.w / 2 - ring) * k}px)`,
            top: `calc(50% + ${(mouse[1] - small.h / 2 - ring) * k}px)`,
          }}
        />
      )}
    </div>
  );
}
