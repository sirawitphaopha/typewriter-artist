// กระดาษ ขนาดตัวอักษร และค่าที่ใช้วาด

export const CELL = 10; // หนึ่งช่องพิมพ์กว้าง 10 พิกเซลตอนคำนวณ

export type PaperId = "a5" | "a4" | "a3" | "square" | "custom";
export const PAPERS: { id: PaperId; name: string; mm: [number, number] }[] = [
  { id: "a5", name: "A5", mm: [148, 210] },
  { id: "a4", name: "A4", mm: [210, 297] },
  { id: "a3", name: "A3", mm: [297, 420] },
  { id: "square", name: "จัตุรัส", mm: [210, 210] },
  { id: "custom", name: "กำหนดเอง", mm: [210, 297] },
];

export type Paper = { id: PaperId; custom: [number, number]; turn: "auto" | "tall" | "wide"; cpi: 10 | 12 };
export type Crop = { mode: "fit" | "fill"; margin: number; zoom: number; x: number; y: number };

export const KNOBS = [
  { id: "bright", name: "ความสว่าง", hint: "มากขึ้นแล้วส่วนมืดน้อยลง" },
  { id: "contrast", name: "ความต่างของมืดกับสว่าง", hint: "มากขึ้นแล้วเหลือแต่ดำกับขาว" },
  { id: "edges", name: "ความชัดของเส้น", hint: "เน้นขอบและรายละเอียดเล็ก" },
  { id: "local", name: "ดึงแสงเงาที่ซ่อนอยู่", hint: "เห็นรายละเอียดในส่วนที่มืดจัดหรือสว่างจัด" },
  { id: "depth", name: "ความเข้มของส่วนมืด", hint: "น้อยลงแล้วส่วนมืดยังเห็นเป็นตัวอักษร" },
  { id: "tone", name: "เน้นแสงเงามากกว่าเส้น", hint: "มากขึ้นแล้วภาพนุ่ม น้อยลงแล้วเส้นคม" },
  { id: "variety", name: "ความหลากหลายของตัวอักษร", hint: "มากขึ้นแล้วใช้ตัวอักษรหลายแบบขึ้น" },
] as const;
export type KnobId = (typeof KNOBS)[number]["id"];
export type Knobs = Record<KnobId, number>;

export const PRESETS: { id: string; name: string; knobs: Knobs }[] = [
  {
    id: "view",
    name: "วิวและตึก",
    knobs: { bright: 0.55, contrast: 0.5, edges: 0.5, local: 0.5, depth: 0.7, tone: 0.6, variety: 0.5 },
  },
  {
    id: "face",
    name: "คน",
    knobs: { bright: 0.3, contrast: 0.4, edges: 0.7, local: 0.2, depth: 0.55, tone: 0.5, variety: 0.5 },
  },
];

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** ขนาดกระดาษจริงเป็นมิลลิเมตร หมุนตามรูปแล้ว */
export function paperMm(p: Paper, photo?: { width: number; height: number } | null): [number, number] {
  const [a, b] = p.id === "custom" ? p.custom : (PAPERS.find((x) => x.id === p.id)?.mm ?? [210, 297]);
  if (p.id === "custom") return [a, b];
  const wide = p.turn === "wide" || (p.turn === "auto" && !!photo && photo.width > photo.height);
  return wide ? [Math.max(a, b), Math.min(a, b)] : [Math.min(a, b), Math.max(a, b)];
}

export type Sheet = { mm: [number, number]; w: number; h: number; line: number; perMm: number };

/** กระดาษเป็นพิกเซลที่ใช้คำนวณ */
export function sheetOf(p: Paper, photo?: { width: number; height: number } | null): Sheet {
  const mm = paperMm(p, photo);
  const perMm = (CELL * p.cpi) / 25.4;
  return {
    mm,
    perMm,
    w: Math.round(mm[0] * perMm),
    h: Math.round(mm[1] * perMm),
    line: Math.round((CELL * p.cpi) / 6),
  };
}

export type Place = { box: [number, number, number, number]; img: [number, number, number, number] };

/** กรอบที่รูปอยู่บนกระดาษ กับตำแหน่งรูปเต็มที่วางใต้กรอบนั้น */
export function place(sheet: Sheet, crop: Crop, photo: { width: number; height: number }): Place {
  const m = Math.round(clamp(crop.margin, 0, Math.min(...sheet.mm) / 2 - 15) * sheet.perMm);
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
