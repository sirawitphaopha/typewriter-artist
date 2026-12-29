// ใบคำสั่งที่พิมพ์ค้างไว้ จำได้หลายใบพร้อมกัน ใบล่าสุดอยู่หน้าสุด
import { forget, read, write } from "./keep";
import { dropGuided } from "./vault";

/** ทำใบนี้ถึงไหน เปิดเว็บมาใหม่แล้วบอกได้ทันที · id ว่างคือใบที่รุ่น 0.2.5 ลงไป เก็บไว้ ไม่มี photoKey */
export type Progress = {
  id: string;
  photoKey?: string;
  photo: string;
  /** ทั้งใบพิมพ์กี่ครั้ง ใช้แยกใบของรูปเดียวกัน */
  strikes?: number;
  done: number;
  total: number;
  pass: number;
  row: number;
};
const OLD = "guide-now";

export function readLeft(): Progress[] {
  const old = read<Omit<Progress, "id"> | null>(OLD, null);
  return [...read<Progress[]>("guides", []), ...(old ? [{ ...old, id: "" }] : [])];
}
/** ใบเดียวกับที่รุ่นก่อนเก็บไว้ไหม */
const wasOld = (x: Progress, p: Progress) => !x.id && x.photo === p.photo && x.total === p.total;

/** จดว่าใบนี้ถึงไหน on ไม่จริงคือไม่ค้างแล้ว พิมพ์ครบหรือเลิกติ๊กหมด คืนว่าเก็บได้ไหม */
export function noteLeft(p: Progress, on: boolean): boolean {
  const list = readLeft();
  if (list.some((x) => wasOld(x, p))) dropOld();
  const rest = list.filter((x) => x.id && x.id !== p.id);
  return write("guides", on ? [p, ...rest] : rest);
}
function dropOld() {
  forget(OLD);
  void dropGuided("").catch(() => undefined); // ลบไม่ได้ก็แค่กินที่
}
/** เลิกทำใบนี้ ลบทั้งที่ติ๊กไว้และงานของใบ */
export function dropLeft(id: string) {
  if (!id) return dropOld();
  write(
    "guides",
    read<Progress[]>("guides", []).filter((x) => x.id !== id),
  );
  forget(`guide:${id}`);
  void dropGuided(id).catch(() => undefined);
}
/** ใบอื่นของรูปเดียวกันที่ค้างอยู่ */
export const siblings = (photo: { key: string; name: string }, id: string) =>
  readLeft().filter((x) => x.id !== id && (x.photoKey ? x.photoKey === photo.key : x.photo === photo.name));
