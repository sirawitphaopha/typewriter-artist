// ทุกครั้งที่วาดเก็บ seed ไว้ให้เอง กดกลับไปอันเก่าได้
import { Trash2 } from "lucide-react";
import { useState } from "react";
import type { Seed } from "../lib/keep";

type Props = { list: Seed[]; now: string; photoKey: string; onOpen: (s: Seed) => void; onDrop: (id: string) => void };
export function Seeds({ list, now, photoKey, onOpen, onDrop }: Props) {
  const [sure, setSure] = useState("");
  if (list.length === 0) return <p className="text-soft">วาดเมื่อไหร่ เลข seed กับค่าที่ตั้งไว้จะเก็บที่นี่ให้เอง</p>;
  return (
    <ul className="max-h-72 space-y-1.5 overflow-y-auto pr-1" aria-label="seed ที่เคยวาด">
      {list.map((s) => {
        const other = s.photoKey !== photoKey;
        return (
          <li key={s.id} className="flex items-stretch gap-1.5">
            <button
              type="button"
              className="btn min-w-0 grow justify-start gap-3 py-1.5 text-left"
              aria-pressed={s.id === now}
              disabled={other}
              title={other ? `เปิดรูป ${s.photo} ก่อน ถึงจะกลับไปภาพนี้ได้` : "กลับไปภาพนี้"}
              onClick={() => onOpen(s)}
            >
              <span className="grid size-12 shrink-0 place-items-center bg-white">
                <img src={s.thumb} alt="" className="max-h-12 max-w-12" />
              </span>
              <span className="min-w-0">
                <span className="block font-semibold tabular-nums">{s.seed}</span>
                <span className="block truncate text-[13px] font-normal text-soft">
                  {other ? `ใช้กับรูป ${s.photo}` : s.photo}
                </span>
              </span>
            </button>
            <button
              type="button"
              className={`btn px-2 text-red-700 ${sure === s.id ? "font-semibold" : ""}`}
              aria-label={`ลบ seed ${s.seed}`}
              onBlur={() => setSure("")}
              onClick={() => (sure === s.id ? onDrop(s.id) : setSure(s.id))}
            >
              {sure === s.id ? "ยืนยันลบ" : <Trash2 size={16} />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
