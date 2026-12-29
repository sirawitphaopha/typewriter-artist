// หน้าส่งออก ห้าชนิด รูปภาพละเอียดได้ถึง 100 ล้านพิกเซล
import { Check, Download, FileCode, FileImage, LoaderCircle, Minus, PenTool, TriangleAlert, X } from "lucide-react";
import { useState } from "react";
import type { Tones } from "../lib/keep";
import { t } from "../lib/lang";
import { CELL } from "../lib/paper";
import { Pick, Sheet, Slide } from "./bits";
import type { Art } from "./useArt";
import { type Exporter, type Kind, labelOf } from "./useExport";

const KINDS = [
  { id: "png", name: "PNG", icon: FileImage },
  { id: "jpeg", name: "JPEG", icon: FileImage },
  { id: "webp", name: "WebP", icon: FileImage },
  { id: "svg", name: "SVG", icon: PenTool },
  { id: "html", name: "HTML", icon: FileCode },
] as const;
const MOST = 100; // ล้านพิกเซล
const START_MEGA = 16;
/** ข้อดีกับข้อเสียของแต่ละชนิด ขนาดไฟล์วัดจากภาพ 109,630 ครั้ง 16 ล้านพิกเซล PNG 26 · JPEG 7.2 · WebP 6.3 · SVG 5.3 · HTML 7.6 MB */
const NOTES: Record<Kind, { good: string[]; bad: string[] }> = {
  png: {
    good: ["คมที่สุด ไม่เสียรายละเอียด", "ทำพื้นหลังโล่งได้", "เห็นเนื้อหมึกครบ"],
    bad: ["ไฟล์ใหญ่สุด ราว 4 เท่าของ JPEG", "ขยายเกินความละเอียดที่เลือกแล้วแตก"],
  },
  jpeg: {
    good: ["เปิดได้ทุกเครื่อง ทุกโปรแกรม", "ไฟล์เล็กกว่า PNG มาก", "เห็นเนื้อหมึกครบ"],
    bad: ["ทำพื้นหลังโล่งไม่ได้", "บีบอัดแล้วรอบตัวอักษรมีรอยจาง ๆ"],
  },
  webp: {
    good: ["ไฟล์รูปที่เล็กที่สุด", "ทำพื้นหลังโล่งได้", "เห็นเนื้อหมึกครบ"],
    bad: ["โปรแกรมเก่าบางตัวเปิดไม่ได้", "ด้านยาวได้ไม่เกิน 16,383 พิกเซล"],
  },
  svg: {
    good: ["ขยายแค่ไหนก็คม", "แก้ต่อในโปรแกรมวาดเส้นได้", "ทำพื้นหลังโล่งได้"],
    bad: ["ไม่มีเนื้อหมึก ได้แค่สีกับน้ำหนักมือ", "ตัวอักษรหลักแสนตัวแล้วเปิดช้า"],
  },
  html: {
    good: ["ลากคลุมและคัดลอกตัวอักษรได้", "เปิดในเบราว์เซอร์ได้เลย ฟอนต์อยู่ในไฟล์", "ทำพื้นหลังโล่งได้"],
    bad: ["ไม่มีเนื้อหมึก ได้แค่สีกับน้ำหนักมือ", "ใช้เป็นรูปไม่ได้ ต้องเปิดด้วยเบราว์เซอร์"],
  },
};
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
  const { w, h } = art.sheet;
  const flat = kind === "svg" || kind === "html";
  // WebP กว้างหรือสูงได้ไม่เกิน 16,383 พิกเซล
  const longest = (kind === "webp" ? 16_383 : 32_767) / Math.max(w, h);
  const scale = Math.min(Math.sqrt((mega * 1e6) / (w * h)), longest);
  const pw = Math.floor(w * scale);
  const ph = Math.round((h * pw) / w);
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
        <Pick label={t("ชนิดไฟล์")} value={kind} items={KINDS} onChange={change(setKind)} />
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
