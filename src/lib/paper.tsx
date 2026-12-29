// กระดาษ ขนาดตัวอักษร และค่าที่ใช้วาด

import { gigs } from "./room";

export const CELL = 10; // หนึ่งช่องพิมพ์กว้าง 10 พิกเซลตอนคำนวณ
/** แถบข้อมูลใต้ภาพของไฟล์ส่งออก สูงกี่ส่วนของความกว้าง */
export const STRIP = 0.04;

export type PaperId = "a5" | "a4" | "a3" | "square" | "photo" | "custom";
export const PAPERS: { id: PaperId; name: string; mm: [number, number] }[] = [
  { id: "a5", name: "A5", mm: [148, 210] },
  { id: "a4", name: "A4", mm: [210, 297] },
  { id: "a3", name: "A3", mm: [297, 420] },
  { id: "square", name: "จัตุรัส", mm: [210, 210] },
  { id: "photo", name: "ตามสัดส่วนรูป", mm: [210, 297] },
  { id: "custom", name: "กำหนดเอง", mm: [210, 297] },
];

/** cpi คือกี่ตัวต่อนิ้ว · long คือด้านยาวเป็น mm ของกระดาษที่ตามสัดส่วนรูป */
export type Paper = {
  id: PaperId;
  custom: [number, number];
  turn: "auto" | "tall" | "wide";
  cpi: number;
  long: number;
};

/** real คือขนาดที่มีในพิมพ์ดีดจริง */
export const SIZES = [
  { id: 60, name: "จิ๋วสุด", real: false },
  { id: 30, name: "จิ๋ว", real: false },
  { id: 20, name: "เล็กมาก", real: false },
  { id: 12, name: "เล็ก", real: true },
  { id: 10, name: "ปกติ", real: true },
  { id: 5, name: "ใหญ่", real: false },
  { id: 2.5, name: "ใหญ่มาก", real: false },
] as const;
/** พิมพ์ดีดจริงมีแค่ 10 กับ 12 ตัวต่อนิ้ว ขนาดอื่นดูกับส่งออกได้ แต่พิมพ์บนเครื่องไม่ได้ */
export const onMachine = (p: Paper) => SIZES.some((s) => s.id === p.cpi && s.real);
/** ขนาดตัวของเครื่องจริงที่ใกล้ขนาดนี้ที่สุด */
export const nearMachine = (cpi: number) => (cpi >= 11 ? 12 : 10);
/** ตัวหนึ่งกว้างกี่ mm */
export const wideOf = (cpi: number) => 25.4 / cpi;
/** กระดาษที่คิดไหว เกินนี้หน่วยความจำของเบราว์เซอร์ไม่พอ */
const MOST = 60e6;
export const tooBig = (s: Sheet) => s.w * s.h > MOST;
/** ตัวเล็กสุดที่กระดาษนี้คิดไหว เป็นกี่ตัวต่อนิ้ว ปัดลงให้เหลือเผื่อ */
export const finest = ([w, h]: readonly [number, number]) =>
  Math.floor((25.4 / CELL) * Math.sqrt(MOST / (w * h)) * 10 - 1) / 10;
/** ภาพนี้ใช้แรมกี่ GB และวาดราวกี่นาที วัดจาก A4 ขนาดจิ๋วสุดบนคอมบ้าน */
export const costOf = (s: Sheet) => {
  const mega = (s.w * s.h) / 1e6;
  return { mega, gb: gigs(s.w, s.h), minutes: Math.max(1, Math.round(mega / 16)) };
};
export type Crop = { mode: "fit" | "fill"; margin: number; zoom: number; x: number; y: number };

export const KNOBS = [
  { id: "bright", name: "ความสว่าง" },
  { id: "contrast", name: "ความต่างของมืดกับสว่าง" },
  { id: "edges", name: "ความชัดของเส้น" },
  { id: "local", name: "ดึงแสงเงาที่ซ่อนอยู่" },
  { id: "depth", name: "ความเข้มของส่วนมืด" },
  { id: "tone", name: "เน้นแสงเงามากกว่าเส้น" },
  { id: "variety", name: "ความหลากหลายของตัวอักษร" },
] as const;
export type KnobId = (typeof KNOBS)[number]["id"];
export type Knobs = Record<KnobId, number>;

