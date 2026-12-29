// แถบควบคุมตอนพิมพ์เอง กระดาษใหม่ ระยะบรรทัด ภาษาของแป้นที่กดด้วยเมาส์ และเก็บเป็นรูป
import { Download, FilePlus, LoaderCircle, Undo2, Volume2, VolumeX } from "lucide-react";
import { FIRST_FACE } from "../lib/faces";
import { useState } from "react";
import { engine } from "../engine/client";
import type { Tones } from "../lib/keep";
import { fileDate } from "../lib/label";
import { t } from "../lib/lang";
import { CELL } from "../lib/paper";
import type { Note } from "../scene/hands";
import { Pick } from "./bits";
import { save } from "./save";
import type { Free } from "./useFree";

const GAPS = [
  { id: 1, name: "1" },
  { id: 1.5, name: "1.5" },
  { id: 2, name: "2" },
] as const;
const NOTES: Record<Note, string> = {
  "": "พิมพ์จากแป้นคอมพิวเตอร์ได้เลย หรือกดแป้นบนเครื่องด้วยเมาส์",
  jam: "สุดขอบขวาแล้ว กด Enter หรือคันปัดแคร่เพื่อขึ้นบรรทัดใหม่",
  end: "หมดกระดาษแล้ว กดกระดาษแผ่นใหม่",
};
const PIXELS = 16e6;

type Props = {
  free: Free;
  tones: Tones;
  note: Note;
  count: number;
  thai: boolean;
  setThai: (v: boolean) => void;
  sound: boolean;
  setSound: (v: boolean) => void;
  onGap: (lines: number) => void;
  onNew: () => void;
  onClose: () => void;
  onFail: (e: string) => void;
};
export function FreeBar(p: Props) {
  const { desk } = p.free;
  const [gap, setGap] = useState(desk.gap);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);

  const keep = async () => {
    setBusy(true);
    try {
      const { w, h, mm, line } = desk.sheet;
      const scale = Math.sqrt(PIXELS / (w * h));
      const raw = desk.raw.slice(0, desk.count * 4);
      const { ink, kind: inkKind, paper } = p.tones;
      const look = { ink, inkKind, paper, fonts: [], thai: FIRST_FACE, caption: "", scale };
      const blob = await engine.file({ kind: "png", raw, cell: CELL, line, w, h, mm, ...look }, () => {});
      if (blob) save(blob, `typed-${fileDate(new Date())}.png`);
    } catch (e) {
      p.onFail(`${t("เก็บเป็นรูปไม่สำเร็จ")} ${t(e instanceof Error ? e.message : String(e))}`);
    }
    setBusy(false);
  };

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line bg-panel px-4 py-3" data-freebar>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn" onClick={p.onClose}>
          <Undo2 size={18} /> {t("เลิกพิมพ์เอง")}
        </button>
        <button
          type="button"
          className={sure ? "btn-main" : "btn"}
          onBlur={() => setSure(false)}
          onClick={() => {
            if (p.count > 0 && !sure) return setSure(true);
            setSure(false);
            p.onNew();
          }}
        >
          <FilePlus size={18} /> {sure ? t("ยืนยันทิ้งแผ่นนี้") : t("กระดาษแผ่นใหม่")}
        </button>
        <button
          type="button"
          className="btn"
          disabled={busy || p.count === 0}
          title={p.count ? undefined : t("ยังไม่ได้พิมพ์อะไร")}
          onClick={keep}
        >
          {busy ? <LoaderCircle size={18} className="animate-spin" /> : <Download size={18} />} {t("เก็บเป็นรูป")}
        </button>
        <button
          type="button"
          className="btn px-2"
          aria-label={t("เสียงพิมพ์ดีด")}
          aria-pressed={p.sound}
          title={p.sound ? t("ปิดเสียง") : t("เปิดเสียง")}
          onClick={() => p.setSound(!p.sound)}
        >
          {p.sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-soft">{t("แป้นที่กดด้วยเมาส์")}</span>
        <Pick
          label={t("แป้นที่กดด้วยเมาส์")}
          value={p.thai ? "th" : "en"}
          items={[
            { id: "th", name: t("ตัวไทย") },
            { id: "en", name: t("ตัวอังกฤษ") },
          ]}
          onChange={(v) => p.setThai(v === "th")}
        />
      </div>
      <div className="flex items-center gap-2">
        <span className="text-soft">{t("ระยะบรรทัด")}</span>
        <Pick
          label={t("ระยะบรรทัด")}
          value={gap}
          items={GAPS}
          onChange={(v) => {
            p.onGap(v);
            setGap(v);
          }}
        />
      </div>
      <p role="status" className={`basis-full ${p.note ? "font-medium text-accent" : "text-soft"}`}>
        {t(NOTES[p.note])}
        {!p.note && <span className="ml-3">{t("Shift Tab ไปที่แถบปุ่มนี้ · Esc เลิกพิมพ์เอง")}</span>}
      </p>
    </div>
  );
}
