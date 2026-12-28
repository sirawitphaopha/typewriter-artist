// จังหวะเปิด คีย์ลัด และป้ายวิธีใช้ที่หายเองของตัวดูรูปเต็มจอ
import { useEffect } from "react";
import type { ViewerState } from "./useViewerState";
import type { ViewerZoom } from "./zoom";

export function useViewerKeys(
  { setOpen, setSettled, setHintVisible, scale, doClose }: ViewerState,
  { zoomTo, fit }: ViewerZoom,
) {
  // ── เปิด (จังหวะขยาย) + วัดขนาดไฟล์ ──
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setOpen(true)));
    const t = setTimeout(() => setSettled(true), 450);
    return () => {
      cancelAnimationFrame(id);
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── คีย์ลัด (ผูกใหม่เมื่อ scale เปลี่ยน เพื่อใช้ค่าล่าสุด) ──
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) return;
      e.stopPropagation(); // แป้นของเครื่องพิมพ์ดีดข้างหลังต้องไม่โดนกด
      if (e.key === "Escape") doClose();
      else if (e.key === "+" || e.key === "=") zoomTo(scale * 1.25);
      else if (e.key === "-") zoomTo(scale * 0.8);
      else if (e.key === "0") fit();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scale]);

  // ป้ายบอกวิธีใช้ → จางหายเองใน 4 วินาที
  useEffect(() => {
    const t = setTimeout(() => setHintVisible(false), 4000);
    return () => clearTimeout(t);
  }, [setHintVisible]);
}
