// ท่าที่ตัวตรวจใช้ซ้ำ
import { all, drawn, give, photo, press, wait } from "./tools";

export type Test = [string, () => Promise<void>];
/** ไฟล์ที่ส่งออกมาระหว่างตรวจ ดักไว้ไม่ให้ลงเครื่องจริง */
export const made: Blob[] = [];
export const names: string[] = [];
/** หน้าต่างเลือกไฟล์ที่ถูกเรียก ดักไว้ไม่ให้เด้งจริง */
export const picks: string[] = [];
export const crop = () => press("ใช้การวางแบบนี้");
export const open = () => press("ส่งออก");
export const close = () => press("ปิดหน้าต่างนี้");

/** กางหัวข้อที่พับอยู่ทุกอันในแผงซ้าย */
export async function openAll() {
  for (const b of all<HTMLButtonElement>("aside section > button[aria-expanded=false]")) b.click();
  await wait(80);
}

export async function fresh(w = 300, h = 420, name?: string) {
  give(await photo(w, h, name));
  await crop();
  await drawn();
}
