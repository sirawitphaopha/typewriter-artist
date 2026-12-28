// กระดาษ ขนาดตัวอักษร และค่าที่ใช้วาด

export const CELL = 10; // หนึ่งช่องพิมพ์กว้าง 10 พิกเซลตอนคำนวณ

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
const MOST = 30e6;
export const tooBig = (s: Sheet) => s.w * s.h > MOST;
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

/** กรอบที่รูปอยู่บนกระดาษ กับตำแหน่งรูปเต็มที่วางใต้กรอบนั้น */
export function place(sheet: Sheet, crop: Crop, photo: { width: number; height: number }): Place {
  const m = Math.round(clamp(crop.margin, 0, Math.max(0, Math.min(...sheet.mm) / 2 - 15)) * sheet.perMm);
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
