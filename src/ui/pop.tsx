// กล่องที่กางจากปุ่ม วัดที่ว่างบนจอก่อนวาง และปิดเมื่อกดที่อื่น เลื่อนหน้า หรือ Esc
import { ChevronRight, X } from "lucide-react";
import { type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { t } from "../lib/lang";
import { clamp } from "../lib/paper";

const EDGE = 8;
const GAP = 6;
export type Spot = { left: number; top: number; max: number };

/** วัดที่ว่างจริงก่อนวาง ข้างล่างพอกางลง ข้างบนพอกางขึ้น ไม่พอทั้งคู่ใช้ฝั่งที่กว้างกว่าแล้วเลื่อนในกล่อง */
export function fit(from: DOMRect, w: number, h: number): Spot {
  const [below, above] = [innerHeight - EDGE - from.bottom - GAP, from.top - GAP - EDGE];
  const down = h <= below || (h > above && below >= above);
  const max = Math.max(160, down ? below : above);
  return {
    left: clamp(from.right - w, EDGE, Math.max(EDGE, innerWidth - EDGE - w)),
    top: down ? from.bottom + GAP : from.top - GAP - Math.min(h, max),
    max,
  };
}
/** กล่องใหญ่วางข้างขวาของแผง สูงได้เกือบเต็มจอ ข้างขวาไม่พอค่อยกางขึ้นหรือลง */
export function beside(from: DOMRect, right: number, w: number, h: number): Spot {
  if (right + GAP + w > innerWidth - EDGE) return fit(from, w, h);
  const max = innerHeight - EDGE * 2;
  const top = (from.top + from.bottom - h) / 2;
  return { left: right + GAP, top: clamp(top, EDGE, Math.max(EDGE, innerHeight - EDGE - h)), max };
}

/** ปิดกล่องเมื่อกดหรือเลื่อนนอกกล่อง เปลี่ยนขนาดหน้าต่าง หรือกด Esc */
export function useAway(
  open: boolean,
  btn: RefObject<HTMLElement | null>,
  box: RefObject<HTMLElement | null>,
  close: () => void,
) {
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      const at = e.target as Node;
      if (!box.current?.contains(at) && !btn.current?.contains(at)) close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // ปิดเฉพาะกล่อง หน้าต่างข้างหลังยังเปิดอยู่
      e.preventDefault();
      e.stopPropagation();
      close();
      btn.current?.focus();
    };
    addEventListener("pointerdown", away, true);
    addEventListener("scroll", away, true);
    addEventListener("keydown", key, true);
    addEventListener("resize", close);
    return () => {
      removeEventListener("pointerdown", away, true);
      removeEventListener("scroll", away, true);
      removeEventListener("keydown", key, true);
      removeEventListener("resize", close);
    };
  });
}

/** ปุ่มเดียวบอกของที่ใช้อยู่ กดแล้วกล่องเลือกกางข้างแผง ลองได้หลายแบบโดยกล่องไม่ปิด */
export function PopPick({ title, now, children }: { title: string; now: ReactNode; children: ReactNode }) {
  const btn = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [home, setHome] = useState<Element | null>(null);
  const [spot, setSpot] = useState<Spot | null>(null);
  const close = () => {
    setHome(null);
    setSpot(null);
  };
  useAway(!!home, btn, box, close);
  useLayoutEffect(() => {
    const [b, c] = [btn.current, box.current];
    if (!home || !b || !c) return;
    const from = b.getBoundingClientRect();
    const side = b.closest("aside")?.getBoundingClientRect().right ?? from.right;
    setSpot(beside(from, side, c.offsetWidth, c.scrollHeight + 2));
  }, [home]);
  const ready = !!spot;
  useEffect(() => {
    if (ready) box.current?.querySelector<HTMLElement>("[aria-pressed=true], [role=group] button")?.focus();
  }, [ready]);
  const flip = () => (home ? close() : setHome(btn.current?.closest("[data-app]") ?? document.body));

  return (
    <div>
      <button
        ref={btn}
        type="button"
        className="btn w-full justify-between"
        aria-haspopup="dialog"
        aria-expanded={!!home}
        onClick={flip}
      >
        {title}
        <span className="flex min-w-0 items-center gap-2 font-normal">
          {now}
          <ChevronRight size={18} className="shrink-0" />
        </span>
      </button>
      {home &&
        createPortal(
          <div
            ref={box}
            role="dialog"
            aria-label={title}
            data-pop
            className="fixed z-40 overflow-y-auto overscroll-contain rounded-2xl border border-line bg-panel text-ink shadow-2xl"
            style={
              spot ? { left: spot.left, top: spot.top, maxHeight: spot.max } : { left: 0, top: 0, visibility: "hidden" }
            }
          >
            <div className="w-[min(600px,calc(100vw-20px))] px-4 pb-4 min-[2000px]:[zoom:1.4]">
              <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between border-b border-line bg-panel px-4 py-2.5">
                <h2 className="text-lg font-semibold">{title}</h2>
                <button type="button" className="btn px-2" aria-label={t("ปิดหน้าต่างนี้")} onClick={close}>
                  <X size={18} />
                </button>
              </div>
              {children}
            </div>
          </div>,
          home,
        )}
    </div>
  );
}
