// หน้าส่งออก ห้าชนิด รูปภาพละเอียดได้ถึง 100 ล้านพิกเซล
import { Check, Download, FileCode, FileImage, LoaderCircle, Minus, PenTool, TriangleAlert, X } from "lucide-react";
import { useState } from "react";
import type { Tones } from "../lib/keep";
import { type Kind, KINDS, NOTES } from "../lib/kinds";
import { t } from "../lib/lang";
import { CELL } from "../lib/paper";
import { Pick, Sheet, Slide } from "./bits";
import type { Art } from "./useArt";
import { type Exporter, labelOf, sizeOf } from "./useExport";

const ICONS = { png: FileImage, jpeg: FileImage, webp: FileImage, svg: PenTool, html: FileCode };
const CHOICES = KINDS.map((k) => ({ ...k, icon: ICONS[k.id] }));
const MOST = 100; // ล้านพิกเซล
const START_MEGA = 16;
const POINTS = [
  { id: "good", name: "ข้อดี", icon: Check, color: "text-green-700" },
  { id: "bad", name: "ข้อเสีย", icon: Minus, color: "text-red-700" },
] as const;
/** ทุกชนิดซ้อนอยู่ที่เดียวกัน เห็นเฉพาะชนิดที่เลือก หน้าต่างจึงสูงเท่าเดิมไม่ว่าเลือกอะไร */
function Notes({ kind }: { kind: Kind }) {
  return (
    <div className="grid" data-notes>
      {KINDS.map((k) => (
        <div
          key={k.id}
          aria-hidden={k.id !== kind}
          className={`col-start-1 row-start-1 grid grid-cols-2 gap-4 rounded-lg border border-line px-4 py-3 ${k.id === kind ? "" : "invisible"}`}
        >
          {POINTS.map((p) => (
            <div key={p.id}>
              <p className={`font-semibold ${p.color}`}>{t(p.name)}</p>
              <ul className="mt-1 space-y-1">
                {NOTES[k.id][p.id].map((s) => (
                  <li key={s} className="flex gap-1.5">
                    <p.icon size={16} className={`mt-1 shrink-0 ${p.color}`} /> <span>{t(s)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

type Props = { art: Art; count: number; tones: Tones; out: Exporter; onClose: () => void };
export function Export({ art, count, tones, out, onClose }: Props) {
  const [kind, setKind] = useState<Kind>("png");
  const [mega, setMega] = useState(START_MEGA);
  const [clear, setClear] = useState(false);
  const [signed, setSigned] = useState(false);
  const s = out.state;
  const { w } = art.sheet;
  const flat = kind === "svg" || kind === "html";
  const { pw, ph } = sizeOf(art.sheet, mega, kind, signed);
  const see = kind !== "jpeg" && clear;

  const go = () => void out.start({ art, count, tones, kind, width: pw, clear: see, signed });
  const change =
    <V,>(f: (v: V) => void) =>
    (v: V) => {
      f(v);
      out.reset();
    };

  return (
    <Sheet title={t("ส่งออกภาพ")} onClose={onClose}>
      <div className="min-h-0 space-y-4 overflow-y-auto p-5">
        <Pick label={t("ชนิดไฟล์")} value={kind} items={CHOICES} onChange={change(setKind)} />
        <Notes kind={kind} />
        <div>
          <Slide
            name={t("ความละเอียด")}
            value={mega}
            show={flat ? t("คมทุกขนาด ไม่ต้องเลือก") : t("{n} ล้านพิกเซล", { n: mega })}
            min={1}
            max={MOST}
            home={START_MEGA}
            step={1}
            disabled={flat}
            onChange={change(setMega)}
          />
          <div className="mt-1 grid grid-cols-4 gap-2">
            {[8, 16, 50, MOST].map((m) => (
              <button
                key={m}
                type="button"
                className="btn"
                aria-pressed={!flat && mega === m}
                disabled={flat}
                onClick={() => change(setMega)(m)}
              >
                {m === MOST ? t("สูงสุด 100") : m}
              </button>
            ))}
          </div>
          <p className="mt-2 text-soft tabular-nums">
            {flat
              ? t("เก็บเป็นตัวอักษร ไม่ใช่พิกเซล")
              : t("{w} × {h} พิกเซล ตัวอักษรหนึ่งตัวกว้าง {n} พิกเซล", {
                  w: pw.toLocaleString(),
                  h: ph.toLocaleString(),
                  n: Math.round((CELL * pw) / w),
                })}
          </p>
        </div>
        <label className={`flex items-center gap-2.5 ${kind === "jpeg" ? "text-soft" : "cursor-pointer"}`}>
          <input
            type="checkbox"
            className="size-4 accent-accent"
            checked={see}
            disabled={kind === "jpeg"}
            onChange={(e) => change(setClear)(e.target.checked)}
          />
          {t("พื้นหลังโล่ง มีแต่หมึก")} {kind === "jpeg" && t("(JPEG ไม่รองรับ)")}
        </label>
        <label className="flex cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            className="size-4 accent-accent"
            checked={signed}
            onChange={(e) => change(setSigned)(e.target.checked)}
          />
          {t("พิมพ์ข้อมูลไว้ใต้ภาพด้วย")}
        </label>
        <div className="text-soft" data-label>
          <p>{t("ทุกไฟล์มีข้อมูลนี้ติดไปให้")}</p>
          <ul className="mt-1 grid list-disc grid-cols-2 gap-x-6 pl-5">
            {labelOf(art, count, tones).items.map((s) => (
              <li key={s} className="break-words first:col-span-2">
                {s}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <footer data-go className="space-y-2 border-t border-line px-5 py-3">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-main grow-[99]" disabled={s.at === "busy"} onClick={go}>
            {s.at === "busy" ? <LoaderCircle size={18} className="animate-spin" /> : <Download size={18} />}
            {s.at !== "busy"
              ? t("ส่งออก")
              : s.done < 0.99
                ? t("กำลังพิมพ์ลงไฟล์ {n}%", { n: Math.round(s.done * 100) })
                : t("กำลังบีบอัดไฟล์…")}
          </button>
          {s.at === "busy" && (
            <button type="button" className="btn grow" onClick={out.stop}>
              <X size={18} /> {t("หยุดส่งออก")}
            </button>
          )}
        </div>
        <div className="min-h-7">
          {s.at === "ok" && (
            <p role="status" className="flex items-center gap-2 text-green-700">
              <Check size={18} /> {s.text}
            </p>
          )}
          {s.at === "bad" && (
            <p role="alert" className="flex items-start gap-2 text-red-700">
              <TriangleAlert size={18} className="mt-1 shrink-0" /> {s.text}
            </p>
          )}
          {s.at === "busy" && <p className="text-soft">{t("ปิดหน้าต่างนี้ไปทำอย่างอื่นได้ เสร็จแล้วไฟล์ลงเครื่องเอง")}</p>}
        </div>
      </footer>
    </Sheet>
  );
}
