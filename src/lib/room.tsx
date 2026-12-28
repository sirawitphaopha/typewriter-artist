// ภาพใหญ่ใช้แรมเท่าไหร่ และเครื่องนี้น่าจะไหวไหม

/** ตัววาดใช้แรมกี่ไบต์ต่อหนึ่งจุดบนกระดาษ วัดจาก A4 ขนาดจิ๋วสุด */
export const BYTES = 27;
/** รูปสีที่ส่งให้ตัววาด อยู่นอกส่วนที่ตัววาดจอง */
const AROUND = 4;
/** เกินนี้วาดในเธรดของมันเอง วาดเสร็จหรือเลิกวาดแล้วแรมคืนเครื่องทันที */
const HUGE = 12e6;
export const isHuge = (w: number, h: number) => w * h > HUGE;
export const gigs = (w: number, h: number) => (w * h * (BYTES + AROUND)) / 1e9;

/** เบราว์เซอร์บอกแค่ว่าเครื่องมีแรมราวเท่าไหร่ ไม่บอกว่าเหลือว่างเท่าไหร่ ใช้เกินหนึ่งในแปดถือว่าเสี่ยง */
const ramOf = () => (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
export const isTight = (w: number, h: number) => gigs(w, h) > ramOf() / 8;
