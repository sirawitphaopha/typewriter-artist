// ใบคำสั่งที่พิมพ์ค้างไว้ แถบชวนพิมพ์ต่อ รายการทุกใบ และข้อความบอกว่ารูปนี้มีใบอื่นค้างอยู่
import { ListChecks, Play, Trash2, X } from "lucide-react";
import { useState } from "react";
import { t } from "../lib/lang";
import { type Progress, siblings } from "../lib/sheets";
import { Sheet } from "./bits";

const say = (p: Progress) =>
  t("พิมพ์ {name} ค้างไว้ {n} จาก {all} บรรทัด ต่อที่รอบ {pass} บรรทัด {row}", {
    name: p.photo,
    n: p.done,
    all: p.total,
    pass: p.pass,
    row: p.row,
  });

type BarProps = { list: Progress[]; off: boolean; onGo: (id: string) => void; onList: () => void; onHide: () => void };
/** บอกใบล่าสุด มีหลายใบก็มีปุ่มดูทั้งหมด */
export function LeftBar({ list, off, onGo, onList, onHide }: BarProps) {
  const [last] = list;
  if (!last) return null;
  return (
    <p role="status" className="flex flex-wrap items-center gap-3 bg-tint px-4 py-2" data-left>
      <ListChecks size={18} className="shrink-0" />
      <span className="grow">{say(last)}</span>
      <button type="button" className="btn-main min-h-8 py-0" disabled={off} onClick={() => onGo(last.id)}>
        <Play size={17} /> {t("พิมพ์ต่อ")}
      </button>
      {list.length > 1 && (
        <button type="button" className="btn min-h-8 py-0" onClick={onList}>
          {t("ดูใบที่ค้างทั้ง {n} ใบ", { n: list.length })}
        </button>
      )}
      <button type="button" className="btn min-h-8 px-2 py-0" aria-label={t("ซ่อนไว้ก่อน")} onClick={onHide}>
        <X size={16} />
      </button>
    </p>
  );
}

type ListProps = {
  list: Progress[];
  off: boolean;
  onGo: (id: string) => void;
  onDrop: (id: string) => void;
  onClose: () => void;
};
export function LeftList({ list, off, onGo, onDrop, onClose }: ListProps) {
  const [sure, setSure] = useState<string | null>(null);
  return (
    <Sheet title={t("ใบคำสั่งที่พิมพ์ค้างไว้")} wide onClose={onClose}>
      <ul className="space-y-2 overflow-y-auto p-5 min-[2000px]:[zoom:1.4]" data-lefts>
        {list.length === 0 && <li className="text-soft">{t("ไม่มีใบที่ค้างแล้ว")}</li>}
        {list.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-line px-4 py-3">
            <div className="min-w-48 flex-1">
              <b className="block font-semibold break-words">
                {p.photo}
                {!!p.strikes && (
                  <span className="ml-2 font-normal text-soft">
                    {t("พิมพ์ {n} ครั้ง", { n: p.strikes.toLocaleString() })}
                  </span>
                )}
              </b>
              <span className="text-soft tabular-nums">
                {t("พิมพ์แล้ว {n} จาก {all} บรรทัด", { n: p.done, all: p.total })}{" "}
                {t("ต่อที่รอบ {pass} บรรทัด {row}", { pass: p.pass, row: p.row })}
              </span>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
                <div className="h-full bg-accent" style={{ width: `${(p.done / Math.max(1, p.total)) * 100}%` }} />
              </div>
            </div>
            <button type="button" className="btn-main" disabled={off} onClick={() => onGo(p.id)}>
              <Play size={17} /> {t("พิมพ์ต่อ")}
            </button>
            <button
              type="button"
              className="btn text-red-700"
              aria-label={t("เลิกทำใบของ {name}", { name: p.photo })}
              title={t("ลบที่ติ๊กไว้ของใบนี้")}
              onBlur={() => setSure(null)}
              onClick={() => (sure === p.id ? onDrop(p.id) : setSure(p.id))}
            >
              {sure === p.id ? t("ยืนยันลบ") : <Trash2 size={17} />}
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

/** รูปเดียวกันมีใบอื่นที่ติ๊กค้างไว้ เช่นขยับแถบความเหมือนแล้วใบเปลี่ยน */
export function Sibling(p: { photo: { key: string; name: string }; id: string; onGo: (id: string) => void }) {
  const [other] = siblings(p.photo, p.id);
  if (!other) return null;
  return (
    <p
      role="status"
      data-sibling
      className="flex flex-wrap items-center gap-3 border-b border-line bg-tint px-5 py-2.5"
    >
      <ListChecks size={18} className="shrink-0" />
      <span className="grow">
        {t("รูปนี้มีอีกใบที่พิมพ์ค้างไว้ {n} จาก {all} บรรทัด ใบที่เปิดอยู่เป็นคนละใบ เพราะค่าที่ตั้งหรือความเหมือนไม่เท่ากัน", {
          n: other.done,
          all: other.total,
        })}
      </span>
      <button type="button" className="btn min-h-8 py-0" onClick={() => p.onGo(other.id)}>
        <Play size={17} /> {t("กลับไปใบนั้น")}
      </button>
    </p>
  );
}
