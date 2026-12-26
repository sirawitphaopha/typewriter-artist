// หน้าเครื่องพิมพ์ดีด เวทีสามมิติกับแถบควบคุมการพิมพ์
import { Pause, Play, RotateCcw, SkipForward, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { engine } from "../engine/client";
import type { Glyphs } from "../lib/ink";
import type { Tones } from "../lib/keep";
import { CELL, type Sheet } from "../lib/paper";
import { Stage } from "../scene/stage";
import type { Shot } from "../scene/view";
import { Pick, Slide } from "./bits";
import type { Art } from "./useArt";

const WAYS = [
  { id: "main", name: "ส่วนหลักก่อน แล้วลงเข้ม" },
  { id: "down", name: "บนลงล่าง" },
] as const;
const SHOTS: { id: Shot; name: string }[] = [
  { id: "whole", name: "ทั้งเครื่อง" },
  { id: "near", name: "ใกล้หัวพิมพ์" },
  { id: "top", name: "มองจากบน" },
];
const speedOf = (v: number) => Math.round(4 * 1500 ** v); // 4 ถึง 6,000 ครั้งต่อวินาที
const vOf = (speed: number) => Math.log(speed / 4) / Math.log(1500);

function left(n: number, speed: number) {
  const s = Math.ceil(n / speed);
  return s >= 3600
    ? `${Math.floor(s / 3600)} ชั่วโมง ${Math.floor((s % 3600) / 60)} นาที`
    : s >= 60
      ? `${Math.floor(s / 60)} นาที ${s % 60} วินาที`
      : `${s} วินาที`;
}

const NO_3D = "เครื่องนี้แสดงภาพสามมิติไม่ได้ ดูภาพที่วาดได้ที่แท็บภาพที่พิมพ์";
let able: boolean | undefined;
const canShow3d = () => (able ??= !!new OffscreenCanvas(1, 1).getContext("webgl2"));

type Props = { art: Art | null; count: number; blank: Sheet; glyphs: Glyphs; tones: Tones; hidden: boolean };
export function Typing({ art, count, blank, glyphs, tones, hidden }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const shown = useRef<Art | null>(null);
  const [error, setError] = useState(() => (canShow3d() ? "" : NO_3D));
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [way, setWay] = useState<"main" | "down">("main");
  const [pace, setPace] = useState<number | null>(null);
  const [sound, setSound] = useState(false);
  const speed = pace ?? Math.max(4, Math.round(count / 120)); // ตั้งต้นให้จบในราวสองนาที

  const first = useRef(tones);
  useEffect(() => {
    if (!host.current || !canShow3d()) return;
    const s = new Stage(host.current, glyphs, first.current);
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
  }, [glyphs]);

  useEffect(() => stage.current?.paint(tones), [tones]);
  useEffect(() => {
    if (stage.current) Object.assign(stage.current, { speed, sound });
  }, [speed, sound, glyphs]);

  const size = blank.mm.join();
  useEffect(() => {
    if (!art) stage.current?.load({ raw: new Uint16Array(), order: new Uint32Array(), sheet: blank });
    // กระดาษเปล่าเปลี่ยนเมื่อขนาดเปลี่ยนเท่านั้น
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [art, size, glyphs]);

  useEffect(() => {
    if (!art) return;
    let live = true;
    const raw = art.raw.slice(0, count * 4);
    engine
      .order(raw, CELL, art.sheet.line, way === "down")
      .then((order) => {
        const s = stage.current;
        if (!live || !s) return;
        const fresh = shown.current !== art;
        if (fresh) s.at = 0;
        s.load({ raw, order, sheet: art.sheet });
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
  }, [art, count, way, glyphs]);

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
          <div role="group" aria-label="มุมกล้อง" className="flex gap-1.5">
            {SHOTS.map((s) => (
              <button key={s.id} type="button" className="btn shadow-sm" onClick={() => stage.current?.look(s.id)}>
                {s.name}
              </button>
            ))}
          </div>
        </div>
        {error && (
          <p role="alert" className="absolute inset-x-0 top-1/2 text-center text-red-700">
            {error}
          </p>
        )}
      </div>
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-5 gap-y-2 border-t border-line bg-panel px-4 py-3">
        <div className="flex gap-1.5">
          <button type="button" className="btn-main w-28" disabled={off} onClick={() => play(!playing)}>
            {playing ? <Pause size={18} /> : <Play size={18} />} {playing ? "หยุด" : "พิมพ์"}
          </button>
          <button
            type="button"
            className="btn px-2"
            aria-label="เริ่มพิมพ์ใหม่ตั้งแต่ต้น"
            title="เริ่มใหม่ตั้งแต่ต้น"
            disabled={off}
            onClick={() => stage.current?.seek(0)}
          >
            <RotateCcw size={18} />
          </button>
          <button
            type="button"
            className="btn px-2"
            aria-label="ข้ามไปดูภาพเสร็จ"
            title="ข้ามไปดูภาพเสร็จ"
            disabled={off}
            onClick={() => stage.current?.seek(count)}
          >
            <SkipForward size={18} />
          </button>
          <button
            type="button"
            className="btn px-2"
            aria-label="เสียงพิมพ์ดีด"
            aria-pressed={sound}
            title={sound ? "ปิดเสียง" : "เปิดเสียง"}
            onClick={() => setSound(!sound)}
          >
            {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
        </div>
        <Slide
          name="พิมพ์ไปแล้ว"
          value={at}
          max={Math.max(1, count)}
          step={1}
          disabled={off}
          show={off ? "ยังไม่มีภาพ" : `${at.toLocaleString()} จาก ${count.toLocaleString()} ครั้ง`}
          onChange={(v) => stage.current?.seek(v)}
        />
        <div className="w-72">
          <Slide
            name="ความเร็ว"
            value={vOf(speed)}
            step={0.005}
            disabled={off}
            show={off ? "" : `${speed.toLocaleString()} ครั้งต่อวินาที`}
            onChange={(v) => setPace(speedOf(v))}
          />
        </div>
        <div className="col-span-3 flex flex-wrap items-center justify-between gap-2">
          <Pick label="ลำดับการพิมพ์" value={way} items={WAYS} onChange={setWay} />
          <span className="text-soft tabular-nums">
            {off ? "" : at >= count ? "พิมพ์เสร็จแล้ว" : `เหลืออีกราว ${left(count - at, speed)}`}
          </span>
        </div>
      </div>
    </div>
  );
}
