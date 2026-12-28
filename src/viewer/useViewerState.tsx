// ค่าที่ตัวดูรูปเต็มจอจำไว้ กับการเปิดปิดเมนู
import { useEffect, useRef, useState } from "react";
import { read, write } from "../lib/keep";
import type { BarPos, ViewerProps } from "./base";

export function useViewerState({ onClose }: ViewerProps) {
  const [open, setOpen] = useState(false);
  const [settled, setSettled] = useState(false); // เปิดเสร็จแล้ว → สลับ transition ซูมให้ไว
  const [scale, setScale] = useState(1);
  const [tx, setTx] = useState(0);
  const [ty, setTy] = useState(0);
  const [rot, setRot] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [zoomMenu, setZoomMenu] = useState(false);
  const [renderMenu, setRenderMenu] = useState(false);
  const [imgRendering, setImgRendering] = useState<"auto" | "pixelated">("auto");
  const [showHelp, setShowHelp] = useState(false);
  const [hintVisible, setHintVisible] = useState(true);
  const [dim, setDim] = useState<{ w: number; h: number } | null>(null);
  const [fullLoaded, setFullLoaded] = useState(false);
  // ต่างจากต้นฉบับ — ฟังการย่อ/ขยายหน้าต่าง ไม่งั้นขอบเขตลากเพี้ยนหลังย่อจอ
  const [view, setView] = useState({ w: window.innerWidth, h: window.innerHeight });
  // ย้ายแถบควบคุมได้ 4 ด้าน รูปบางรูปมีเนื้อหาสำคัญอยู่ล่าง แถบที่อยู่ล่างจะบังพอดี · จำไว้ในเครื่อง
  const [barPos, setBarPos] = useState<BarPos>(() => read<BarPos>("viewer-bar", "bottom"));
  const [barMenu, setBarMenu] = useState(false);
  // ชี้แถบอยู่หรือเปล่า — ไม่ได้ใช้ก็จางลงให้เห็นรูปข้างหลังชัด
  const [barHover, setBarHover] = useState(false);

  const drag = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);
  const touch = useRef<{
    mode: "pinch" | "pan";
    d?: number;
    s?: number;
    x?: number;
    y?: number;
    tx?: number;
    ty?: number;
  } | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  // ต่างจากต้นฉบับ — รูปที่โหลดเสร็จทันที (data URL) onLoad ยิงก่อนตัวฟังพร้อมแล้วไม่ยิงอีก
  // รูปเต็มค้างความทึบศูนย์ เห็นแต่รูปย่อเบลอตลอดไป · โหลดเสร็จแล้วตั้งเป็นโหลดแล้วเลย
  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setDim({ w: el.naturalWidth, h: el.naturalHeight });
      setFullLoaded(true);
    }
  }, []);

  const moveBar = (pos: BarPos) => {
    setBarPos(pos);
    setBarMenu(false);
    write("viewer-bar", pos);
  };

  useEffect(() => {
    const read = () => setView({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);

  const doClose = () => {
    setOpen(false);
    setTimeout(onClose, 320);
  };
  /** คลิกที่รูป = ปิด popup ทั้งหมด */
  const closeMenus = () => {
    setShowHelp(false);
    setRenderMenu(false);
    setZoomMenu(false);
    setShowInfo(false);
  };
  /** กดฟังก์ชันอื่น = ปิดเมนูที่ค้าง (ไม่แตะแผงข้อมูล) */
  const dismissPopups = () => {
    setShowHelp(false);
    setRenderMenu(false);
    setZoomMenu(false);
  };
  const toggleMenu = (which: "help" | "zoom" | "render") => {
    setShowHelp(which === "help" ? (v) => !v : false);
    setZoomMenu(which === "zoom" ? (v) => !v : false);
    setRenderMenu(which === "render" ? (v) => !v : false);
  };
  return {
    open,
    setOpen,
    settled,
    setSettled,
    scale,
    setScale,
    tx,
    setTx,
    ty,
    setTy,
    rot,
    setRot,
    dragging,
    setDragging,
    showInfo,
    setShowInfo,
    zoomMenu,
    setZoomMenu,
    renderMenu,
    setRenderMenu,
    imgRendering,
    setImgRendering,
    showHelp,
    hintVisible,
    setHintVisible,
    dim,
    setDim,
    fullLoaded,
    setFullLoaded,
    view,
    barPos,
    barMenu,
    setBarMenu,
    barHover,
    setBarHover,
    drag,
    touch,
    imgRef,
    moveBar,
    doClose,
    closeMenus,
    dismissPopups,
    toggleMenu,
  };
}

export type ViewerState = ReturnType<typeof useViewerState>;
