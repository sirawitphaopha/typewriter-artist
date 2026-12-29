// สูตรของหนึ่งภาพ รูปเดิมกับสูตรเดิมได้ภาพเดิมทุกครั้ง
import { type Fine, fineKnobs, tidy } from "./develop";
import type { Face } from "./faces";
import { type Script, lettersOf, LETTERS } from "./letters";
import { CELL, type Crop, KNOBS, type Knobs, type Paper, PRESETS, type Sheet } from "./paper";

/** split ดูความต่างสีแรงแค่ไหน · สามสี 0.5 คือปกติ มากกว่าคือสว่างขึ้น */
export type Color = { split: number; red: number; green: number; blue: number };
/** light คือน้ำหนักมือเบาสุด 1 คือเต็มแรง */
export type Hand = { mode: "fit" | "random"; light: number };
/** off คือตัวที่ปิดไว้ · cap คือหนึ่งตัวใช้ได้มากสุดกี่ % · face คือฟอนต์ไทย ไม่มีคือแบบแรก */
export type Letters = { off: string; cap: number; script: Script; face?: Face };
/** ปรับโทนเอง 0.5 คือไม่แตะ มากกว่าคือสว่างขึ้น · paint คือรอยแปรงที่เก็บเป็นภาพเล็ก ว่างคือไม่ได้ระบาย */
export type Tone = { dark: number; mid: number; light: number; paint: string };
export type Recipe = {
  seed: number;
  knobs: Knobs;
  paper: Paper;
  crop: Crop;
  color: Color;
  tone: Tone;
  hand: Hand;
  letters: Letters;
  /** วางเฉพาะตำแหน่งที่คนพิมพ์ตามด้วยเครื่องจริงได้ */
  real: boolean;
  /** ปรับแสงเงาละเอียด ไม่มีคือไม่ได้ปรับ */
  fine?: Fine;
};

export const PLAIN: Color = { split: 0, red: 0.5, green: 0.5, blue: 0.5 };
export const FLAT: Tone = { dark: 0.5, mid: 0.5, light: 0.5, paint: "" };
/** ลายเส้นคม ค่าตั้งต้นถึงรุ่น 0.2.2 หน้าอธิบายยังใช้แบบนี้ เพราะเล่าทีละขั้นว่าแต่ละค่าทำอะไร */
const crisp = PRESETS.find((p) => p.id === "view")!;
export const CRISP = { knobs: crisp.knobs, color: { ...PLAIN, split: crisp.split } };
export const START: Recipe = {
  seed: 1,
  knobs: PRESETS[0]!.knobs,
  paper: { id: "a4", custom: [210, 297], turn: "auto", cpi: 10, long: 297 },
  crop: { mode: "fit", margin: 10, zoom: 1, x: 0.5, y: 0.5 },
  color: { ...PLAIN, split: PRESETS[0]!.split },
  tone: FLAT,
  hand: { mode: "fit", light: 0.3 },
  letters: { off: "", cap: 10, script: "en" },
  real: false,
};
/** seed ที่เก็บไว้ตั้งแต่รุ่นแรกไม่มีค่าพวกนี้ ปิดของใหม่ให้หมดจึงได้ภาพเดิม */
const OLD: Pick<Recipe, "color" | "tone" | "hand" | "letters" | "real"> = {
  color: PLAIN,
  tone: FLAT,
  hand: { mode: "random", light: 0.3 },
  letters: { off: "", cap: 100, script: "en" },
  real: false,
};

type Saved = Omit<Recipe, keyof typeof OLD> & Partial<Recipe>;
/** ภาพอังกฤษล้วนไม่เก็บฟอนต์ไทย ภาพเหมือนกันจึงได้ชื่อเดียวกัน */
const lettersPart = (l: Letters | undefined): Letters => {
  const { face, ...rest } = { ...OLD.letters, ...l };
  return face && rest.script !== "en" ? { ...rest, face } : rest;
};
/** หยิบเฉพาะสูตร เรียงช่องเหมือนกันทุกครั้ง จะได้เทียบกันตรง ๆ ได้ */
export const recipeOf = (s: Saved): Recipe => ({
  seed: s.seed,
  knobs: s.knobs,
  paper: { ...s.paper, long: s.paper.long ?? START.paper.long },
  crop: s.crop,
  color: s.color ?? OLD.color,
  tone: s.tone ?? OLD.tone,
  hand: s.hand ?? OLD.hand,
  letters: lettersPart(s.letters),
  real: s.real ?? OLD.real,
  // ช่องที่ไม่มีค่าไม่ถูกเก็บ ชื่อของภาพที่วาดไว้ก่อนมีช่องนี้จึงเหมือนเดิม
  fine: tidy(s.fine),
});
export const same = (a: Recipe, b: Recipe) => JSON.stringify(recipeOf(a)) === JSON.stringify(recipeOf(b));
/** ชื่อย่อของรอยแปรง รอยแปรงตัวจริงยาวเป็นแสนตัวอักษร เก็บแยกใน vault รายการ seed ถือแค่ชื่อนี้ */
export const paintName = (paint: string) => (!paint || paint.startsWith("@") ? paint : `@${mark(paint)}`);
export const isPacked = (r: Recipe) => r.tone.paint.startsWith("@");
export const packed = (r: Recipe): Recipe => ({ ...r, tone: { ...r.tone, paint: paintName(r.tone.paint) } });
function mark(s: string) {
  let [a, b] = [0x811c9dc5, 0x9e3779b9];
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x85ebca6b) ^ (b >>> 13);
  }
  return [a, b, s.length].map((v) => (v >>> 0).toString(36)).join("-");
}
export const idOf = (photoKey: string, r: Saved) => `${photoKey}|${JSON.stringify(packed(recipeOf(r)))}`;

/** ตัวที่เปิดไว้ของภาษาที่เลือก */
export const openLetters = (l: Letters) => lettersOf(l.script).filter((c) => !l.off.includes(c));
export const openKeys = (l: Letters) => openLetters(l).map((c) => LETTERS.indexOf(c));

/** ค่าที่ส่งให้ตัววาด ลำดับตรงกับ `KNOBS` ใน engine/src/web.rs */
export function knobsOf(r: Recipe, sheet: Sheet) {
  const { split, red, green, blue } = r.color;
  const hand = r.real ? 2 : r.hand.mode === "fit" ? 1 : 0;
  return [
    CELL,
    ...KNOBS.map((k) => r.knobs[k.id]),
    split,
    red,
    green,
    blue,
    hand,
    r.hand.light,
    r.letters.cap / 100,
    r.real ? sheet.lineExact : 0,
    r.tone.dark,
    r.tone.mid,
    r.tone.light,
    ...fineKnobs(r.fine),
  ];
}
