// คุมตัวอักษร เลือกภาษา เปิดปิดทีละตัว ใช้ตัวเดียวทั้งภาพ และเพดานต่อหนึ่งตัว
import { MousePointerClick, Type } from "lucide-react";
import { useState } from "react";
import { t } from "../lib/lang";
import { alone, lettersOf, type Script, SCRIPTS, still } from "../lib/letters";
import { type Letters as Choice, openLetters, START } from "../lib/recipe";
import { KEYS, ROWS } from "../scene/keys";
import { Pick, Slide } from "./bits";
import { Faces } from "./Faces";

type Set = { name: string; has: (c: string) => boolean; only?: Script };
const THAI = /[\u0e00-\u0e7f]/;
const SETS: Set[] = [
  { name: "ทั้งหมด", has: () => true },
  { name: "ตัวหนังสือ", has: (c) => /[a-z]/i.test(c), only: "en" },
  { name: "ตัวใหญ่", has: (c) => /[A-Z]/.test(c), only: "en" },
  { name: "ตัวเลข", has: (c) => /\d/.test(c), only: "en" },
  { name: "เครื่องหมาย", has: (c) => /[^a-z\d]/i.test(c), only: "en" },
  { name: "พยัญชนะ", has: (c) => /[ก-ฮ]/.test(c) && !/[ฤฦ]/.test(c), only: "th" },
  { name: "สระ", has: (c) => /[ฤฦะ-ฺเ-ๅ]/.test(c), only: "th" },
  { name: "วรรณยุกต์และเครื่องหมาย", has: (c) => /[็-ํฯๆ฿]/.test(c), only: "th" },
  { name: "เลขไทย", has: (c) => /[๐-๙]/.test(c), only: "th" },
  { name: "ไม่เอาสระบนล่าง", has: (c) => !still(c), only: "th" },
  { name: "เฉพาะไทย", has: (c) => THAI.test(c), only: "mix" },
  { name: "เฉพาะอังกฤษ", has: (c) => !THAI.test(c), only: "mix" },
  { name: "ตัวหนังสือสองภาษา", has: (c) => THAI.test(c) || /[a-z]/i.test(c), only: "mix" },
];
const WAYS = [
  { id: "many", name: "กดเปิดปิด", icon: MousePointerClick },
  { id: "one", name: "ใช้ตัวเดียว", icon: Type },
] as const;
/** แถวบนของแต่ละแป้นคือตัวที่ต้องกดยกแคร่ */
const linesOf = (thai: boolean) =>
  ROWS.flatMap((_, row) => {
    const keys = KEYS.filter((k) => k.row === row);
    const of = (up: 0 | 1) => keys.map((k) => (thai ? k.thai[up] : up ? k.high : k.low)).filter(Boolean);
    return [
      { id: `${thai}${row}1`, chars: of(1) },
      { id: `${thai}${row}0`, chars: of(0) },
    ];
  });
const BOARDS = { en: linesOf(false), th: linesOf(true), mix: [...linesOf(false), ...linesOf(true)] };

type Props = { letters: Choice; set: (l: Partial<Choice>) => void; most: { ch: string; part: number } | null };
export function Letters({ letters, set, most }: Props) {
  const every = lettersOf(letters.script);
  const keep = (has: (c: string) => boolean) => every.filter((c) => !has(c)).join("");
  const open = openLetters(letters);
  const [way, setWay] = useState<"many" | "one">(open.length === 1 ? "one" : "many");
  const least = Math.ceil(100 / open.length);
  const press = (c: string) => {
    if (way === "one") return set({ off: keep((x) => x === c) });
    if (letters.off.includes(c)) set({ off: letters.off.replace(c, "") });
    else if (open.length > 1) set({ off: letters.off + c });
  };
  return (
    <>
      <Pick
        label={t("ภาษาของตัวอักษร")}
        value={letters.script}
        items={SCRIPTS.map((x) => ({ ...x, name: t(x.name) }))}
        onChange={(script) => {
          setWay("many");
          set({ script, off: "" });
        }}
      />
      {letters.script !== "en" && <Faces face={letters.face} set={(face) => set({ face })} />}
      <Pick
        label={t("วิธีเลือกตัวอักษร")}
        value={way}
        items={WAYS.map((x) => ({ ...x, name: t(x.name) }))}
        onChange={setWay}
      />
      <div role="group" aria-label={t("แป้นตัวอักษร")} className="space-y-0.5">
        {BOARDS[letters.script].map((l, i) => (
          <div key={l.id} className={`flex justify-center gap-0.5 ${i % 2 === 0 && i > 0 ? "pt-1.5" : ""}`}>
            {l.chars.map((c) => {
              const on = !letters.off.includes(c);
              const last = on && open.length === 1 && way === "many";
              return (
                <button
                  key={c}
                  type="button"
                  className="key"
                  aria-label={t("ตัว {c}", { c })}
                  aria-pressed={on}
                  disabled={last}
                  title={
                    last
                      ? t("ต้องเปิดไว้อย่างน้อยหนึ่งตัว")
                      : on
                        ? t("ใช้ตัว {c} อยู่", { c: alone(c) })
                        : t("ปิดตัว {c} ไว้", { c: alone(c) })
                  }
                  onClick={() => press(c)}
                >
                  {alone(c)}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {way === "many" && (
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("เปิดเป็นชุด")}>
          {SETS.filter((s) => !s.only || s.only === letters.script).map((s) => (
            <button
              key={s.name}
              type="button"
              className="btn grow px-2"
              aria-pressed={letters.off === keep(s.has)}
              onClick={() => set({ off: keep(s.has) })}
            >
              {t(s.name)}
            </button>
          ))}
        </div>
      )}
      <Slide
        name={t("หนึ่งตัวใช้ได้มากสุด")}
        tip="cap"
        home={START.letters.cap}
        value={letters.cap}
        min={1}
        max={100}
        step={1}
        disabled={open.length === 1}
        show={letters.cap >= 100 ? t("ไม่จำกัด") : `${letters.cap}%`}
        onChange={(cap) => set({ cap })}
      />
      <p className="text-soft" data-letters-note>
        {open.length === 1
          ? t("ใช้ตัว {c} ตัวเดียวทั้งภาพ เพดานนี้จึงไม่มีผล", { c: alone(open[0]!) })
          : letters.cap < least
            ? t("เปิดไว้ {n} ตัว ต้องให้แต่ละตัวถึง {p}% ถึงจะพิมพ์ได้ครบ จึงใช้ {p}%", { n: open.length, p: least })
            : t("เปิดไว้ {n} ตัว", { n: open.length })}
        {most && ` ${t("ภาพนี้ใช้ตัว {c} มากที่สุด {p}%", { c: alone(most.ch), p: (most.part * 100).toFixed(1) })}`}
      </p>
    </>
  );
}
