// หน้าใบคำสั่งพิมพ์ ติ๊กทีละบรรทัด จำไว้ให้ พิมพ์ลงกระดาษหรือเก็บเป็นไฟล์ได้
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  FileText,
  FileType,
  Keyboard,
  LoaderCircle,
  Printer,
  Settings2,
  TriangleAlert,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { engine } from "../engine/client";
import {
  footOf,
  GAP,
  type Guide,
  guideText,
  hours,
  type Line,
  makeGuide,
  type Marks,
  passHow,
  passName,
  spaces,
  spell,
  stacked,
  type Token,
  wordy,
} from "../lib/guide";
import { type Glyphs, makeStamps, stamp } from "../lib/ink";
import { newest, onOther, read, type Tones, write } from "../lib/keep";
import { t } from "../lib/lang";
import { alone } from "../lib/letters";
import { CELL } from "../lib/paper";
import { noteLeft } from "../lib/sheets";
import { GuidePaper } from "./GuidePaper";
import { Head, Sheet } from "./bits";
import { Sibling } from "./Left";
import { save } from "./save";
import type { Art } from "./useArt";

const chip = "inline-flex items-center gap-1 rounded-md border border-line px-1.5";
const Times = ({ n }: { n: number }) => (n > 1 ? <b className="font-sans text-[13px] text-accent">{n}×</b> : null);
const Light = ({ on }: { on: boolean }) =>
  on ? <small className="font-sans text-[12px] text-accent">{t("เบา")}</small> : null;

function Step({ k, marks }: { k: Token; marks: Marks }) {
  if (k.t === "space")
    return (
      <span className={`${chip} rounded-full font-sans text-[13px] text-soft`}>
        <b className="text-ink">{k.n}</b> {spaces(k.n)}
      </span>
    );
  if (k.t === "stack")
    return (
      <span className={`${chip} border-dashed`}>
        <Times n={k.times} />
        {stacked(k.hits, marks).map((h, i) => (
          <span key={`${h.c}${i ? "over" : "under"}`} className="inline-flex items-center gap-1">
            {h.before && <i className="text-[13px] text-soft not-italic">{h.before}</i>}
            <Light on={h.light} />
            {alone(h.c)}
            {h.after && <i className="text-[13px] text-soft not-italic">{h.after}</i>}
          </span>
        ))}
      </span>
    );
  return (
    <span className={k.times > 1 || k.light ? chip : ""}>
      <Times n={k.times} />
      <Light on={k.light} />
      <span>
        {k.s.split(GAP).map((part, i) => (
          // ลำดับในบรรทัดไม่เปลี่ยน ใช้เลขที่ได้
          // eslint-disable-next-line react/no-array-index-key
          <span key={i}>
            {i > 0 && <span className="text-[13px] text-soft">{GAP}</span>}
            {spell(part, marks)}
          </span>
        ))}
      </span>
    </span>
  );
}

type RowProps = { line: Line; marks: Marks; done: boolean; now: boolean; flip: () => void };
function Row({ line, marks, done, now, flip }: RowProps) {
  return (
    <li>
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        data-line={line.id}
        className={`flex w-full cursor-pointer items-start gap-3 rounded-lg border px-3 py-2 text-left hover:bg-tint ${now ? "border-accent" : "border-transparent"} ${done ? "opacity-45" : ""}`}
        onClick={flip}
      >
        <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded border border-line">
          {done && <Check size={16} />}
        </span>
        <span className="w-32 shrink-0 text-[13px] text-soft">
          <b className="block text-[15px] text-ink">{t("บรรทัด {n}", { n: line.row })}</b>
          {t("หมุนลง {n}", { n: line.roll })} {t("เริ่มช่อง {n}", { n: line.col })}
        </span>
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5 font-mono text-[16px] leading-6">
          {line.tokens.map((k, i) => (
            // eslint-disable-next-line react/no-array-index-key
            <Step key={i} k={k} marks={marks} />
          ))}
        </span>
      </button>
    </li>
  );
}

type Sketch = { art: Art; order: Uint32Array; glyphs: Glyphs; tones: Tones };
/** วาดภาพที่พิมพ์ไปแล้ว `upto` ครั้ง ส่วนที่ยังไม่พิมพ์จาง */
function sketch(c: HTMLCanvasElement, { art, order, glyphs, tones }: Sketch, upto: number) {
  [c.width, c.height] = [art.sheet.w, art.sheet.h];
  const ctx = c.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = tones.paper;
  ctx.fillRect(0, 0, c.width, c.height);
  const s = makeStamps(glyphs, 1, tones.ink);
  if (upto < order.length) {
    order.forEach((i) => stamp(ctx, s, art.raw, i));
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = tones.paper;
    ctx.fillRect(0, 0, c.width, c.height);
  }
  for (let k = 0; k < upto; k++) stamp(ctx, s, art.raw, order[k]!);
}

