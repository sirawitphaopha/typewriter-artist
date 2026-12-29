// รายการสไลด์ทั้งหมด หนึ่งฟังก์ชันหนึ่งสไลด์
import { FILES } from "./files";
import type { Made } from "./kit";
import { MACHINE } from "./machine";
import { PHOTO } from "./photo";
import { REAL } from "./real";
import { STROKES } from "./strokes";

export type Slide = { id: string; title: string; text: string[]; make: () => Made | Promise<Made> };
export const GROUPS = [
  { name: "รูปกับกระดาษ", slides: PHOTO },
  { name: "เลือกว่าจะเคาะอะไร", slides: STROKES },
  { name: "พิมพ์ หมึก และเครื่อง", slides: MACHINE },
  { name: "ส่งออกและเริ่มใหม่", slides: FILES },
  { name: "พิมพ์กับเครื่องจริง", slides: REAL },
];
export const SLIDES = GROUPS.flatMap((g) => g.slides);
