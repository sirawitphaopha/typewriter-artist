// ภาพนี้พิมพ์ตามไม่ได้ วาดแบบที่พิมพ์ตามได้ให้ดูเทียบก่อน แล้วค่อยเปิดใบคำสั่ง
import { ArrowRight, ListChecks, LoaderCircle, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import type { Tones } from "../lib/keep";
import { t } from "../lib/lang";
import { nearMachine, SIZES, wideOf } from "../lib/paper";
import { Pick, Sheet } from "./bits";
import { Compare, newLink } from "./Compare";
import { Sibling } from "./Left";
import { Making } from "./Making";
import { type Art, makeArt } from "./useArt";

const MACHINES = SIZES.filter((s) => s.real);
const mm = (cpi: number) => wideOf(cpi).toFixed(1);

type Props = {
  art: Art;
  count: number;
  tones: Tones;
  countOf: (a: Art) => number;
  onUse: (a: Art) => void;
  /** ไปใบที่ค้างไว้ของรูปนี้ */
  onGo: (id: string) => void;
  onClose: () => void;
};

/** ชื่อกับตัวเลขเหนือภาพหนึ่งข้าง */
function Side({ name, cpi, count }: { name: string; cpi: number; count: number }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-4 py-2">
      <b className="font-semibold">{name}</b>
      <span className="text-soft tabular-nums">
        {t("ตัวกว้าง {mm} mm", { mm: mm(cpi) })}
        {count > 0 && ` ${t("พิมพ์ {n} ครั้ง", { n: count.toLocaleString() })}`}
      </span>
    </div>
  );
}

export function Typeable({ art, count, tones, countOf, onUse, onGo, onClose }: Props) {
  const { photo, recipe } = art;
  const [cpi, setCpi] = useState(() => nearMachine(recipe.paper.cpi));
  // ผลของขนาดที่เลือกอยู่เท่านั้น เปลี่ยนขนาดแล้วผลเก่าไม่นับ
  const [made, setMade] = useState<{ cpi: number; done: number; looked?: number; art?: Art; error?: string } | null>(
    null,
  );
  const [link] = useState(newLink);
  useEffect(() => {
    let live = true;
    const put = (m: { done: number; looked?: number; art?: Art; error?: string }) => live && setMade({ cpi, ...m });
    makeArt(photo, { ...recipe, paper: { ...recipe.paper, cpi }, real: true }, (done, looked) =>
      put({ done, looked }),
    ).then(
      (a) => a && put({ done: a.count, art: a }),
      (e: Error) => put({ done: 0, error: t(e.message) }),
    );
    return () => {
      live = false;
    };
  }, [photo, recipe, cpi]);
  const { done, looked = 0, art: next, error } = made?.cpi === cpi ? made : { done: 0 };

  const grown = recipe.paper.cpi / cpi;
  return (
    <Sheet title={t("ใบคำสั่งพิมพ์ใช้ภาพอีกแบบ")} wide="full" onClose={onClose}>
      <Sibling photo={photo} id="-" onGo={onGo} />
      <div className="space-y-2 border-b border-line px-5 py-3">
        <p className="flex items-center gap-2 font-semibold">
          <TriangleAlert size={18} className="shrink-0 text-accent" />
          {t("ภาพที่พิมพ์ตามได้จะละเอียดน้อยกว่าภาพตอนนี้")}
        </p>
        <ul className="list-disc space-y-0.5 pl-6 text-soft">
          {grown !== 1 && (
            <li>
              {t("ตัวอักษรเปลี่ยนจากกว้าง {a} mm เป็น {b} mm เพราะพิมพ์ดีดจริงมีแค่สองขนาด", {
                a: mm(recipe.paper.cpi),
                b: mm(cpi),
              })}
            </li>
          )}
          <li>{t("ตัวอักษรเลื่อนได้ทีละครึ่งช่องหรือครึ่งบรรทัด ภาพตอนนี้วางตรงไหนก็ได้ มือคนหมุนตามไม่ได้")}</li>
          <li>{t("ภาพตอนนี้ไม่หาย กดกลับไปได้จากรายการ seed ที่เคยวาด")}</li>
        </ul>
        <div className="flex flex-wrap items-center gap-3">
          <span>{t("ตัวอักษรของเครื่องที่จะใช้")}</span>
          <Pick
            label={t("ตัวอักษรของเครื่องที่จะใช้")}
            value={cpi}
            items={MACHINES.map((s) => ({ id: s.id, name: `${t(s.name)} ${mm(s.id)} mm` }))}
            onChange={setCpi}
          />
        </div>
      </div>
      <div className="grid h-[min(66dvh,1400px)] min-h-0 shrink grid-cols-2 divide-x divide-line" data-typeable>
        <section className="flex min-h-0 flex-col">
          <Side name={t("ภาพตอนนี้")} cpi={recipe.paper.cpi} count={count} />
          <div className="min-h-0 flex-1">
            <Compare {...{ art, count, tones, link }} look="art" />
          </div>
        </section>
        <section className="flex min-h-0 flex-col">
          <Side name={t("ภาพที่จะได้จากการพิมพ์ตาม")} cpi={cpi} count={next ? countOf(next) : 0} />
          <div className="relative min-h-0 flex-1">
            {error ? (
              <p role="alert" className="p-5 text-red-700">
                {error}
              </p>
            ) : next ? (
              <Compare art={next} count={countOf(next)} {...{ tones, link }} look="art" />
            ) : (
              <Making key={cpi} {...{ photo, recipe, tones, looked }} count={done} />
            )}
          </div>
        </section>
      </div>
      <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-3">
        <button type="button" className="btn" onClick={onClose}>
          {t("ใช้ภาพตอนนี้ต่อ")}
        </button>
        <button type="button" className="btn-main" disabled={!next} onClick={() => next && onUse(next)}>
          {next || error ? <ListChecks size={18} /> : <LoaderCircle size={18} className="animate-spin" />}
          {next || error
            ? t("ใช้ภาพทางขวา แล้วเปิดใบคำสั่ง")
            : done
              ? t("กำลังวาด {n} ตัวอักษร", { n: done.toLocaleString() })
              : t("กำลังวาด ดูแสงเงาก่อน {n}%", { n: Math.floor(looked * 100) })}
          {next && <ArrowRight size={18} />}
        </button>
      </footer>
    </Sheet>
  );
}
