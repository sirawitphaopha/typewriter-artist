// หน้าปรับสีและแสงเงา ปรับทั้งภาพ ไม่ตัดหรือลบส่วนไหน และมีแปรงไว้ระบายเอง เห็นรูปขาวดำที่จะใช้วาดทันที
import {
  Ban,
  Brush,
  Eraser,
  Moon,
  Palette,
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
import { useEffect, useMemo, useState } from "react";
import { blank, clean, dab, type Dab, pack, type Paint, reopen, shrink } from "../lib/brush";
import { EVEN, FINES, isEven } from "../lib/develop";
import { t } from "../lib/lang";
import { type KnobId, KNOBS, partOf, place, sheetOf } from "../lib/paper";
import { FLAT, type Recipe, START } from "../lib/recipe";
import { Head, Pick, Sheet, Slide } from "./bits";
import { CurveBox } from "./CurveBox";
import { Info } from "./Info";
import { Presets } from "./Presets";
import { sayTone, TintSlides } from "./Tint";
import { ToneView } from "./ToneView";
import type { Photo } from "./useArt";

const RANGES = [
  { id: "dark", name: "ส่วนมืดและเงา", icon: Moon },
  { id: "mid", name: "ส่วนกลาง", icon: SunMedium },
  { id: "light", name: "ส่วนสว่าง", icon: Sun },
] as const;
const WAYS = [
  { id: "none", name: "ไม่ใช้แปรง", icon: Ban },
  { id: "up", name: "สว่างขึ้น", icon: Sun },
  { id: "down", name: "เข้มขึ้น", icon: Moon },
  { id: "off", name: "ลบรอยแปรง", icon: Eraser },
] as const;
const BRUSH = { r: 26, force: 0.35, edge: true };
type Way = Dab["way"] | "none";
/** old คือรอยแปรงที่เก็บไว้ของทั้งรูป ล้างแล้วว่าง */
type Layer = { paint: Paint; old: string };
/** ขั้นที่ย้อนได้ d มีเฉพาะขั้นที่คืนค่าตั้งต้นทั้งหมด ย้อนรอยแปรงธรรมดาต้องไม่พาแถบที่เลื่อนทีหลังกลับไปด้วย */
type Past = { layer: Layer; d?: Draft };
export type Draft = Pick<Recipe, "color" | "tone" | "knobs" | "fine">;
/** แถบของหน้าตาภาพที่อยู่ในหน้านี้ด้วย ที่เหลือเป็นเรื่องเลือกตัวอักษร อยู่แผงซ้ายที่เดียว */
const LIGHT: KnobId[] = ["bright", "contrast"];
const DETAIL: KnobId[] = ["edges", "local", "depth"];
const signed = (v: number) => `${v > 0 ? "+" : ""}${Math.round(v * 100)}`;
type Props = { photo: Photo; recipe: Recipe; onDone: (d: Draft) => void; onClose: () => void };

export function ToneBox({ photo, recipe, onDone, onClose }: Props) {
  const [d, setD] = useState<Draft>({ color: recipe.color, tone: recipe.tone, knobs: recipe.knobs, fine: recipe.fine });
  // เห็นเฉพาะส่วนที่ครอปไว้ กรอบเดียวกับตอนวาด
  const small = useMemo(() => {
    const at = place(sheetOf(recipe.paper, photo.bitmap), recipe.crop, photo.bitmap);
    return shrink(photo.bitmap, partOf(at));
  }, [photo, recipe.paper, recipe.crop]);
  const saved = recipe.tone.paint;
  const [layer, setLayer] = useState<Layer>(() => ({ paint: blank(small), old: saved }));
  const { paint } = layer;
  const [first, setFirst] = useState<Layer>(layer);
  const [past, setPast] = useState<Past[]>([]);
  const [way, setWay] = useState<Way>("none");
  const [brush, setBrush] = useState(BRUSH);
  const [bins, setBins] = useState<number[]>([]);

  useEffect(() => {
    let live = true;
    void reopen(saved, small).then((p) => {
      if (!live) return;
      const l = { paint: p, old: saved };
      setLayer(l);
      setFirst(l);
    });
    return () => {
      live = false;
    };
  }, [saved, small]);

  const mark = (d?: Draft) => setPast((old) => [...old.slice(-19), { layer, d }]);
  const undo = () => {
    const last = past.at(-1);
    if (!last) return;
    setLayer(last.layer);
    if (last.d) setD(last.d);
    setPast(past.slice(0, -1));
  };
  const wipe = (d?: Draft) => {
    mark(d);
    setLayer({ paint: blank(small), old: "" });
  };
  /** ไม่ได้แตะแปรงเลยก็ใช้ของเดิม ภาพจะได้ไม่ถูกนับว่าเปลี่ยน */
  const done = async () => {
    const painted = layer === first ? saved : await pack(paint, small, layer.old);
    onDone({ ...d, tone: { ...tone, paint: painted } });
  };
  /** รอยที่ระบายรอบนี้และยังไม่ได้ใช้วาด */
  const painted = () => layer !== first && !(clean(paint) && clean(first.paint) && layer.old === first.old);
  const [asking, setAsking] = useState(false);
  const leave = () => (painted() ? setAsking(true) : onClose());
  /** Esc ครั้งแรกวางแปรงก่อน ครั้งต่อไปค่อยปิดหน้าต่าง */
  const back = () => (way === "none" ? leave() : setWay("none"));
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
    !layer.old &&
    clean(paint) &&
    isEven(fine) &&
    KNOBS.every((k) => knobs[k.id] === START.knobs[k.id]) &&
    RANGES.every((x) => tone[x.id] === 0.5) &&
    JSON.stringify(d.color) === JSON.stringify(START.color);
  return (
    <Sheet title={t("ปรับสีและแสงเงา")} wide="full" onClose={leave} onEsc={back}>
      <div className="grid h-[86dvh] min-h-0 grid-cols-[minmax(0,1fr)_400px] max-md:grid-cols-1 min-[2000px]:grid-cols-[minmax(0,1fr)_560px]">
        <ToneView
          {...{ small, photo, recipe, d, paint }}
          onBins={setBins}
          ring={way === "none" ? 0 : brush.r}
          onStart={() => way !== "none" && mark()}
          onDrag={(a, b, from) => {
            if (way === "none") return;
            setLayer((l) => {
              const next = l.paint.slice();
              dab(small, next, a, b, from, { ...brush, way });
              return { ...l, paint: next };
            });
          }}
        />
        <div className="flex min-h-0 flex-col border-l border-line min-[2000px]:[zoom:1.4]">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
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
                  <p className="text-soft">{t("ระหว่างใช้แปรง กดล้อเมาส์ค้างแล้วลาก รูปจะเลื่อน")}</p>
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
                  title={past.length ? undefined : t("ยังไม่มีอะไรให้ย้อน")}
                  onClick={undo}
                >
                  <Undo2 size={18} /> {t("ย้อนหนึ่งขั้น")}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={clean(paint)}
                  title={clean(paint) ? t("ยังไม่ได้ระบาย") : undefined}
                  onClick={() => wipe()}
                >
                  <Trash2 size={18} /> {t("ล้างที่ระบาย")}
                </button>
              </div>
            </section>
          </div>
          <div className="space-y-1.5 border-t border-line p-4">
            <button type="button" className="btn-main w-full" onClick={() => void done()}>
              <PenLine size={18} /> {t("วาดตามที่ปรับ")}
            </button>
            <button
              type="button"
              className="btn w-full"
              disabled={plain}
              title={plain ? t("ยังไม่ได้ปรับอะไร") : undefined}
              onClick={() => {
                wipe(d);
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
      {asking && (
        <Sheet title={t("รอยแปรงยังไม่ได้ใช้วาด")} onClose={() => setAsking(false)}>
          <div className="space-y-4 p-5 min-[2000px]:[zoom:1.4]">
            <p>{t("ปิดตอนนี้ รอยแปรงที่เพิ่งระบายจะหายไปเลย")}</p>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="btn text-red-700" onClick={onClose}>
                <Trash2 size={18} /> {t("ทิ้งรอยแปรงแล้วปิด")}
              </button>
              <button type="button" className="btn-main" data-first onClick={() => setAsking(false)}>
                <Brush size={18} /> {t("กลับไประบายต่อ")}
              </button>
            </div>
          </div>
        </Sheet>
      )}
    </Sheet>
  );
}
