// ตัวตรวจใช้ที่เก็บเดียวกับคนใช้ สำรองไว้ในแท็บก่อนเริ่ม แท็บรีโหลดหรือถูกพาไปหน้าอื่นกลางทางก็ยังคืนได้
const KEY = "check-kept";

/** คืนของที่ค้างจากการตรวจที่ไม่จบ เรียกก่อนหน้าเว็บอ่านที่เก็บ */
export function giveBack() {
  const kept = sessionStorage.getItem(KEY);
  if (!kept) return false;
  localStorage.clear();
  for (const [k, v] of Object.entries(JSON.parse(kept) as Record<string, string>)) localStorage.setItem(k, v);
  sessionStorage.removeItem(KEY);
  return true;
}
export const keepSafe = () => sessionStorage.setItem(KEY, JSON.stringify({ ...localStorage }));
