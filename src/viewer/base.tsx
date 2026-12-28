// ของร่วมของตัวดูรูปเต็มจอ สี ชนิดข้อมูล เคอร์เซอร์
/** พื้นหลังตัวดูรูปเป็นสีดำเสมอ จะได้เห็นรูปชัด สีเน้นตามธีมของเว็บ */
export const C = {
  main: "var(--accent)",
  on: "var(--onaccent)",
  soft: "color-mix(in oklab, var(--accent) 35%, white)",
  panel: "rgb(26 26 30 / 0.94)",
};
export type ViewerProps = {
  src: string;
  name: string;
  /** ไบต์ */
  size: number;
  format: string;
  /** รูปย่อที่กด ภาพขยายออกมาจากตรงนั้น */
  origin: DOMRect;
  onClose: () => void;
};
export type BarPos = "bottom" | "top" | "left" | "right";
/** แผงข้อมูลดันพื้นที่รูปไปทางซ้ายเท่านี้ */
export const panelW = 320;
export const stop = (e?: { stopPropagation: () => void }) => e?.stopPropagation();

// เคอร์เซอร์มือ (ขอบดำ ไส้ขาว → เห็นชัดทั้งพื้นขาวและพื้นดำ)
export const handCur = `url("data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='32'%20height='32'%20viewBox='0%200%2024%2024'%20fill='white'%20stroke='black'%20stroke-width='1'%20stroke-linejoin='round'%3E%3Cpath%20d='M23%205.5V20c0%202.2-1.8%204-4%204h-7.3c-1.08%200-2.1-.43-2.85-1.19L1%2014.83s1.26-1.23%201.3-1.25c.22-.19.49-.29.79-.29.22%200%20.42.06.6.16.04.01%204.31%202.46%204.31%202.46V4c0-.83.67-1.5%201.5-1.5S11%203.17%2011%204v7h1V1.5c0-.83.67-1.5%201.5-1.5S15%20.67%2015%201.5V11h1V2.5c0-.83.67-1.5%201.5-1.5s1.5.67%201.5%201.5V11h1V5.5c0-.83.67-1.5%201.5-1.5s1.5.67%201.5%201.5z'/%3E%3C/svg%3E") 13 13, grab`;
export const fistCur = `url("data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='32'%20height='32'%20viewBox='0%200%2024%2024'%20fill='white'%20stroke='black'%20stroke-width='1'%20stroke-linejoin='round'%3E%3Cpath%20d='M7%209.5C7%208%208%207%209.5%207h4C16%207%2017%208.5%2017%2010v5c0%203-2%205.5-5.5%205.5h-1C8%2020.5%207%2019%206%2017.5l-2-3c-.6-.9-.3-2%20.6-2.4.7-.3%201.5-.1%202%20.5l.4.5V9.5z'/%3E%3C/svg%3E") 13 13, grabbing`;
