// ปุ่ม ⓘ กับกล่องคำอธิบาย กดเปิด กดซ้ำ กดที่อื่น เลื่อนหน้า หรือ Esc แล้วปิด เปิดได้ทีละกล่อง
import { Info as Icon, X } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { t } from "../lib/lang";
import { TIPS, type Tip, type TipId } from "../lib/tips";
import { fit, type Spot, useAway } from "./pop";

export function Info({ id }: { id: TipId }) {
  const tip: Tip = TIPS[id];
  const btn = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  /** หน้าต่างซ้อนทำให้ของนอกหน้าต่างกดไม่ได้ กล่องจึงอยู่ในหน้าต่างเดียวกับปุ่ม ไม่มีหน้าต่างก็อยู่ในกรอบเว็บ ออกนอกกรอบแล้วไม่มีสีพื้น */
  const [home, setHome] = useState<Element | null>(null);
  const [spot, setSpot] = useState<Spot | null>(null);

  useLayoutEffect(() => {
    const [b, c] = [btn.current, box.current];
    if (home && b && c) setSpot(fit(b.getBoundingClientRect(), c.offsetWidth, c.scrollHeight + 2));
  }, [home]);
  useAway(!!home, btn, box, () => {
    setHome(null);
    setSpot(null);
  });

  const flip = () => {
    setSpot(null);
    setHome(home ? null : (btn.current?.closest("dialog, [data-app]") ?? document.body));
  };
  const name = t(tip.title);
  return (
    <>
      <button
        ref={btn}
        type="button"
        data-info={id}
        className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-full text-soft hover:bg-tint hover:text-accent aria-expanded:bg-tint aria-expanded:text-accent"
        aria-label={t("{name} คืออะไร", { name })}
        title={t("{name} คืออะไร", { name })}
        aria-expanded={!!home}
        onClick={flip}
        onDoubleClick={(e) => e.stopPropagation()}
      >
        <Icon size={16} />
      </button>
      {home &&
        createPortal(
          <div
            ref={box}
            role="dialog"
            aria-label={name}
            data-tip
            className="fixed z-50 w-[min(360px,calc(100vw-16px))] text-pretty overflow-y-auto overscroll-contain rounded-xl border border-line bg-panel px-4 pt-2.5 pb-3.5 text-[14px] leading-relaxed text-ink shadow-2xl min-[2000px]:w-[480px] min-[2000px]:text-[19px]"
            style={
              spot ? { left: spot.left, top: spot.top, maxHeight: spot.max } : { left: 0, top: 0, visibility: "hidden" }
            }
          >
            <div className="flex items-center justify-between gap-2">
              <b className="text-[1.12em] font-semibold text-accent">{name}</b>
              <button
                type="button"
                className="grid size-7 cursor-pointer place-items-center rounded-full hover:bg-tint hover:text-accent"
                aria-label={t("ปิดคำอธิบาย")}
                onClick={flip}
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-soft">{t(tip.w)}</p>
            <dl className="mt-2 space-y-1.5">
              {tip.o.map(([k, v]) => (
                <div key={k}>
                  <dt className="inline font-semibold">{t(k)}</dt> <dd className="inline">{t(v)}</dd>
                </div>
              ))}
            </dl>
            {tip.r && (
              <p className="mt-2.5 rounded-md bg-tint px-2.5 py-1.5">
                <b className="font-semibold text-accent">{t("แนะนำ")}</b> {t(tip.r)}
              </p>
            )}
          </div>,
          home,
        )}
    </>
  );
}
