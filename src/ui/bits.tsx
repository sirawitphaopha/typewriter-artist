// ชิ้นเล็กที่ใช้ทั้งหน้า
import { X } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2.5 border-b border-line px-4 py-4 last:border-0">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}

type SlideProps = {
  name: string;
  value: number;
  show?: string;
  hint?: string;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  onChange: (v: number) => void;
};
export function Slide({ name, value, show, hint, min = 0, max = 1, step = 0.01, disabled, onChange }: SlideProps) {
  return (
    <label className="block" title={hint}>
      <span className="flex justify-between gap-3">
        <span>{name}</span>
        <span className="text-soft tabular-nums">{show ?? `${Math.round(value * 100)}%`}</span>
      </span>
      <input
        type="range"
        aria-label={name}
        {...{ min, max, step, value, disabled }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

export function Pick<V extends string | number>(p: {
  label: string;
  value: V;
  items: readonly { id: V; name: ReactNode }[];
  onChange: (v: V) => void;
}) {
  return (
    <div role="group" aria-label={p.label} className="flex flex-wrap gap-1.5">
      {p.items.map((i) => (
        <button
          key={i.id}
          type="button"
          className="btn grow"
          aria-pressed={i.id === p.value}
          onClick={() => p.onChange(i.id)}
        >
          {i.name}
        </button>
      ))}
    </div>
  );
}

/** หน้าต่างซ้อน ปิดได้ด้วย Esc กดข้างนอก หรือปุ่มปิด */
export function Sheet({
  title,
  wide,
  onClose,
  children,
}: {
  title: string;
  wide?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const down = useRef(false);
  useEffect(() => {
    const d = box.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={box}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onPointerDown={(e) => (down.current = e.target === box.current)}
      onClick={(e) => e.target === box.current && down.current && onClose()}
      className={`m-auto max-h-[94dvh] w-[min(94vw,var(--w))] overflow-hidden rounded-2xl bg-panel p-0 text-ink shadow-2xl ${wide ? "[--w:980px]" : "[--w:560px]"}`}
    >
      <div className="flex max-h-[94dvh] flex-col">
        <header className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" className="btn px-2" aria-label="ปิดหน้าต่างนี้" onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
