// สไลด์เคลื่อนไหวอธิบายทุกฟังก์ชัน ลูกศรซ้ายขวาเปลี่ยนหน้า
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Film } from "../explain/anim";
import { t, useLang, useTitle } from "../lib/lang";
import { Langs } from "../ui/Langs";
import type { Made } from "./kit";
import { GROUPS, type Slide, SLIDES } from "./list";

/** สไลด์ที่เตรียมแล้วเก็บไว้ กลับมาดูซ้ำไม่ต้องวาดใหม่ พลาดแล้วไม่จำ กดลองใหม่ได้ */
const ready = new Map<string, Promise<Made>>();
/** สไลด์ที่อยู่บนจอตอนนี้ */
let shown = "";
function prepare(s: Slide) {
  let job = ready.get(s.id);
  if (!job) {
    ready.set(s.id, (job = Promise.resolve().then(s.make)));
    job.catch(() => ready.delete(s.id));
  }
  return job;
}
/** ออกจากสไลด์แล้ว เวทีสามมิติไม่เก็บไว้ คืนเลย กลับมาค่อยตั้งใหม่ */
const leave = (s: Slide, job: Promise<Made>) =>
  job.then(
    (film) => {
      if (!film.free || shown === s.id || ready.get(s.id) !== job) return;
      ready.delete(s.id);
      film.free();
    },
    () => undefined,
  );

const fromHash = () =>
  Math.max(
    0,
    SLIDES.findIndex((s) => s.id === location.hash.slice(1)),
  );

export function Slides() {
  const speak = useLang();
  useTitle("ทุกฟังก์ชันของวาดภาพด้วยพิมพ์ดีด");
  const [at, setAt] = useState(fromHash);
  const slide = SLIDES[at]!;
  const [made, setMade] = useState<{ id: string; film?: Made; bad?: string } | null>(null);
  const [again, setAgain] = useState(0);
  const menu = useRef<HTMLElement>(null);
  const go = useCallback((n: number) => setAt((v) => Math.min(SLIDES.length - 1, Math.max(0, v + n))), []);

  useEffect(() => {
    history.replaceState(null, "", `#${slide.id}`);
    menu.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" });
    let live = true;
    shown = slide.id;
    const job = prepare(slide);
    Promise.all([
      job,
      document.fonts.load('700 20px "Courier Prime"'),
      document.fonts.load("600 16px Sarabun", "ก"),
    ]).then(
      ([film]) => {
        if (!live) return;
        setMade({ id: slide.id, film });
        film.more?.then(
          (full) => live && setMade({ id: slide.id, film: full }),
          () => undefined, // ภาพสุดท้ายวาดไม่สำเร็จ ยังมีที่เหลือให้ดู
        );
      },
      (e: Error) => live && setMade({ id: slide.id, bad: e.message }),
    );
    return () => {
      live = false;
      shown = "";
      void leave(slide, job);
    };
  }, [slide, again]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return; // คีย์ลัดของเบราว์เซอร์ เช่น Alt กับลูกศรย้อนหน้า
      if (e.key === " " && e.target instanceof Element && e.target.closest("button, a")) return; // กดปุ่มที่เลือกอยู่
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") go(1);
      else if (e.key === "ArrowLeft" || e.key === "PageUp") go(-1);
      else return;
      e.preventDefault();
    };
    const hash = () => setAt(fromHash());
    addEventListener("keydown", key);
    addEventListener("hashchange", hash);
    return () => {
      removeEventListener("keydown", key);
      removeEventListener("hashchange", hash);
    };
  }, [go]);

  const now = made?.id === slide.id ? made : null;
  return (
    <div className="deck">
      <nav ref={menu} aria-label={t("ทุกฟังก์ชัน")}>
        <h1>{t("ทุกฟังก์ชันของวาดภาพด้วยพิมพ์ดีด")}</h1>
        <Langs className="langs" />
        <p className="ways">
          <a href="./">{t("ไปหน้าวาดภาพ")}</a>
          <a href="explain.html">{t("ดูวิธีทำงานทีละขั้น")}</a>
        </p>
        {GROUPS.map((g) => (
          <section key={g.name}>
            <h2>{t(g.name)}</h2>
            <ol>
              {g.slides.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    aria-current={s === slide ? "page" : undefined}
                    onClick={() => setAt(SLIDES.indexOf(s))}
                  >
                    {t(s.title)}
                  </button>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </nav>
      <main>
        <div className="stage" data-slide={slide.id}>
          {now?.film ? (
            <Film
              key={`${slide.id}${speak}`}
              draw={now.film.draw}
              long={now.film.long}
              ratio={1.36}
              narrow={1}
              label={t(slide.title)}
            />
          ) : now?.bad ? (
            <div role="alert" className="bad">
              <p>{`${t("แสดงสไลด์นี้ไม่ได้")} ${t(now.bad)}`}</p>
              <button
                type="button"
                className="again"
                onClick={() => {
                  setMade(null);
                  setAgain((n) => n + 1);
                }}
              >
                {t("ลองใหม่")}
              </button>
            </div>
          ) : (
            <p role="status" className="wait">
              {t("กำลังวาดตัวอย่างจริง")}
            </p>
          )}
        </div>
        <div className="words">
          <h2>{t(slide.title)}</h2>
          {slide.text.map((line) => (
            <p key={line}>{t(line)}</p>
          ))}
        </div>
        <footer>
          <button type="button" onClick={() => go(-1)} disabled={at === 0} aria-label={t("สไลด์ก่อนหน้า")}>
            <ChevronLeft size={22} />
          </button>
          <span>{t("{n} จาก {all}", { n: at + 1, all: SLIDES.length })}</span>
          <button type="button" onClick={() => go(1)} disabled={at === SLIDES.length - 1} aria-label={t("สไลด์ถัดไป")}>
            <ChevronRight size={22} />
          </button>
        </footer>
      </main>
    </div>
  );
}
