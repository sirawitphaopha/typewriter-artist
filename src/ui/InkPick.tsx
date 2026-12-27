// เลือกหมึก ทุกปุ่มเป็นหมึกจริงที่วาดด้วยตัวเดียวกับบนกระดาษ
import { useEffect, useRef } from "react";
import { FINE, type Glyphs, INK_COLORS, INK_KINDS, makeStamps, write } from "../lib/ink";
import type { InkKind } from "../lib/inkmaker";
import type { Tones } from "../lib/keep";
import { t } from "../lib/lang";
import { useMoulds } from "./useMoulds";

/** ตัวอย่างหมึกบนกระดาษสีที่ใช้อยู่ */
function Sample({ glyphs, kind, color, paper, text, w, h, scale }: SampleProps) {
  const el = useRef<HTMLCanvasElement>(null);
  const moulds = useMoulds(glyphs, kind, FINE);
  useEffect(() => {
    const c = el.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const r = devicePixelRatio;
    [c.width, c.height] = [Math.round(w * r), Math.round(h * r)];
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, c.width, c.height);
    const k = scale * r;
    // เลื่อนทั้งผืนไปกึ่งกลาง ไม่ใช้เลขตำแหน่งติดลบ
    ctx.translate((c.width - text.length * 10 * k) / 2, (c.height - glyphs.tileH * k) / 2);
    if (moulds || kind === "digital") write(ctx, makeStamps(glyphs, k, color, moulds), text);
  }, [glyphs, kind, color, moulds, paper, text, w, h, scale]);
  return <canvas ref={el} style={{ width: w, height: h }} className="max-w-full" aria-hidden />;
}
type SampleProps = {
  glyphs: Glyphs;
  kind: InkKind;
  color: string;
  paper: string;
  text: string;
  w: number;
  h: number;
  scale: number;
};

type Props = { glyphs: Glyphs | null; tones: Tones; set: (t: Partial<Tones>) => void };
export function InkPick({ glyphs, tones, set }: Props) {
  if (!glyphs) return null;
  return (
    <>
      <div role="group" aria-label={t("แบบหมึก")} className="grid grid-cols-2 gap-1.5">
        {INK_KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            className="btn flex-col gap-1 px-1.5 py-1.5"
            aria-label={t(`หมึก${k.name}`)}
            aria-pressed={tones.kind === k.id}
            title={t(k.hint)}
            onClick={() => set({ kind: k.id })}
          >
            <Sample
              glyphs={glyphs}
              kind={k.id}
              color={tones.ink}
              paper={tones.paper}
              text="Rag&"
              w={128}
              h={52}
              scale={3}
            />
            {t(k.name)}
          </button>
        ))}
      </div>
      <div role="group" aria-label={t("สีหมึก")} className="grid grid-cols-4 gap-1.5">
        {INK_COLORS.map((c) => (
          <button
            key={c.hex}
            type="button"
            className="btn flex-col gap-0.5 px-1 py-1 text-[13px]"
            aria-label={t(`สีหมึก${c.name}`)}
            aria-pressed={tones.ink === c.hex}
            onClick={() => set({ ink: c.hex })}
          >
            <Sample
              glyphs={glyphs}
              kind={tones.kind}
              color={c.hex}
              paper={tones.paper}
              text="Mg"
              w={58}
              h={36}
              scale={2.4}
            />
            {t(c.name)}
          </button>
        ))}
        <label className="btn flex-col gap-0.5 px-1 py-1 text-[13px]">
          <input
            type="color"
            aria-label={t("สีหมึกอื่น")}
            className="h-9 w-[58px] cursor-pointer"
            value={tones.ink}
            onChange={(e) => set({ ink: e.target.value })}
          />
          {t("สีอื่น")}
        </label>
      </div>
      <p className="text-soft">{t("เปลี่ยนหมึกได้ทันทีไม่ต้องวาดใหม่ ไฟล์ SVG กับ HTML ใช้ได้แค่สี เพราะเก็บเป็นเส้นตัวอักษร")}</p>
    </>
  );
}
