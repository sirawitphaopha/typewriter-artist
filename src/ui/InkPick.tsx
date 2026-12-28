// เลือกหมึก ทุกปุ่มเป็นหมึกจริงที่วาดด้วยตัวเดียวกับบนกระดาษ
import { useEffect, useState } from "react";
import { faceOf, FIRST_FACE } from "../lib/faces";
import { type Glyphs, INK_COLORS, INK_KINDS } from "../lib/ink";
import type { Tones } from "../lib/keep";
import { t } from "../lib/lang";
import type { Letters } from "../lib/recipe";
import { Pick } from "./bits";
import { loadGlyphs } from "./glyphs";
import { Sample } from "./Sample";

/** คำตัวอย่างของแต่ละภาษา คำยาวใช้กับแบบหมึก คำสั้นใช้กับสี */
const WORDS = [
  { id: "th", name: "ไทย", long: "ที่นี่", short: "กข", none: "ภาพนี้ยังไม่ใช้ตัวไทย เลือกได้ที่หัวข้อตัวอักษร" },
  { id: "en", name: "อังกฤษ", long: "Rag&", short: "Mg", none: "ภาพนี้ยังไม่ใช้ตัวอังกฤษ เลือกได้ที่หัวข้อตัวอักษร" },
] as const;

type Props = { letters: Letters; tones: Tones; set: (t: Partial<Tones>) => void };
export function InkPick({ letters, tones, set }: Props) {
  const { script } = letters;
  const [lang, setLang] = useState<"th" | "en">(script === "en" ? "en" : "th");
  const [glyphs, setGlyphs] = useState<Glyphs | null>(null);
  const face = lang === "th" ? (faceOf(letters) ?? FIRST_FACE) : null;
  useEffect(() => {
    let live = true;
    loadGlyphs(face).then(
      (g) => live && setGlyphs(g),
      () => undefined, // โหลดฟอนต์ไม่ได้ ตัววาดบอกข้อผิดพลาดเองอยู่แล้ว
    );
    return () => {
      live = false;
    };
  }, [face]);
  if (!glyphs) return null;
  const word = WORDS.find((w) => w.id === lang)!;
  return (
    <>
      <Pick
        label={t("ตัวอย่างหมึกเป็นภาษา")}
        value={lang}
        items={WORDS.map((w) => ({ ...w, name: t(w.name) }))}
        onChange={setLang}
      />
      {script !== "mix" && script !== lang && <p className="text-soft">{t(word.none)}</p>}
      <div role="group" aria-label={t("แบบหมึก")} className="grid grid-cols-2 gap-2">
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
              text={word.long}
              w={128}
              h={52}
              scale={3}
            />
            {t(k.name)}
          </button>
        ))}
      </div>
      <div role="group" aria-label={t("สีหมึก")} className="grid grid-cols-4 gap-2">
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
              text={word.short}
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