function Preview({ upto, ...job }: Sketch & { upto: number }) {
  const el = useRef<HTMLCanvasElement>(null);
  const { art, order, glyphs, tones } = job;
  useEffect(() => {
    if (el.current) sketch(el.current, { art, order, glyphs, tones }, upto);
  }, [art, order, glyphs, tones, upto]);
  return <canvas ref={el} className="mx-auto max-h-64 max-w-full shadow" aria-label={t("ภาพที่พิมพ์ไปแล้ว ส่วนที่เหลือจาง")} />;
}

/** ติ๊กแล้ว on ไม่จริงคือใบนี้ไม่ค้างแล้ว คืนว่าเก็บงานได้ไหม */
type OnTick = (id: string, on: boolean) => Promise<boolean>;
type Props = {
  art: Art;
  count: number;
  tones: Tones;
  onTick: OnTick;
  /** ไปใบอื่นที่ค้างไว้ */
  onGo: (id: string) => void;
  onClose: () => void;
};
export function GuideView({ art, count, tones, onTick, onGo, onClose }: Props) {
  const { glyphs } = art;
  const [got, setOrder] = useState<{ art: Art; raw: Uint16Array; order: Uint32Array } | null>(null);
  const order = got?.art === art ? got : null; // ไปใบอื่นแล้ว ลำดับของใบเก่าใช้ไม่ได้
  const [marks, setMarks] = useState<Marks>(() => (read<Marks>("thai-marks", "back") === "here" ? "here" : "back"));
  const [bad, setBad] = useState<{ art: Art; text: string } | null>(null);
  const error = bad?.art === art ? bad.text : "";
  useEffect(() => {
    let live = true;
    const raw = art.raw.slice(0, count * 4);
    engine.order(raw, CELL, art.sheet.lineExact, "real").then(
      (order) => live && setOrder({ art, raw, order }),
      (e: Error) => live && setBad({ art, text: e.message }),
    );
    return () => {
      live = false;
    };
  }, [art, count]);
  const guide = useMemo(
    () =>
      order &&
      makeGuide({
        ...order,
        sheet: art.sheet,
        paper: art.recipe.paper,
        title: art.photo.name,
        marks,
        foot: footOf(glyphs.paths),
      }),
    [order, art, marks, glyphs],
  );
  const pick = (m: Marks) => {
    setMarks(m);
    write("thai-marks", m);
  };
  return (
    <Sheet title={t("ใบคำสั่งพิมพ์กับเครื่องจริง")} wide="full" onClose={onClose}>
      {error && (
        <p role="alert" className="p-5 text-red-700">
          {t("ทำใบคำสั่งไม่ได้")} {t(error)}
        </p>
      )}
      {!guide && !error && (
        <p role="status" className="flex items-center gap-2 p-5 text-soft">
          <LoaderCircle size={18} className="animate-spin" /> {t("กำลังเรียงขั้นตอนการพิมพ์")}
        </p>
      )}
      {guide?.thai && <WhichMachine marks={marks} pick={pick} />}
      {order && guide && <Steps key={guide.id} order={order.order} {...{ guide, art, glyphs, tones, onTick, onGo }} />}
    </Sheet>
  );
}

const MARKS: { id: Marks; name: string }[] = [
  { id: "back", name: "ลงบน ก" },
  { id: "here", name: "ลงช่องถัดไป" },
];
/** เครื่องไทยมีสองแบบ ใบคำสั่งต้องตรงกับเครื่อง ไม่งั้นสระกับวรรณยุกต์เลื่อนไปหนึ่งช่องทั้งแผ่น */
function WhichMachine({ marks, pick }: { marks: Marks; pick: (m: Marks) => void }) {
  return (
    <div data-marks className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-tint px-5 py-2.5">
      <Keyboard size={18} className="shrink-0" />
      <span>{t("ลองเครื่องก่อน เคาะ ก แล้วเคาะไม้โท ไม้โทลงตรงไหน")}</span>
      <span role="group" aria-label={t("ไม้โทลงตรงไหน")} className="flex gap-2">
        {MARKS.map((m) => (
          <button key={m.id} type="button" className="btn" aria-pressed={marks === m.id} onClick={() => pick(m.id)}>
            {t(m.name)}
          </button>
        ))}
      </span>
    </div>
  );
}

