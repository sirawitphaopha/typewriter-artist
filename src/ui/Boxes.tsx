// หน้าต่างทุกบานของหน้าหลัก เปิดได้ทีละบาน และปิดแล้วทำอะไรต่อ
import type { Tones } from "../lib/keep";
import { dropLeft, type Progress, readLeft } from "../lib/sheets";
import { CropBox } from "./CropBox";
import { Export } from "./Export";
import { GuideView } from "./GuideView";
import { LeftList } from "./Left";
import { ToneBox } from "./ToneBox";
import { Typeable } from "./Typeable";
import type { Exporter } from "./useExport";
import type { Studio } from "./useStudio";

/** ว่างคือไม่มีหน้าต่างเปิดอยู่ */
export type Box = "" | "crop" | "tone" | "export" | "guide" | "left";
type Props = {
  s: Studio;
  box: Box;
  setBox: (b: Box) => void;
  tones: Tones;
  out: Exporter;
  /** ใบคำสั่งที่ทำค้างไว้ */
  left: Progress[];
  setLeft: (list: Progress[]) => void;
  /** ซ่อนแถบชวนพิมพ์ต่อ */
  setQuiet: (v: boolean) => void;
  goLeft: (id: string) => void;
};
export function Boxes({ s, box, setBox, tones, out, left, setLeft, setQuiet, goLeft }: Props) {
  const { photo, recipe, setRecipe, art, busy, run, count } = s;
  return (
    <>
      {box === "crop" && photo && (
        <CropBox
          key={photo.key}
          {...{ photo }}
          paper={recipe.paper}
          crop={recipe.crop}
          onClose={() => setBox("")}
          onDone={(crop) => {
            const r = { ...recipe, crop };
            setRecipe(r);
            setBox("");
            void run(photo, r);
          }}
          onTone={(crop) => {
            setRecipe({ ...recipe, crop });
            setBox("tone");
          }}
        />
      )}
      {box === "tone" && photo && (
        <ToneBox
          key={photo.key}
          {...{ photo, recipe }}
          onClose={() => setBox("")}
          onDone={(d) => {
            const r = { ...recipe, ...d };
            setRecipe(r);
            setBox("");
            void run(photo, r);
          }}
        />
      )}
      {box === "guide" && art && !art.recipe.real && (
        <Typeable
          {...{ art, count, tones }}
          countOf={s.countOf}
          onClose={() => setBox("")}
          onUse={s.adopt}
          onGo={goLeft}
        />
      )}
      {box === "guide" && art?.recipe.real && (
        <GuideView
          {...{ art, count, tones }}
          onTick={s.keepGuide}
          onGo={goLeft}
          onClose={() => {
            setBox("");
            const rest = readLeft();
            setLeft(rest);
            setQuiet(rest.length < 2); // ใบเดียวคือใบที่เพิ่งปิด ไม่ต้องชวนซ้ำ
          }}
        />
      )}
      {box === "left" && (
        <LeftList
          list={left}
          off={!s.ready || !!busy}
          onGo={goLeft}
          onDrop={(id) => {
            dropLeft(id);
            setLeft(readLeft());
          }}
          onClose={() => setBox("")}
        />
      )}
      {box === "export" && art && <Export {...{ art, count, tones, out }} onClose={() => setBox("")} />}
    </>
  );
}
