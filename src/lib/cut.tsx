// จดว่ากำลังวาดภาพใหญ่ เบราว์เซอร์ปิดหน้าเพราะแรมหมดจะไม่ได้ลบ เปิดใหม่จึงบอกได้ว่าเกิดอะไรขึ้น และค่าที่ตั้งไว้ยังอยู่
import type { Recipe } from "./recipe";

const NOTE = "typewriter-art:drawing";
type Cut = { key: string; recipe: Recipe };
export function noteDrawing(now: Cut | null) {
  try {
    if (now) sessionStorage.setItem(NOTE, JSON.stringify(now));
    else sessionStorage.removeItem(NOTE);
  } catch {
    // เก็บไม่ได้ก็แค่ไม่มีข้อความบอกตอนเปิดใหม่
  }
}
// ปิดหรือรีเฟรชเอง ไม่ใช่แรมหมด
addEventListener("pagehide", () => noteDrawing(null));

/** งานที่ถูกตัดไปเมื่อครั้งก่อน ถามได้ครั้งเดียว */
export function takeCut(): Cut | null {
  try {
    const old = sessionStorage.getItem(NOTE);
    noteDrawing(null);
    return old ? (JSON.parse(old) as Cut) : null;
  } catch {
    return null;
  }
}
