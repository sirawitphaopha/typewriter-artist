// ฟอนต์พิมพ์ดีดไทยที่ใช้วาดได้ พร้อมเครดิต ไฟล์อยู่ src/fonts/thai/<id>.ttf · ไม่ได้เลือกคือ typist ภาพของ seed เดิมจึงเหมือนเดิม
import type { Letters } from "./recipe";

export const FACES = [
  { id: "typist", name: "Tlwg Typist", say: "เส้นบาง แบบที่ใช้มาตั้งแต่แรก" },
  { id: "typist-bold", name: "Tlwg Typist หนา", say: "เส้นหนา ส่วนมืดดำแน่น" },
  { id: "typo", name: "Tlwg Typo", say: "แบบพิมพ์ดีดไฟฟ้า" },
  { id: "typo-bold", name: "Tlwg Typo หนา", say: "พิมพ์ดีดไฟฟ้า เส้นหนา" },
  { id: "typewriter", name: "Tlwg Typewriter", say: "แบบจอคอมเก่า" },
  { id: "typewriter-bold", name: "Tlwg Typewriter หนา", say: "จอคอมเก่า เส้นหนา" },
  { id: "mono", name: "Tlwg Mono", say: "คล้าย Typewriter" },
  { id: "mono-bold", name: "Tlwg Mono หนา", say: "คล้าย Typewriter เส้นหนา" },
  { id: "pimpdeed", name: "PS Pimpdeed", say: "พิมพ์ดีดราชการ รุ่นแรก" },
  { id: "pimpdeed-2", name: "PS Pimpdeed II", say: "พิมพ์ดีดไฟฟ้า ตัวผอมสูง" },
  { id: "pimpdeed-2-medium", name: "PS Pimpdeed II กลาง", say: "พิมพ์ดีดไฟฟ้า เส้นกลาง" },
  { id: "pimpdeed-2-new", name: "PS Pimpdeed II ใหม่", say: "รุ่นปรับปรุงของแบบ II" },
  { id: "pimpdeed-3", name: "PS Pimpdeed III", say: "พิมพ์ดีดไฟฟ้า ตัวเล็กในช่อง" },
  { id: "muekmod", name: "หมึกหมด", say: "ผ้าหมึกใกล้หมด ตัวแหว่ง" },
  { id: "muekmod-bold", name: "หมึกหมด หนา", say: "หมึกใหม่ ตัวเต็ม เส้นหนา" },
] as const;
export type Face = (typeof FACES)[number]["id"];
/** ฟอนต์ไทยที่ภาพใช้ null คืออังกฤษล้วน */
export type Thai = Face | null;
export const FIRST_FACE: Face = "typist";
export const faceOf = (l: Letters): Thai =>
  l.script === "en" ? null : (FACES.find((f) => f.id === l.face)?.id ?? FIRST_FACE);

const files = import.meta.glob<string>("../fonts/thai/*.ttf", { query: "?url", import: "default", eager: true });
export const faceUrl = (id: Face) => files[`../fonts/thai/${id}.ttf`]!;

/** เครดิตของทุกฟอนต์ file คือชื่อไฟล์สัญญาที่ไปกับเว็บ */
export const CREDITS = [
  {
    name: "Tlwg Typist, Typo, Typewriter, Mono",
    by: "Theppitak Karoonboonyanan, Poonlap Veerathanabutr (TLWG)",
    url: "https://github.com/tlwg/fonts-tlwg",
    license: "GPL 2+",
    file: "tlwg.txt",
  },
  {
    name: "PS Pimpdeed, II, II กลาง, III",
    by: "ทัชชี่ (Pongsathorn Sraouthai)",
    url: "https://www.f0nt.com/release/ps-pimpdeed-family/",
    license: "ฟอนต์.คอม",
    file: "ps-pimpdeed.txt",
  },
  {
    name: "PS Pimpdeed II ใหม่",
    by: "ทัชชี่ (Pongsathorn Sraouthai)",
    url: "https://www.f0nt.com/release/ps_pimpdeed-ii-new/",
    license: "LGPL 2.1",
    file: "lgpl-2.1.txt",
  },
  {
    name: "หมึกหมด (SOV MuekMod)",
    by: "uvSOV (Worawut Thanawatanawanich)",
    url: "https://www.f0nt.com/release/sov-muekmod/",
    license: "OFL 1.1",
    file: "sov-muekmod.txt",
  },
] as const;
