// ชิ้นเล็กที่ใช้ทั้งหน้า
import { ChevronDown, type LucideIcon, TriangleAlert, X } from "lucide-react";
import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { read, write } from "../lib/keep";
import { t } from "../lib/lang";
import type { TipId } from "../lib/tips";
import { Info } from "./Info";

/** หัวข้อกับไอคอนนำหน้า */
export function Head({ icon: Icon, children }: { icon?: LucideIcon; children: ReactNode }) {
  return (
    <span className="flex items-center gap-2 font-semibold whitespace-nowrap">
      {Icon && <Icon size={18} className="shrink-0 text-accent" />}
      {children}
    </span>
  );
}

type SectionProps = { title: string; icon?: LucideIcon; tip?: TipId; children: ReactNode };
export function Section({ title, icon, tip, children }: SectionProps) {
  return (
    <section className="space-y-2.5 border-b border-line px-4 py-4 last:border-0">
      <div className="flex items-center gap-1.5">
        <h2>
          <Head icon={icon}>{title}</Head>
        </h2>
        {tip && <Info id={tip} />}
      </div>
      {children}
    </section>
  );
}

/** หัวข้อที่พับได้ พับแล้วยังเห็นค่าที่ใช้อยู่ จำไว้ว่าอันไหนเปิด */
type FoldProps = { title: string; icon?: LucideIcon; now: string; children: ReactNode };
export function Fold({ title, icon, now, children }: FoldProps) {
  const [open, setOpen] = useState(() => read<string[]>("folds", []).includes(title));
  const flip = () => {
    setOpen(!open);
    const rest = read<string[]>("folds", []).filter((t) => t !== title);
    write("folds", open ? rest : [...rest, title]);
  };
  return (
    <section className="border-b border-line last:border-0">
      <button
        type="button"
        className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left hover:bg-tint"
        aria-expanded={open}
        onClick={flip}
      >
        <Head icon={icon}>{t(title)}</Head>
        <span className="flex min-w-0 items-center gap-1.5 text-soft">
          {!open && <span className="truncate">{now}</span>}
          <ChevronDown size={18} className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
        </span>
      </button>
      <div className="space-y-2.5 px-4 pb-4" hidden={!open}>
        {children}
      </div>
    </section>
  );
}

