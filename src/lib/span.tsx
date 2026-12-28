// ช่วงเวลาเป็นข้อความ ใช้ทั้งตอนบอกว่าผ่านไปแล้วและตอนบอกว่าเหลืออีกเท่าไหร่
import { t } from "./lang";

export function span(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return s >= 3600
    ? t("{h} ชั่วโมง {m} นาที", { h: Math.floor(s / 3600), m: Math.floor((s % 3600) / 60) })
    : s >= 60
      ? t("{m} นาที {s} วินาที", { m: Math.floor(s / 60), s: s % 60 })
      : t("{s} วินาที", { s });
}
