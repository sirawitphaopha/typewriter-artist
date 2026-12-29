// หน้าเครื่องพิมพ์ดีด เวทีสามมิติกับแถบควบคุมการพิมพ์
import {
  ArrowDownToDot,
  ArrowDownWideNarrow,
  CircleHelp,
  Cog,
  FastForward,
  Keyboard,
  Layers,
  Pause,
  PencilLine,
  Play,
  RotateCcw,
  SkipForward,
  type LucideIcon,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { engine } from "../engine/client";
import { FINE, type Glyphs } from "../lib/ink";
import type { Tones } from "../lib/keep";
import { lang, t } from "../lib/lang";
import { CELL, type Sheet } from "../lib/paper";
import type { Note } from "../scene/hands";
import { loadModel, type Model } from "../scene/model";
import type { Hover } from "../scene/pick";
import { span } from "../lib/span";
import type { Noise } from "../scene/sound";
import { Stage } from "../scene/stage";
import type { Eye, Shot } from "../scene/view";
import { Pick, Slide } from "./bits";
import { FreeBar } from "./FreeBar";
import { HowTo, Tip } from "./HowTo";
import type { Art } from "./useArt";
import { useCalm } from "./useCalm";
import { keepPage, pageNow, useFree } from "./useFree";
import { useMoulds } from "./useMoulds";

const WAYS = [
  { id: "main", name: "ส่วนหลักก่อน แล้วลงเข้ม", icon: Layers },
  { id: "down", name: "บนลงล่าง", icon: ArrowDownWideNarrow },
] as const;
const SHOTS: { id: Shot; name: string; icon: LucideIcon }[] = [
  { id: "whole", name: "ทั้งเครื่อง", icon: Keyboard },
  { id: "near", name: "ใกล้หัวพิมพ์", icon: ZoomIn },
  { id: "top", name: "มองจากบน", icon: ArrowDownToDot },
  { id: "gear", name: "ดูกลไก", icon: Cog },
];
const speedOf = (v: number) => Math.round(4 * 1500 ** v); // 4 ถึง 6,000 ครั้งต่อวินาที
const vOf = (speed: number) => Math.log(speed / 4) / Math.log(1500);

const left = (n: number, speed: number) => span(Math.ceil(n / speed));

const NO_3D = "เครื่องนี้แสดงภาพสามมิติไม่ได้ ดูภาพที่วาดได้ที่แท็บภาพที่พิมพ์";
let able: boolean | undefined;
const canShow3d = () => (able ??= !!new OffscreenCanvas(1, 1).getContext("webgl2"));

type Kept = { eye: Eye | null; art: Art | null; at: number };
/** จำว่าภาพนี้พิมพ์ถึงไหน ก่อนเปลี่ยนไปพิมพ์เอง */
function remember(k: Kept, s: Stage, art: Art | null) {
  if (!s.hands && art) [k.art, k.at] = [art, s.at];
}

type Props = {
  art: Art | null;
  count: number;
  blank: Sheet;
  /** กระดาษตอนพิมพ์เอง ขนาดตัวต้องเป็นขนาดที่มีเครื่องจริง */
  own: Sheet;
  glyphs: Glyphs;
  tones: Tones;
  noise: Noise;
  setNoise: (n: Noise) => void;
  hidden: boolean;
  /** กำลังวาดภาพใหม่ หรือมีหน้าต่างเปิดทับอยู่ เครื่องพักไว้ก่อน */
  rest: boolean;
  /** เปิดงานเก่าเสร็จแล้ว */
  ready: boolean;
};
export function Typing({ art, count, blank, own, glyphs: drawn, tones, noise, setNoise, hidden, rest, ready }: Props) {
  const host = useRef<HTMLDivElement>(null);
  /** ลากแถบความเหมือนอยู่ รอมือหยุดก่อนค่อยเรียงรายการพิมพ์ใหม่ */
  const lag = useCalm(
    useMemo(() => ({ art, count }), [art, count]),
    80,
  );
  const steady = lag.art === art ? lag.count : count;
  const stage = useRef<Stage | null>(null);
  const shown = useRef<Art | null>(null);
  const [error, setError] = useState(() => (canShow3d() ? "" : NO_3D));
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [way, setWay] = useState<"main" | "down">("main");
  const [pace, setPace] = useState<number | null>(null);
  const [model, setModel] = useState<Model | null>(null);
  const [note, setNote] = useState<Note>("");
  const [hover, setHover] = useState<Hover>(null);
  const [thai, setThai] = useState(() => lang() === "th");
  const [help, setHelp] = useState(false);
  /** พิมพ์เองไม่สำเร็จ แต่เครื่องยังใช้ได้ */
  const [trouble, setTrouble] = useState("");
  /** กล้องกับภาพที่พิมพ์ค้าง ก่อนสร้างเวทีใหม่ */
  const kept = useRef<Kept>({ eye: null, art: null, at: 0 });
  /** เรียงลำดับการพิมพ์ของภาพนี้ไม่ได้ พิมพ์เองยังได้ ภาพถัดไปเรียงได้แล้วหายเอง */
  const [snag, setSnag] = useState("");
  const said = trouble || snag;
  const { free, open, close, renew, sit } = useFree(
    stage,
    !error && !hidden && !rest,
    !!model,
    own,
    setTrouble,
    useCallback(() => setNote(""), []),
  );
  const glyphs = free?.glyphs ?? drawn;
  const sound = noise.on;
  const usual = Math.max(4, Math.round(count / 120)); // จบในราวสองนาที
  const speed = pace ?? usual;

  const first = useRef(tones);
  useEffect(() => {
    if (canShow3d()) loadModel().then(setModel, (e: Error) => setError(`${t("เปิดเครื่องพิมพ์ดีดไม่ได้")} ${t(e.message)}`));
  }, []);
  useEffect(() => {
    if (!host.current || !model) return;
    const s = new Stage(host.current, model, glyphs, first.current);
    stage.current = s;
    s.onNote = setNote;
    s.onHover = setHover;
    s.onStep = (n) => {
      setAt(n);
      setPlaying(s.playing);
    };
    (window as unknown as { __stage?: Stage }).__stage = s; // ช่องให้ตัวตรวจอ่านสถานะ
    const keep = kept.current;
    return () => {
      keep.eye = s.eye;
      remember(keep, s, shown.current);
      s.free();
      stage.current = null;
      shown.current = null;
    };
  }, [glyphs, model]);

  // พิมพ์เอง ใส่กระดาษของคนพิมพ์แทนภาพ ภาพเดิมจำไว้ว่าพิมพ์ถึงไหน
  const begin = useRef(open);
  useEffect(() => {
    begin.current = open;
  }, [open]);
  useEffect(() => {
    const s = stage.current;
    if (!s) return;
    s.onTouch = (move) => void begin.current({ move });
    const { eye } = kept.current;
    if (eye) s.eye = eye;
    kept.current.eye = null;
    if (!free) return;
    remember(kept.current, s, shown.current);
    sit(s, free);
  }, [free, sit, model, glyphs]);
  // วาดภาพใหม่เสร็จ เครื่องกลับไปพิมพ์ภาพนั้น งานเก่าที่เพิ่งเปิดเสร็จไม่นับ คนใช้อาจเริ่มพิมพ์เองไปแล้ว
  const settled = useRef(ready);
  useEffect(() => {
    if (settled.current) close();
  }, [art, close]);
  useEffect(() => {
    settled.current = ready;
  }, [ready]);
  // เก็บแผ่นที่พิมพ์ค้างไว้ เปิดเว็บใหม่พิมพ์ต่อได้
  useEffect(() => {
    if (!free) return;
    let stored = pageNow();
    // ตัวที่เคาะไว้ก่อนเครื่องพร้อมถูกพิมพ์ไปแล้วตรงนี้ ต้องเทียบกับของในเครื่อง ไม่ใช่ถือว่าเก็บแล้ว
    let saved = JSON.stringify(free.desk.page) === stored ? free.desk.mark : "";
    const save = () => {
      const { mark } = free.desk;
      if (mark === saved) return;
      saved = mark; // เก็บไม่ได้ก็รอจนขยับอีกครั้งค่อยลองใหม่ ไม่เตือนซ้ำทุกครึ่งวินาที
      if (!keepPage(free)) setTrouble("เบราว์เซอร์เก็บแผ่นนี้ไว้ไม่ได้ เก็บเป็นรูปไว้ก่อนปิดหน้า");
      stored = pageNow();
    };
    const id = setInterval(save, 400);
    addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", save);
    return () => {
      clearInterval(id);
      removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", save);
      if (pageNow() === stored) save(); // อีกแท็บเขียนแผ่นใหม่กว่ามาแล้ว ห้ามเอาของแท็บนี้ทับ
    };
  }, [free]);
  useEffect(() => {
    if (stage.current?.hands) stage.current.hands.thai = thai;
  }, [thai, free]);
  const start = () => {
    void open();
  };
  const moulds = useMoulds(glyphs, tones.kind, FINE);
  useEffect(() => {
    if (!hidden) stage.current?.paint(tones, moulds);
  }, [tones, moulds, glyphs, model, hidden]);
  useEffect(() => {
    if (stage.current) stage.current.speed = speed;
  }, [speed, glyphs, model]);
  useEffect(() => {
    if (stage.current) stage.current.asleep = rest || hidden;
  }, [rest, hidden, glyphs, model]);

  const real = !!art?.recipe.real;
  const size = blank.mm.join();
  useEffect(() => {
    if (free) return;
    if (stage.current) stage.current.hands = null;
    if (!art) stage.current?.load({ raw: new Uint16Array(), order: new Uint32Array(), sheet: blank });
    // กระดาษเปล่าเปลี่ยนเมื่อขนาดเปลี่ยนเท่านั้น
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [art, size, glyphs, model, free]);

  useEffect(() => {
    if (!art || free) return;
    let live = true;
    const raw = art.raw.slice(0, steady * 4);
    engine
      .order(raw, CELL, real ? art.sheet.lineExact : art.sheet.line, real ? "real" : way)
      .then((order) => {
        const s = stage.current;
        if (!live || !s) return;
        setSnag("");
        const old = kept.current.art === art ? kept.current.at : -1;
        kept.current.art = null;
        const fresh = shown.current !== art && old < 0;
        if (fresh) s.at = 0;
        else if (old >= 0) s.at = old;
        shown.current = art;
        s.load({ raw, order, sheet: art.sheet, real });
        if (fresh) s.playing = true;
        s.onStep(s.at);
      })
      .catch((e: Error) => live && setSnag(e.message));
    return () => {
      live = false;
    };
  }, [art, steady, way, glyphs, real, model, free]);

  const play = (on: boolean) => {
    const s = stage.current;
    if (!s || !art) return;
    if (on && s.at >= count) s.seek(0);
    s.playing = on;
    setPlaying(on);
  };
  const off = !art;

  return (
    <div className={`h-full flex-col ${hidden ? "hidden" : "flex"}`}>
      <div className="relative min-h-0 flex-1">
        <div ref={host} data-stage className="absolute inset-0 cursor-grab active:cursor-grabbing" />
        {hover && <Tip hover={hover} thai={thai} />}
        <div className="absolute top-3 left-3 flex gap-2">
          <button type="button" className="btn" aria-pressed={!!free} disabled={!model} onClick={free ? close : start}>
            <PencilLine size={17} /> {t("พิมพ์เอง")}
          </button>
          <button type="button" className="btn" onClick={() => setHelp(true)}>
            <CircleHelp size={17} /> {t("วิธีใช้")}
          </button>
        </div>
        <div data-shots className="absolute top-3 right-3">
          <div role="group" aria-label={t("มุมกล้อง")} className="flex gap-2">
            {SHOTS.map((s) => (
              <button key={s.id} type="button" className="btn" onClick={() => stage.current?.look(s.id)}>
                <s.icon size={17} /> {t(s.name)}
              </button>
            ))}
          </div>
        </div>
        {said && (
          <p
            role="alert"
            className="absolute inset-x-0 bottom-3 mx-auto flex w-fit items-center gap-2 rounded-lg bg-red-50 px-4 py-2 text-red-800 shadow"
          >
            {snag && !trouble && t("เรียงลำดับการพิมพ์ภาพนี้ไม่ได้")} {t(said)}
            <button
              type="button"
              className="cursor-pointer rounded p-1 hover:bg-red-100"
              aria-label={t("ปิดข้อความนี้")}
              onClick={() => {
                setTrouble("");
                setSnag("");
              }}
            >
              <X size={16} />
            </button>
          </p>
        )}
        {!model && !error && (
          <p role="status" className="absolute inset-0 grid animate-pulse place-items-center text-soft">
            {t("กำลังประกอบเครื่องพิมพ์ดีด")}
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="absolute inset-x-0 top-1/2 mx-auto w-fit max-w-[90%] rounded-lg bg-red-50 px-4 py-2 text-red-800"
          >
            {t(error)}
          </p>
        )}
      </div>
      {help && <HowTo onClose={() => setHelp(false)} />}
      {free ? (
        <FreeBar
          {...{ free, tones, note, thai, setThai, sound }}
          key={free.desk.sheet.w}
          count={at}
          setSound={(on) => setNoise({ ...noise, on })}
          onGap={(lines) => stage.current?.act({ do: "gap", lines })}
          onNew={() => {
            setNote("");
            renew();
          }}
          onClose={close}
          onFail={setTrouble}
        />
      ) : (
        <div
          data-play
          className="grid grid-cols-[auto_1fr_auto] items-center gap-x-5 gap-y-2 border-t border-line bg-panel px-4 py-3"
        >
          <div className="flex gap-2">
            <button type="button" className="btn-main w-28" disabled={off} onClick={() => play(!playing)}>
              {playing ? <Pause size={18} /> : <Play size={18} />} {playing ? t("หยุด") : t("พิมพ์")}
            </button>
            <button
              type="button"
              className="btn px-2"
              aria-label={t("เริ่มพิมพ์ใหม่ตั้งแต่ต้น")}
              title={t("เริ่มใหม่ตั้งแต่ต้น")}
              disabled={off}
              onClick={() => stage.current?.seek(0)}
            >
              <RotateCcw size={18} />
            </button>
            <button
              type="button"
              className="btn"
              title={off ? t("วาดภาพก่อน") : at >= count ? t("พิมพ์ครบแล้ว") : t("ข้ามไปดูภาพเสร็จ")}
              disabled={off || at >= count}
              onClick={() => stage.current?.seek(count)}
            >
              <SkipForward size={18} /> {t("เสร็จเลย")}
            </button>
            <button
              type="button"
              className="btn px-2"
              aria-label={t("เสียงพิมพ์ดีด")}
              aria-pressed={sound}
              title={sound ? t("ปิดเสียง") : t("เปิดเสียง")}
              onClick={() => setNoise({ ...noise, on: !sound })}
            >
              {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
          </div>
          <Slide
            name={t("พิมพ์ไปแล้ว")}
            value={at}
            max={Math.max(1, count)}
            step={1}
            disabled={off}
            show={off ? t("ยังไม่มีภาพ") : t("{at} จาก {n} ครั้ง", { at: at.toLocaleString(), n: count.toLocaleString() })}
            onChange={(v) => stage.current?.seek(v)}
          />
          <div className="w-72">
            <Slide
              name={t("ความเร็ว")}
              icon={FastForward}
              value={vOf(speed)}
              step={0.005}
              home={vOf(usual)}
              disabled={off}
              show={off ? "" : t("{n} ครั้งต่อวินาที", { n: speed.toLocaleString() })}
              onChange={(v) => setPace(speedOf(v))}
            />
          </div>
          <div className="col-span-3 flex flex-wrap items-center justify-between gap-2">
            {real ? (
              <span className="text-soft">{t("ไล่ตามใบคำสั่ง ตั้งกระดาษสี่รอบ รอบละบนลงล่าง")}</span>
            ) : (
              <Pick
                label={t("ลำดับการพิมพ์")}
                value={way}
                items={WAYS.map((x) => ({ ...x, name: t(x.name) }))}
                onChange={setWay}
              />
            )}
            <span className="text-soft tabular-nums">
              {off ? "" : at >= count ? t("พิมพ์เสร็จแล้ว") : t("เหลืออีกราว {time}", { time: left(count - at, speed) })}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
