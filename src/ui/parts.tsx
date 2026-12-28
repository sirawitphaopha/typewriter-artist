// ชิ้นเล็กที่หัวข้อในแผงซ้ายใช้ร่วมกัน
import type { LucideIcon } from "lucide-react";
import { t } from "../lib/lang";
import { clamp } from "../lib/paper";

/** ชื่อของตัวเลือกตามภาษาที่ใช้ กับไอคอนถ้ามี `icons` คือไอคอนของตัวเลือกที่รายการอยู่ไฟล์อื่น */
export const namedBy =
  (icons: Record<string, LucideIcon>) =>
  <T extends { id: string | number; name: string; icon?: LucideIcon }>(list: readonly T[]) =>
    list.map((x) => ({ ...x, name: t(x.name), icon: x.icon ?? icons[x.id] }));

/** ช่องตัวเลข พิมพ์เกินช่วงแล้วปรับเข้าช่วงตอนออกจากช่อง */
export function Num({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <input
      key={value}
      type="number"
      aria-label={label}
      className="field"
      defaultValue={value}
      {...{ min, max }}
      onBlur={(e) => {
        const v = Math.round(Number(e.target.value));
        const next = e.target.value.trim() && Number.isFinite(v) ? clamp(v, min, max) : value;
        e.target.value = String(next);
        if (next !== value) onChange(next);
      }}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
  );
}
