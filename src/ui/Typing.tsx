// หน้าเครื่องพิมพ์ดีด เวทีสามมิติกับแถบควบคุมการพิมพ์
import {
  ArrowDownToDot,
  ArrowDownWideNarrow,
  Cog,
  Gauge,
  Keyboard,
  Layers,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  type LucideIcon,
  Volume2,
  VolumeX,
  ZoomIn,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { engine } from "../engine/client";
import { FINE, type Glyphs } from "../lib/ink";
import type { Tones } from "../lib/keep";
import { t } from "../lib/lang";
import { CELL, type Sheet } from "../lib/paper";
import { loadModel, type Model } from "../scene/model";
import type { Noise } from "../scene/sound";
import { Stage } from "../scene/stage";
import type { Shot } from "../scene/view";
import { Pick, Slide } from "./bits";
import type { Art } from "./useArt";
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

function left(n: number, speed: number) {
  const s = Math.ceil(n / speed);
  return s >= 3600
    ? t("{h} ชั่วโมง {m} นาที", { h: Math.floor(s / 3600), m: Math.floor((s % 3600) / 60) })
    : s >= 60
      ? t("{m} นาที {s} วินาที", { m: Math.floor(s / 60), s: s % 60 })
      : t("{s} วินาที", { s });
}

const NO_3D = "เครื่องนี้แสดงภาพสามมิติไม่ได้ ดูภาพที่วาดได้ที่แท็บภาพที่พิมพ์";
let able: boolean | undefined;
const canShow3d = () => (able ??= !!new OffscreenCanvas(1, 1).getContext("webgl2"));

type Props = {
  art: Art | null;
  count: number;
  blank: Sheet;
  glyphs: Glyphs;
  tones: Tones;
  noise: Noise;
  setNoise: (n: Noise) => void;
  hidden: boolean;
};
export function Typing({ art, count, blank, glyphs, tones, noise, setNoise, hidden }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const shown = useRef<Art | null>(null);
  const [error, setError] = useState(() => (canShow3d() ? "" : NO_3D));
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [way, setWay] = useState<"main" | "down">("main");
  const [pace, setPace] = useState<number | null>(null);
  const [model, setModel] = useState<Model | null>(null);
  const sound = noise.on;
  const speed = pace ?? Math.max(4, Math.round(count / 120)); // ตั้งต้นให้จบในราวสองนาที

  const first = useRef(tones);
  useEffect(() => {
    if (canShow3d()) loadModel().then(setModel, (e: Error) => setError(`${t("เปิดเครื่องพิมพ์ดีดไม่ได้")} ${t(e.message)}`));
  }, []);
  useEffect(() => {
    if (!host.current || !model) return;
    const s = new Stage(host.current, model, glyphs, first.current);
    stage.current = s;
    s.onStep = (n) => {
      setAt(n);
      setPlaying(s.playing);
    };
    (window as unknown as { __stage?: Stage }).__stage = s; // ช่องให้ตัวตรวจอ่านสถานะ
    return () => {
      s.free();
      stage.current = null;
      shown.current = null;
    };
  }, [glyphs, model]);

  const moulds = useMoulds(glyphs, tones.kind, FINE);
  useEffect(() => stage.current?.paint(tones, moulds), [tones, moulds, glyphs, model]);
  useEffect(() => {
    if (stage.current) stage.current.speed = speed;
  }, [speed, glyphs, model]);

  const real = !!art?.recipe.real;
  const size = blank.mm.join();
  useEffect(() => {
    if (!art) stage.current?.load({ raw: new Uint16Array(), order: new Uint32Array(), sheet: blank });
    // กระดาษเปล่าเปลี่ยนเมื่อขนาดเปลี่ยนเท่านั้น
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [art, size, glyphs, model]);

  useEffect(() => {
    if (!art) return;
    let live = true;
    const raw = art.raw.slice(0, count * 4);
    engine
      .order(raw, CELL, real ? art.sheet.lineExact : art.sheet.line, real ? "real" : way)
      .then((order) => {
        const s = stage.current;
        if (!live || !s) return;
        const fresh = shown.current !== art;
        if (fresh) s.at = 0;
        s.load({ raw, order, sheet: art.sheet, real });
        if (fresh) {
          shown.current = art;
          s.playing = true;
        }
        s.onStep(s.at);
      })
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [art, count, way, glyphs, real, model]);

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
        <div className="absolute top-3 right-3">
          <div role="group" aria-label={t("มุมกล้อง")} className="flex gap-1.5">
            {SHOTS.map((s) => (
              <button key={s.id} type="button" className="btn shadow-sm" onClick={() => stage.current?.look(s.id)}>
                <s.icon size={17} /> {t(s.name)}
              </button>
            ))}
          </div>
        </div>
        {!model && !error && (
          <p role="status" className="absolute inset-0 grid animate-pulse place-items-center text-soft">
            {t("กำลังประกอบเครื่องพิมพ์ดีด")}
          </p>
        )}
        {error && (
          <p role="alert" className="absolute inset-x-0 top-1/2 text-center text-red-700">
            {t(error)}
          </p>
        )}
      </div>
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-5 gap-y-2 border-t border-line bg-panel px-4 py-3">
        <div className="flex gap-1.5">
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
            className="btn px-2"
            aria-label={t("ข้ามไปดูภาพเสร็จ")}
            title={t("ข้ามไปดูภาพเสร็จ")}
            disabled={off}
            onClick={() => stage.current?.seek(count)}
          >
            <SkipForward size={18} />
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
            icon={Gauge}
            value={vOf(speed)}
            step={0.005}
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
    </div>
  );
}
