// แปลงสีเป็นขาวดำ เห็นผลทันทีก่อนวาดจริง
import { Circle, type LucideIcon, type LucideProps, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { engine } from "../engine/client";
import { shrink } from "../lib/brush";
import { t } from "../lib/lang";
import { type Color, START } from "../lib/recipe";
import { Slide } from "./bits";
import type { Photo } from "./useArt";

const dot = (color: string) =>
  ((p: LucideProps) => <Circle {...p} fill={color} stroke="none" />) as unknown as LucideIcon;
const LEANS = [
  { id: "red", name: "สีแดง", icon: dot("#d32f2f") },
  { id: "green", name: "สีเขียว", icon: dot("#2e9e44") },
  { id: "blue", name: "สีน้ำเงิน", icon: dot("#2f4fe0") },
] as const;
/** 0.5 คือไม่แตะ */
export const sayTone = (v: number) => {
  const n = Math.round((v - 0.5) * 200);
  return n === 0 ? t("ปกติ") : n > 0 ? t("สว่างขึ้น {n}%", { n }) : t("เข้มขึ้น {n}%", { n: -n });
};
const WIDE = 280;

export function Tint({ photo, color, set }: { photo: Photo | null; color: Color; set: (c: Partial<Color>) => void }) {
  const el = useRef<HTMLCanvasElement>(null);
  const bitmap = photo?.bitmap;
  const small = useMemo(() => bitmap && shrink(bitmap, WIDE), [bitmap]);

  const { split, red, green, blue } = color;
  useEffect(() => {
    if (!small) return;
    let live = true;
    void engine.grey(small.rgba, small.w, [split, red, green, blue]).then((out) => {
      const c = el.current;
      if (!live || !c) return;
      [c.width, c.height] = [small.w, small.h];
      c.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(out), small.w), 0, 0);
    });
    return () => {
      live = false;
    };
  }, [small, split, red, green, blue]);

  return (
    <>
      {photo && (
        <div className="grid grid-cols-2 gap-2 text-center text-[13px] text-soft">
          <span className="grid h-32 place-items-center">
            <img src={photo.url} alt={t("รูปสี")} className="max-h-32 max-w-full" />
          </span>
          <span className="grid h-32 place-items-center">
            <canvas ref={el} data-grey aria-label={t("รูปขาวดำที่จะใช้วาด")} className="max-h-32 max-w-full" />
          </span>
          <span>{t("รูปสี")}</span>
          <span>{t("ขาวดำที่ใช้วาด")}</span>
        </div>
      )}
      <TintSlides {...{ color, set }} />
    </>
  );
}

/** แถบปรับอย่างเดียว ใช้ทั้งในแผงซ้ายและหน้าปรับโทน */
export function TintSlides({ color, set }: { color: Color; set: (c: Partial<Color>) => void }) {
  const first = START.color;
  const changed = color.split !== first.split || LEANS.some((l) => color[l.id] !== first[l.id]);
  return (
    <>
      {LEANS.map((l) => (
        <Slide
          key={l.id}
          name={t(l.name)}
          icon={l.icon}
          hint={t("เลื่อนขวาแล้วส่วนที่เป็น{color}สว่างขึ้น เลื่อนซ้ายแล้วเข้มขึ้น", { color: t(l.name) })}
          value={color[l.id]}
          show={sayTone(color[l.id])}
          onChange={(v) => set({ [l.id]: v })}
        />
      ))}
      <Slide
        name={t("ดูความต่างสี")}
        hint={t("สีต่างกันแต่สว่างเท่ากัน ได้เทาคนละระดับ เลื่อนซ้ายสุดคือแปลงแบบธรรมดา")}
        value={color.split}
        onChange={(v) => set({ split: v })}
      />
      {changed && (
        <button type="button" className="btn w-full" onClick={() => set(first)}>
          <RotateCcw size={18} /> {t("คืนค่าการแปลงสี")}
        </button>
      )}
    </>
  );
}
