// เลือกฟอนต์พิมพ์ดีดไทย ตัวอย่างทุกแบบวาดด้วยตัววาดจริง ใต้รายการเป็นเครดิตของคนทำฟอนต์
import { useEffect, useState } from "react";
import { CREDITS, type Face, FACES, FIRST_FACE } from "../lib/faces";
import type { Glyphs } from "../lib/ink";
import { t } from "../lib/lang";
import { loadGlyphs } from "./glyphs";
import { PopPick } from "./pop";
import { Sample } from "./Sample";

const WORDS = "พิมพ์ดีดไทย กข";

function Line({ face }: { face: Face }) {
  const [glyphs, setGlyphs] = useState<Glyphs | null>(null);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    let live = true;
    loadGlyphs(face).then(
      (g) => live && setGlyphs(g),
      () => live && setBad(true),
    );
    return () => {
      live = false;
    };
  }, [face]);
  const size = { w: 250, h: 54 };
  if (bad) return <span className="grid h-[54px] place-items-center">{t("โหลดฟอนต์ไทยไม่ได้ ลองอีกครั้ง")}</span>;
  if (!glyphs) return <span className="h-[54px] w-full animate-pulse bg-tint" />;
  return <Sample glyphs={glyphs} kind="digital" color="#17171a" paper="#ffffff" text={WORDS} {...size} scale={2.1} />;
}

export function Faces({ face, set }: { face: Face | undefined; set: (f: Face | undefined) => void }) {
  const now = FACES.find((f) => f.id === (face ?? FIRST_FACE)) ?? FACES[0];
  return (
    <PopPick title={t("ฟอนต์ไทย")} now={t(now.name)}>
      <div role="group" aria-label={t("ฟอนต์ไทย")} className="grid gap-2 pt-3 sm:grid-cols-2">
        {FACES.map((f) => (
          <button
            key={f.id}
            type="button"
            className="btn flex-col gap-1 px-2 py-1.5 text-[14px]"
            aria-label={t(f.name)}
            aria-pressed={f === now}
            // แบบแรกเก็บเป็นไม่ได้เลือก สูตรจึงเหมือนภาพที่วาดไว้ก่อนมีหลายฟอนต์
            onClick={() => set(f.id === FIRST_FACE ? undefined : f.id)}
          >
            <Line face={f.id} />
            <span className="leading-snug">
              {t(f.name)}
              <span className="block text-[13px] font-normal text-soft">{t(f.say)}</span>
            </span>
          </button>
        ))}
      </div>
      <h3 className="pt-4 pb-1 font-semibold">{t("เครดิตฟอนต์")}</h3>
      <ul className="space-y-1.5 text-[14px]" data-credits>
        {CREDITS.map((c) => (
          <li key={c.name}>
            <a className="font-semibold text-accent underline" href={c.url} target="_blank" rel="noreferrer">
              {t(c.name)}
            </a>{" "}
            {t("โดย {by}", { by: t(c.by) })}{" "}
            <a className="text-soft underline" href={`licenses/${c.file}`} target="_blank" rel="noreferrer">
              {t("สัญญา {name}", { name: t(c.license) })}
            </a>
          </li>
        ))}
      </ul>
    </PopPick>
  );
}