function Steps({
  order,
  guide,
  art,
  glyphs,
  tones,
  onTick,
  onGo,
}: Sketch & { guide: Guide; onTick: OnTick; onGo: (id: string) => void }) {
  const key = `guide:${guide.id}`;
  const [done, setDone] = useState<Set<number>>(() => new Set(read<number[]>(key, [])));
  /** ติ๊กล่าสุดของใบนี้ อีกแท็บอาจติ๊กเพิ่มไว้แล้ว */
  const ticks = useCallback(
    (mine: Set<number>) => new Set(newest(key, [...mine], () => read<number[]>(key, []))),
    [key],
  );
  useEffect(() => onOther(key, () => setDone(ticks)), [key, ticks]);
  const list = useRef<HTMLDivElement>(null);
  /** กำลังทำใบ A4 อยู่ pdf คือชื่อไฟล์ที่จะเสนอให้ */
  const [paper, setPaper] = useState<{ picture: string; pdf: string } | null>(null);
  const lines = useMemo(() => guide.passes.flatMap((p) => p.lines), [guide]);
  const now = lines.find((l) => !done.has(l.id));
  /** ติ๊กล่าสุดเก็บลงเครื่องไม่ได้ ต้องบอกในหน้านี้ แถบเตือนของหน้าหลักอยู่ข้างหลังมองไม่เห็น */
  const [lost, setLost] = useState(false);
  const turn = useRef(0);
  const change = (next: Set<number>) => {
    setDone(next);
    const ticked = write(key, [...next]);
    const at = lines.find((l) => !next.has(l.id));
    const pass = at ? guide.passes.findIndex((p) => p.lines.includes(at)) + 1 : 0;
    const on = !!at && next.size > 0;
    const { key: photoKey, name: photo } = art.photo;
    const placed = noteLeft(
      {
        id: guide.id,
        photoKey,
        photo,
        strikes: guide.strikes,
        done: next.size,
        total: lines.length,
        pass,
        row: at?.row ?? 0,
      },
      on,
    );
    const mine = ++turn.current;
    void onTick(guide.id, on).then((whole) => mine === turn.current && setLost(!(ticked && placed && whole)));
  };
  const toPaper = (pdf: string) => {
    const whole = document.createElement("canvas");
    sketch(whole, { art, order, glyphs, tones }, order.length);
    setPaper({ picture: whole.toDataURL(), pdf });
  };
  const printed = useCallback(() => setPaper(null), []);
  const flip = (id: number) => {
    const next = ticks(done);
    if (done.has(id)) next.delete(id);
    else next.add(id);
    change(next);
  };
  const back = () => {
    const last = lines.findLast((l) => done.has(l.id));
    if (last) flip(last.id);
  };
  useEffect(() => {
    if (now) list.current?.querySelector(`[data-line="${now.id}"]`)?.scrollIntoView({ block: "nearest" });
  }, [now]);
  // นับครั้งที่พิมพ์ไปแล้วจากบรรทัดที่ติ๊กต่อกันตั้งแต่ต้น
  const upto = useMemo(() => {
    const size = (l: Line) =>
      l.tokens.reduce(
        (s, k) =>
          s +
          (k.t === "space" ? 0 : k.t === "stack" ? k.hits.length * k.times : k.s.replaceAll(GAP, "").length * k.times),
        0,
      );
    let n = 0;
    for (const l of lines) {
      if (!done.has(l.id)) break;
      n += size(l);
    }
    return n;
  }, [lines, done]);
  const cpi = art.recipe.paper.cpi;
  const share = lines.length ? done.size / lines.length : 0;

  return (
    <div data-guide className="flex min-h-0 flex-1 flex-col">
      {done.size === 0 && <Sibling photo={art.photo} id={guide.id} onGo={onGo} />}
      {paper && <GuidePaper {...{ guide, done, cpi, ...paper }} seed={art.recipe.seed} onDone={printed} />}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-2.5">
        <span className="text-soft">
          {guide.title}{" "}
          {t("พิมพ์ {n} ครั้ง {lines} บรรทัด ใช้เวลาราว {time}", {
            n: guide.strikes.toLocaleString(),
            lines: guide.lines,
            time: hours(guide.minutes),
          })}
        </span>
        <span className="flex flex-wrap gap-1.5">
          <button type="button" className="btn" disabled={!!paper} onClick={() => toPaper("")}>
            <Printer size={18} /> {t("พิมพ์ลงกระดาษ A4")}
          </button>
          <button
            type="button"
            className="btn"
            disabled={!!paper}
            title={t("ในหน้าต่างพิมพ์ เลือกปลายทางเป็น บันทึกเป็น PDF")}
            onClick={() => toPaper(`${guide.title}-seed${art.recipe.seed}-${t("ใบคำสั่ง")}`)}
          >
            <FileType size={18} /> {t("เก็บเป็น PDF")}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() =>
              save(
                new Blob([guideText(guide, cpi)], { type: "text/plain;charset=utf-8" }),
                `${guide.title}-seed${art.recipe.seed}-${t("ใบคำสั่ง")}.txt`,
              )
            }
          >
            <FileText size={18} /> {t("เก็บเป็นข้อความ")}
          </button>
        </span>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-[280px_minmax(0,1fr)]">
        <aside className="space-y-4 overflow-y-auto border-r border-line p-4">
          <Preview {...{ art, order, glyphs, tones, upto }} />
          <h3>
            <Head icon={Settings2}>{t("เตรียมเครื่อง")}</Head>
          </h3>
          <ol className="list-decimal space-y-1.5 pl-5">
            {guide.setup.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <h3>
            <Head icon={BookOpen}>{t("อ่านขั้นตอน")}</Head>
          </h3>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            {guide.legend.map(([a, b]) => (
              <div key={a} className="contents">
                <dt className={`whitespace-nowrap ${wordy(a) ? "" : "font-mono"}`}>{a}</dt>
                <dd className="text-soft">{b}</dd>
              </div>
            ))}
          </dl>
        </aside>
        <div ref={list} className="overflow-y-auto p-4">
          {guide.passes.map(
            (p, i) =>
              p.lines.length > 0 && (
                <section key={passName(i)} className="mb-5">
                  <h3 className="font-semibold">
                    {t("รอบที่ {n}", { n: i + 1 })} {passName(i)}
                  </h3>
                  <p className="mb-2 text-soft">{passHow(i, cpi)}</p>
                  <ol className="space-y-0.5">
                    {p.lines.map((l) => (
                      <Row
                        key={l.id}
                        line={l}
                        marks={guide.marks}
                        done={done.has(l.id)}
                        now={l === now}
                        flip={() => flip(l.id)}
                      />
                    ))}
                  </ol>
                </section>
              ),
          )}
        </div>
      </div>
      {lost && (
        <p role="alert" data-lost className="flex items-start gap-2 bg-red-50 px-5 py-2 text-red-800">
          <TriangleAlert size={18} className="mt-0.5 shrink-0" />
          {now
            ? t("เบราว์เซอร์เก็บที่ติ๊กไว้ไม่ได้ ปิดเว็บแล้วจะหาย จดไว้ก่อนว่าถึงรอบที่ {pass} บรรทัด {row}", {
                pass: guide.passes.findIndex((p) => p.lines.includes(now)) + 1,
                row: now.row,
              })
            : t("เบราว์เซอร์เก็บที่ติ๊กไว้ไม่ได้ ปิดเว็บแล้วจะหาย")}
        </p>
      )}
      <footer className="flex items-center gap-4 border-t border-line px-5 py-3">
        <div className="min-w-0 flex-1">
          <span className="tabular-nums" data-progress>
            {now ? t("พิมพ์แล้ว {n} จาก {all} บรรทัด", { n: done.size, all: lines.length }) : t("พิมพ์ครบทุกบรรทัดแล้ว")}
          </span>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
            <div className="h-full bg-accent transition-[width]" style={{ width: `${share * 100}%` }} />
          </div>
        </div>
        <button
          type="button"
          className="btn"
          disabled={done.size === 0}
          title={done.size ? undefined : t("ยังไม่ได้ติ๊กบรรทัดไหน")}
          onClick={back}
        >
          <ArrowUp size={18} /> {t("ย้อนหนึ่งบรรทัด")}
        </button>
        <button
          type="button"
          className="btn-main"
          disabled={!now}
          title={now ? undefined : t("ครบทุกบรรทัดแล้ว")}
          onClick={() => now && flip(now.id)}
        >
          <ArrowDown size={18} /> {t("เสร็จแล้ว บรรทัดถัดไป")}
        </button>
      </footer>
    </div>
  );
}