/** split คือดูความต่างสีแรงแค่ไหน · ตัวแรกคือค่าตั้งต้นของภาพใหม่ */
export const PRESETS: { id: string; name: string; split: number; knobs: Knobs }[] = [
  {
    id: "soft",
    name: "นุ่มแบบรูปถ่าย",
    split: 0,
    knobs: { bright: 0.5, contrast: 0.5, edges: 0.1, local: 0.1, depth: 0.85, tone: 0.7, variety: 0.5 },
  },
  {
    id: "view",
    name: "คมแบบลายเส้น",
    split: 1,
    knobs: { bright: 0.55, contrast: 0.5, edges: 0.5, local: 0.5, depth: 0.7, tone: 0.6, variety: 0.5 },
  },
  {
    id: "face",
    name: "คน",
    split: 1,
    knobs: { bright: 0.3, contrast: 0.4, edges: 0.7, local: 0.2, depth: 0.55, tone: 0.5, variety: 0.5 },
  },
];

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** ขนาดกระดาษจริงเป็นมิลลิเมตร หมุนตามรูปแล้ว */
export function paperMm(p: Paper, photo?: { width: number; height: number } | null): [number, number] {
  const [a, b] = p.id === "custom" ? p.custom : (PAPERS.find((x) => x.id === p.id)?.mm ?? [210, 297]);
  if (p.id === "custom") return [a, b];
  if (p.id === "photo") {
    if (!photo) return [a, b];
    const k = p.long / Math.max(photo.width, photo.height);
    return [Math.max(20, photo.width * k), Math.max(20, photo.height * k)];
  }
  const wide = p.turn === "wide" || (p.turn === "auto" && !!photo && photo.width > photo.height);
  return wide ? [Math.max(a, b), Math.min(a, b)] : [Math.min(a, b), Math.max(a, b)];
}

export type Sheet = { mm: [number, number]; w: number; h: number; line: number; lineExact: number; perMm: number };

/** กระดาษเป็นพิกเซลที่ใช้คำนวณ */
export function sheetOf(p: Paper, photo?: { width: number; height: number } | null): Sheet {
  const mm = paperMm(p, photo);
  const perMm = (CELL * p.cpi) / 25.4;
  // เครื่องจริง 6 บรรทัดต่อนิ้ว ขนาดที่ไม่มีเครื่องจริงใช้สัดส่วนเดียวกับตัวปกติ
  const line = (CELL * (onMachine(p) ? p.cpi : 10)) / 6;
  return {
    mm,
    perMm,
    w: Math.round(mm[0] * perMm),
    h: Math.round(mm[1] * perMm),
    line: Math.round(line),
    lineExact: line,
  };
}

export type Place = { box: [number, number, number, number]; img: [number, number, number, number] };

/** ส่วนของรูปที่อยู่ในกรอบ ซ้าย บน กว้าง สูง คิดเป็นสัดส่วนของรูปเต็ม */
export type Part = [number, number, number, number];
export const WHOLE: Part = [0, 0, 1, 1];
export const partOf = ({ box, img }: Place): Part => [
  (box[0] - img[0]) / img[2],
  (box[1] - img[1]) / img[3],
  box[2] / img[2],
  box[3] / img[3],
];

/** ขอบขาวกว้างสุดของกระดาษนี้เป็น mm ต้องเหลือที่ให้รูปอย่างน้อย 30 */
export const mostMargin = (mm: readonly [number, number]) => Math.max(0, Math.min(...mm) / 2 - 15);

/** กรอบที่รูปอยู่บนกระดาษ กับตำแหน่งรูปเต็มที่วางใต้กรอบนั้น */
export function place(sheet: Sheet, crop: Crop, photo: { width: number; height: number }): Place {
  const m = Math.round(clamp(crop.margin, 0, mostMargin(sheet.mm)) * sheet.perMm);
  const [bw, bh] = [sheet.w - m * 2, sheet.h - m * 2];
  if (crop.mode === "fit") {
    const k = Math.min(bw / photo.width, bh / photo.height);
    const [w, h] = [Math.max(24, Math.round(photo.width * k)), Math.max(24, Math.round(photo.height * k))];
    const [x, y] = [Math.round((sheet.w - w) / 2), Math.round((sheet.h - h) / 2)];
    return { box: [x, y, w, h], img: [x, y, w, h] };
  }
  const k = Math.max(bw / photo.width, bh / photo.height) * Math.max(1, crop.zoom);
  const [w, h] = [photo.width * k, photo.height * k];
  return { box: [m, m, bw, bh], img: [m + (bw - w) * crop.x, m + (bh - h) * crop.y, w, h] };
}
