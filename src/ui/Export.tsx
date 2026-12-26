// หน้าส่งออก ห้าชนิด รูปภาพละเอียดได้ถึง 100 ล้านพิกเซล
import { Check, Download, LoaderCircle, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { engine } from "../engine/client";
import fontUrl from "../fonts/CourierPrime.ttf?url";
import type { Tones } from "../lib/keep";
import { CELL } from "../lib/paper";
import { Pick, Sheet, Slide } from "./bits";
import type { Art } from "./useArt";

const KINDS = [
  { id: "png", name: "PNG" },
  { id: "jpeg", name: "JPEG" },
  { id: "webp", name: "WebP" },
  { id: "svg", name: "SVG" },
  { id: "html", name: "HTML" },
] as const;
type Kind = (typeof KINDS)[number]["id"];
const MOST = 100; // ล้านพิกเซล
const NOTES: Record<Kind, string> = {
  png: "ภาพคมที่สุด ไม่เสียรายละเอียด",
  jpeg: "ไฟล์เล็ก เปิดได้ทุกที่ ทำพื้นหลังโล่งไม่ได้",
  webp: "ไฟล์เล็กกว่า JPEG และทำพื้นหลังโล่งได้",
  svg: "เก็บเส้นตัวอักษรจริง ขยายแค่ไหนก็ไม่แตก",
  html: "หน้าเว็บที่เป็นข้อความจริง ลากคลุมตัวอักษรได้ ทุกตัวหมึกเข้มเท่ากัน",
};

async function inlineFont() {
  const blob = await (await fetch(fontUrl)).blob();
  return new Promise<string>((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).replace(/^data:[^;]*/, "data:font/ttf"));
    r.onerror = () => fail(new Error("อ่านฟอนต์ไม่ได้"));
    r.readAsDataURL(blob);
  });
}

function save(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}

const size = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.ceil(n / 1e3)} KB`);

type State = { at: "idle" } | { at: "busy"; done: number } | { at: "ok"; text: string } | { at: "bad"; text: string };
type Props = { art: Art; count: number; tones: Tones; onClose: () => void };
export function Export({ art, count, tones, onClose }: Props) {
  const [kind, setKind] = useState<Kind>("png");
  const [mega, setMega] = useState(16);
  const [clear, setClear] = useState(false);
  const [s, setS] = useState<State>({ at: "idle" });
  const { w, h, mm } = art.sheet;
  const flat = kind === "svg" || kind === "html";
  // WebP กว้างหรือสูงได้ไม่เกิน 16,383 พิกเซล
  const longest = (kind === "webp" ? 16_383 : 32_767) / Math.max(w, h);
  const scale = Math.min(Math.sqrt((mega * 1e6) / (w * h)), longest);
  const pw = Math.floor(w * scale);
  const ph = Math.round((h * pw) / w);
  const see = kind !== "jpeg" && clear;

  const go = async () => {
    setS({ at: "busy", done: 0 });
    try {
      const job = {
        kind,
        raw: art.raw.slice(0, count * 4),
        cell: CELL,
        line: art.sheet.line,
        w,
        h,
        mm,
        ink: tones.ink,
        paper: see ? null : tones.paper,
        fontUrl: kind === "html" ? await inlineFont() : "",
        scale: pw / w,
      };
      const blob = await engine.file(job, (done) => setS({ at: "busy", done }));
      save(blob, `${art.photo.name}-seed${art.recipe.seed}.${kind === "jpeg" ? "jpg" : kind}`);
      setS({ at: "ok", text: `ส่งออกแล้ว ขนาดไฟล์ ${size(blob.size)}` });
    } catch (e) {
      setS({ at: "bad", text: `ส่งออกไม่สำเร็จ ${e instanceof Error ? e.message : String(e)}` });
    }
  };
  const change =
    <V,>(f: (v: V) => void) =>
    (v: V) => {
      f(v);
      if (s.at !== "busy") setS({ at: "idle" });
    };

  return (
    <Sheet title="ส่งออกภาพ" onClose={onClose}>
      <div className="space-y-4 overflow-y-auto p-5">
        <Pick label="ชนิดไฟล์" value={kind} items={KINDS} onChange={change(setKind)} />
        <p className="text-soft">{NOTES[kind]}</p>
        {!flat && (
          <div>
            <Slide
              name="ความละเอียด"
              value={mega}
              show={`${mega} ล้านพิกเซล`}
              min={1}
              max={MOST}
              step={1}
              onChange={change(setMega)}
            />
            <div className="mt-1 grid grid-cols-4 gap-1.5">
              {[8, 16, 50, MOST].map((m) => (
                <button
                  key={m}
                  type="button"
                  className="btn"
                  aria-pressed={mega === m}
                  onClick={() => change(setMega)(m)}
                >
                  {m === MOST ? "สูงสุด 100" : m}
                </button>
              ))}
            </div>
            <p className="mt-2 text-soft tabular-nums">
              {pw.toLocaleString()} × {ph.toLocaleString()} พิกเซล ตัวอักษรหนึ่งตัวกว้าง {Math.round((CELL * pw) / w)} พิกเซล
            </p>
          </div>
        )}
        <label className={`flex items-center gap-2.5 ${kind === "jpeg" ? "text-soft" : "cursor-pointer"}`}>
          <input
            type="checkbox"
            className="size-4 accent-accent"
            checked={see}
            disabled={kind === "jpeg"}
            onChange={(e) => change(setClear)(e.target.checked)}
          />
          พื้นหลังโล่ง มีแต่หมึก {kind === "jpeg" && "(JPEG ไม่รองรับ)"}
        </label>
        <button type="button" className="btn-main w-full" disabled={s.at === "busy"} onClick={go}>
          {s.at === "busy" ? <LoaderCircle size={18} className="animate-spin" /> : <Download size={18} />}
          {s.at === "busy" ? (s.done < 0.99 ? `กำลังพิมพ์ลงไฟล์ ${Math.round(s.done * 100)}%` : "กำลังบีบอัดไฟล์…") : "ส่งออก"}
        </button>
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
      </div>
    </Sheet>
  );
}