type SlideProps = {
  name: string;
  icon?: LucideIcon;
  value: number;
  show?: string;
  hint?: string;
  min?: number;
  max?: number;
  step?: number | "any";
  disabled?: boolean;
  /** กดสองครั้งแล้วกลับมาค่านี้ */
  home?: number;
  /** ปุ่ม ⓘ ข้างชื่อ */
  tip?: TipId;
  onChange: (v: number) => void;
};
export function Slide({
  name,
  icon: Icon,
  value,
  show,
  hint,
  min = 0,
  max = 1,
  step = 0.01,
  disabled,
  home,
  tip,
  onChange,
}: SlideProps) {
  const id = useId();
  const said = show ?? `${Math.round(value * 100)}%`;
  /** ค่าปกติอยู่ตรงกลาง สีในแถบจึงเริ่มจากกลาง ไม่ใช่จากซ้าย */
  const mid = home !== undefined && Math.abs(home - (min + max) / 2) < 1e-6;
  return (
    <label
      className="block"
      htmlFor={id}
      title={hint}
      onDoubleClick={() => home !== undefined && !disabled && onChange(home)}
    >
      <span className="flex justify-between gap-3">
        <span className="flex items-center gap-1.5">
          {Icon && <Icon size={16} className="shrink-0 text-soft" />}
          {name}
          {tip && <Info id={tip} />}
        </span>
        <span className="text-soft tabular-nums">{said}</span>
      </span>
      <input
        id={id}
        type="range"
        aria-label={name}
        aria-valuetext={said || undefined}
        {...{ min, max, step, value, disabled }}
        data-mid={mid || undefined}
        style={mid ? ({ "--v": `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties) : undefined}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

export function Pick<V extends string | number>(p: {
  label: string;
  value: V | null;
  items: readonly { id: V; name: ReactNode; icon?: LucideIcon }[];
  onChange: (v: V) => void;
  /** จัดเป็นแถวละสองปุ่มเท่ากัน */
  pairs?: boolean;
}) {
  return (
    <div role="group" aria-label={p.label} className={p.pairs ? "grid grid-cols-2 gap-2" : "flex flex-wrap gap-2"}>
      {p.items.map(({ icon: Icon, ...i }) => (
        <button
          key={i.id}
          type="button"
          className="btn grow"
          aria-pressed={i.id === p.value}
          onClick={() => p.onChange(i.id)}
        >
          {Icon && <Icon size={17} className="shrink-0" />}
          {i.name}
        </button>
      ))}
    </div>
  );
}

/** แถบแดงบอกว่ามีอะไรไม่สำเร็จ อยู่จนกว่าจะกดปิด */
export function Alert({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <p role="alert" className="flex items-center gap-2 bg-red-50 px-4 py-2 text-red-800">
      <TriangleAlert size={18} className="shrink-0" /> <span className="grow">{text}</span>
      <button
        type="button"
        className="cursor-pointer rounded p-1 hover:bg-red-100"
        aria-label={t("ปิดข้อความนี้")}
        onClick={onClose}
      >
        <X size={16} />
      </button>
    </p>
  );
}

/** ข้อความสั้นที่ลอยเหนือทุกหน้าต่าง หายเองในสี่วินาที */
export function Notice({ onEnd, children }: { onEnd: () => void; children: ReactNode }) {
  const box = useRef<HTMLParagraphElement>(null);
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  }, [onEnd]);
  useEffect(() => {
    box.current?.showPopover();
    const id = setTimeout(() => end.current(), 4000);
    return () => clearTimeout(id);
  }, []);
  return (
    <p
      ref={box}
      popover="manual"
      role="status"
      data-notice
      className="inset-x-0 top-6 mx-auto w-fit rounded-lg border border-line bg-panel px-5 py-3 text-ink shadow-2xl min-[2000px]:[zoom:1.4]"
    >
      {children}
    </p>
  );
}

/** หน้าต่างซ้อน ปิดได้ด้วย Esc กดข้างนอก หรือปุ่มปิด */
export function Sheet({
  title,
  wide,
  onClose,
  onEsc = onClose,
  children,
}: {
  title: string;
  /** full คือแนวนอนเกือบเต็มจอ สำหรับรายการที่แถวยาว */
  wide?: boolean | "full";
  onClose: () => void;
  /** กด Esc แล้วทำอย่างอื่นก่อนปิด */
  onEsc?: () => void;
  children: ReactNode;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const down = useRef(false);
  // ต้องปิดก่อนชิ้นนี้หลุดจากหน้า เบราว์เซอร์ถึงคืนโฟกัสให้ปุ่มที่เปิดมา useEffect เก็บกวาดช้าไป
  useLayoutEffect(() => {
    const d = box.current;
    d?.showModal();
    d?.querySelector<HTMLElement>("[data-first]")?.focus(); // ปุ่มที่ควรกดได้ด้วย Enter เลย ไม่ใช่กากบาท
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={box}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onEsc();
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || e.nativeEvent.isComposing) return;
        // กด Esc สองครั้งติดกัน เบราว์เซอร์ปิดหน้าต่างเองโดยไม่ฟังโปรแกรม จึงรับปุ่มนี้เอง
        e.preventDefault();
        e.stopPropagation();
        onEsc();
      }}
      onPointerDown={(e) => (down.current = e.target === box.current)}
      onClick={(e) => e.target === box.current && down.current && onClose()}
      className={`m-auto max-h-[94dvh] w-[min(96vw,var(--w))] overflow-hidden rounded-2xl bg-panel p-0 text-ink shadow-2xl ${wide === "full" ? "[--w:2600px]" : wide ? "[--w:980px]" : "[--w:560px]"}`}
    >
      <div className="flex max-h-[94dvh] flex-col">
        <header className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" className="btn px-2" aria-label={t("ปิดหน้าต่างนี้")} onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
