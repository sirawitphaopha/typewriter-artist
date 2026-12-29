// หัวข้อกระดาษในแผงซ้าย ขนาดกระดาษ แนว และขนาดตัวอักษร
import { File, Image, RectangleHorizontal, RectangleVertical, Ruler, Square } from "lucide-react";
import { useState } from "react";
import { t } from "../lib/lang";
import { costOf, finest, onMachine, PAPERS, type Paper, sheetOf, SIZES, tooBig, wideOf } from "../lib/paper";
import { type Recipe, START } from "../lib/recipe";
import { Pick, Section, Slide } from "./bits";
import { Info } from "./Info";
import { Num, namedBy } from "./parts";
import type { Photo } from "./useArt";

const TURNS = [
  { id: "auto", name: "ตามรูป", icon: Image },
  { id: "tall", name: "ตั้ง", icon: RectangleVertical },
  { id: "wide", name: "นอน", icon: RectangleHorizontal },
] as const;
const named = namedBy({ square: Square, photo: Image, custom: Ruler });

type Props = {
  photo: Photo | null;
  recipe: Recipe;
  set: (f: (r: Recipe) => Partial<Recipe>) => void;
};
export function PaperPart({ photo, recipe, set }: Props) {
  const paper = (v: Partial<Paper>) => set((r) => ({ paper: { ...r.paper, ...v } }));
  /** ช่องกำหนดเองช่องที่ `i` อีกช่องใช้ค่าล่าสุดเสมอ */
  const side = (i: number, v: number) =>
    set((r) => ({ paper: { ...r.paper, custom: i ? [r.paper.custom[0], v] : [v, r.paper.custom[1]] } }));
  const machine = onMachine(recipe.paper);
  const listed = SIZES.some((s) => s.id === recipe.paper.cpi);
  /** เปิดแถบเลือกขนาดเองไว้ แม้ค่าที่เลือกตรงกับปุ่มพอดี */
  const [own, setOwn] = useState(false);
  const free = own || !listed;
  const sheet = sheetOf(recipe.paper, photo?.bitmap);
  const cost = costOf(sheet);
  const resize = (cpi: number, real: boolean) =>
    set((r) => ({ paper: { ...r.paper, cpi }, ...(real ? {} : { real: false as const }) }));
  return (
    <Section icon={File} title={t("กระดาษ")}>
      <Pick
        label={t("ขนาดกระดาษ")}
        value={recipe.paper.id}
        items={named(PAPERS)}
        onChange={(id) =>
          set((r) => ({
            paper: { ...r.paper, id },
            // กระดาษตามรูปไม่ต้องมีขอบขาว กลับมากระดาษปกติก็คืนขอบให้
            crop:
              (id === "photo") !== (r.paper.id === "photo") && r.crop.mode === "fit"
                ? { ...r.crop, margin: id === "photo" ? 0 : 10 }
                : r.crop,
          }))
        }
      />
      {recipe.paper.id === "custom" && (
        <div className="grid grid-cols-2 gap-2">
          {(["กว้าง (mm)", "สูง (mm)"] as const).map((name, i) => (
            <label key={name}>
              {t(name)}
              <Num label={t(name)} value={recipe.paper.custom[i]!} min={60} max={600} onChange={(v) => side(i, v)} />
            </label>
          ))}
        </div>
      )}
      {recipe.paper.id === "photo" && (
        <label className="flex items-center justify-between gap-3">
          <span className="whitespace-nowrap">{t("ด้านยาว (mm)")}</span>
          <span className="w-28">
            <Num
              label={t("ด้านยาว (mm)")}
              value={recipe.paper.long}
              min={60}
              max={600}
              onChange={(long) => paper({ long })}
            />
          </span>
        </label>
      )}
      {["a5", "a4", "a3"].includes(recipe.paper.id) && (
        <Pick
          label={t("แนวกระดาษ")}
          value={recipe.paper.turn}
          items={named(TURNS)}
          onChange={(turn) => paper({ turn })}
        />
      )}
      <span className="flex items-center gap-1.5">
        {t("ขนาดตัวอักษร")} <Info id="size" />
      </span>
      <div role="group" aria-label={t("ขนาดตัวอักษร")} className="grid grid-cols-4 gap-2">
        {SIZES.map((s) => {
          const full = tooBig(sheetOf({ ...recipe.paper, cpi: s.id }, photo?.bitmap));
          return (
            <button
              key={s.id}
              type="button"
              className="btn px-1"
              aria-pressed={!free && recipe.paper.cpi === s.id}
              disabled={full}
              title={
                full
                  ? t("กระดาษใหญ่เกินไปสำหรับตัวเล็กขนาดนี้")
                  : t("กว้างตัวละ {mm} mm", { mm: wideOf(s.id).toFixed(s.id > 30 ? 2 : 1) })
              }
              onClick={() => {
                setOwn(false);
                resize(s.id, s.real);
              }}
            >
              {t(s.name)}
            </button>
          );
        })}
        <button type="button" className="btn px-1" aria-pressed={free} onClick={() => setOwn(true)}>
          {t("เลือกเอง")}
        </button>
      </div>
      {free && (
        <Slide
          name={t("ความกว้างตัวอักษร")}
          hint={t("กระดาษยิ่งเล็ก ยิ่งเลือกตัวเล็กลงได้อีก")}
          value={Math.log2(wideOf(recipe.paper.cpi))}
          min={Math.log2(wideOf(finest(sheet.mm)))}
          max={Math.log2(wideOf(2.5))}
          step="any"
          home={Math.log2(wideOf(START.paper.cpi))}
          show={`${wideOf(recipe.paper.cpi).toFixed(2)} mm`}
          onChange={(v) => {
            const cpi = Math.min(finest(sheet.mm), Math.round((25.4 / 2 ** v) * 10) / 10);
            resize(cpi, onMachine({ ...recipe.paper, cpi }));
          }}
        />
      )}
      {!machine && (
        <p className="text-soft" data-size-note>
          {t("ตัวขนาดนี้ไม่มีในพิมพ์ดีดจริง วาดแล้วดูที่หน้าภาพที่พิมพ์ และส่งออกได้ตามปกติ")}
          {recipe.paper.cpi > 12 &&
            ` ${
              cost.mega > 15
                ? t("ขนาดนี้วาดราว {m} นาที และใช้แรมราว {gb} GB", { m: cost.minutes, gb: cost.gb.toFixed(1) })
                : t("ตัวยิ่งเล็กยิ่งวาดนาน")
            }`}
        </p>
      )}
    </Section>
  );
}
