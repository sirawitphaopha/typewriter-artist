// เส้นตัวอักษรจากตัววาด ขอครั้งเดียวต่อหนึ่งชุด แล้วใช้ร่วมกันทั้งหน้า
import { engine } from "../engine/client";
import { type Glyphs, parseGlyphs } from "../lib/ink";
import { CELL } from "../lib/paper";

const sets = new Map<boolean, Promise<Glyphs>>();
/** `thai` คือชุดที่มีตัวไทยต่อท้าย ช่องพิมพ์สูงกว่าชุดอังกฤษล้วน */
export function loadGlyphs(thai: boolean): Promise<Glyphs> {
  let set = sets.get(thai);
  if (!set) {
    set = engine.glyphs(CELL, thai).then(parseGlyphs);
    set.catch(() => sets.delete(thai)); // โหลดฟอนต์พลาดแล้วลองใหม่ได้
    sets.set(thai, set);
  }
  return set;
}
