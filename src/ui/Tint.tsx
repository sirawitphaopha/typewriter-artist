// แปลงสีเป็นขาวดำ เห็นผลทันทีก่อนวาดจริง
import { Circle, type LucideIcon, type LucideProps, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { engine } from "../engine/client";
import { shrink } from "../lib/brush";
import { EVEN, HUES } from "../lib/develop";
import { t } from "../lib/lang";
import { WHOLE } from "../lib/paper";
import { type Color, type Recipe, START } from "../lib/recipe";
import { Slide } from "./bits";
import type { Photo } from "./useArt";

type Part = Pick<Recipe, "color" | "fine">;
const dot = (color: string) =>
  ((p: LucideProps) => <Circle {...p} fill={color} stroke="none" />) as unknown as LucideIcon;
const MIXES = HUES.map((h) => ({ name: h.name, icon: dot(h.dot) }));
/** แถบสามสีของภาพที่วาดไว้ถึงรุ่น 0.2.2 ภาพใหม่ใช้แปดสีแทน */
const LEANS = [
  { id: "red", name: "สีแดงแบบเดิม", icon: dot("#d32f2f") },
  { id: "green", name: "สีเขียวแบบเดิม", icon: dot("#2e9e44") },
  { id: "blue", name: "สีน้ำเงินแบบเดิม", icon: dot("#2f4fe0") },
] as const;
/** 0.5 คือไม่แตะ */
export const sayTone = (v: number) => {
  const n = Math.round((v - 0.5) * 200);
  return n === 0 ? t("ปกติ") : n > 0 ? t("สว่างขึ้น {n}%", { n }) : t("เข้มขึ้น {n}%", { n: -n });
};
const WIDE = 280;

export function Tint({ photo, value, set }: { photo: Photo | null; value: Part; set: (v: Part) => void }) {
  const el = useRef<HTMLCanvasElement>(null);
  const bitmap = photo?.bitmap;
  const small = useMemo(() => bitmap && shrink(bitmap, WHOLE, WIDE), [bitmap]);
  const [bad, setBad] = useState(false);

  const { split, red, green, blue } = value.color;
  const mix = value.fine?.mix ?? EVEN.mix;
  useEffect(() => {
    if (!small) return;
    let live = true;
    void engine.grey(small.rgba, small.w, [split, red, green, blue, ...mix]).then(
      (out) => {
        const c = el.current;
        if (!live || !c) return;
        [c.width, c.height] = [small.w, small.h];
        c.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(out), small.w), 0, 0);
        setBad(false);
      },
      () => live && setBad(true),
    );
    return () => {
      live = false;
    };
  }, [small, split, red, green, blue, mix]);

  return (
    <>
      {photo && (
        <div className="grid grid-cols-2 gap-2 text-center text-[13px] text-soft">
          <span className="grid h-32 place-items-center">
            <img src={photo.url} alt={t("รูปสี")} draggable={false} className="max-h-32 max-w-full" />
          </span>
          <span className="grid h-32 place-items-center">
            <canvas ref={el} data-grey hidden={bad} aria-label={t("รูปขาวดำที่จะใช้วาด")} className="max-h-32 max-w-full" />
            {bad && <span role="alert">{t("คิดรูปขาวดำไม่ได้ เลื่อนแถบเพื่อลองใหม่")}</span>}
          </span>
          <span>{t("รูปสี")}</span>
          <span>{t("ขาวดำที่ใช้วาด")}</span>
        </div>
      )}
      <TintSlides {...{ value, set }} />
    </>
  );
}

/** แถบปรับอย่างเดียว ใช้ทั้งในแผงซ้ายและหน้าปรับโทน */
export function TintSlides({ value, set }: { value: Part; set: (v: Part) => void }) {
  const { color, fine = EVEN } = value;
  const first = START.color;
  const lean = (c: Partial<Color>) => set({ color: { ...color, ...c }, fine });
  const old = LEANS.filter((l) => color[l.id] !== first[l.id]);
  const changed = color.split !== first.split || old.length > 0 || fine.mix.some((v) => v !== 0);
  const hint = (name: string) => t("เลื่อนขวาแล้วส่วนที่เป็น{color}สว่างขึ้น เลื่อนซ้ายแล้วเข้มขึ้น", { color: t(name) });
  return (
    <>
      {MIXES.map((m, i) => (
        <Slide
          key={m.name}
          name={t(m.name)}
          icon={m.icon}
          hint={hint(m.name)}
          value={fine.mix[i]!}
          min={-1}
          home={0}
          show={sayTone((fine.mix[i]! + 1) / 2)}
          onChange={(v) => set({ color, fine: { ...fine, mix: fine.mix.map((was, k) => (k === i ? v : was)) } })}
        />
      ))}
      {old.map((l) => (
        <Slide
          key={l.id}
          name={t(l.name)}
          icon={l.icon}
          value={color[l.id]}
          home={first[l.id]}
          show={sayTone(color[l.id])}
          onChange={(v) => lean({ [l.id]: v })}
        />
      ))}
      <Slide
        name={t("ดูความต่างสี")}
        tip="split"
        value={color.split}
        home={first.split}
        onChange={(split) => lean({ split })}
      />
      {changed && (
        <button
          type="button"
          className="btn w-full"
          onClick={() => set({ color: first, fine: { ...fine, mix: EVEN.mix } })}
        >
          <RotateCcw size={18} /> {t("คืนค่าการแปลงสี")}
        </button>
      )}
    </>
  );
}
