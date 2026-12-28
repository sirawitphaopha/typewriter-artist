// ตัวดูรูปเต็มจอ ซูม ลาก หมุน มินิแมป แผงข้อมูลรูป ยกจากตัวดูรูปกลางที่ใช้ร่วมกันหลายโปรแกรม สูตรซูมกับลากไม่แก้
// ที่ปรับ ไอคอน สีตามธีมของเว็บ สองภาษา และเอาส่วนที่ใช้กับหลายรูปหรือกับเซิร์ฟเวอร์ออก เพราะที่นี่มีรูปเดียว
import { createPortal } from "react-dom";
import { t } from "../lib/lang";
import { C, fistCur, handCur, stop, type ViewerProps } from "./base";
import { viewerLook } from "./look";
import { useViewerKeys } from "./useViewerKeys";
import { useViewerState } from "./useViewerState";
import { ViewerBar } from "./ViewerBar";
import { ViewerInfo } from "./ViewerInfo";
import { ViewerMap, ViewerTop } from "./ViewerTop";
import { viewerZoom } from "./zoom";

export function ImageViewer(p: ViewerProps) {
  const s = useViewerState(p);
  const z = viewerZoom(s);
  useViewerKeys(s, z);
  const k = viewerLook(s, z, p);
  const { open, dragging, imgRendering, fullLoaded, setFullLoaded, setDim, imgRef, doClose } = s;
  const { onWheel, onMouseDown, onMouseMove, endDrag, onDblClick, onTouchStart, onTouchMove, onTouchEnd } = z;
  const { startT, liveT, imgTrans, imgBase } = k;

  return createPortal(
    <div
      role="dialog"
      aria-label={t("ดูรูปเต็มจอ")}
      data-viewer
      onMouseMove={onMouseMove}
      onMouseUp={endDrag}
      onMouseLeave={endDrag}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        background: `rgba(10,8,10,${open ? 0.95 : 0})`,
        transition: "background 0.32s ease",
        overflow: "hidden",
      }}
    >
      {/* คลิกพื้นหลัง = ปิด */}
      <div onClick={doClose} style={{ position: "absolute", inset: 0, cursor: "zoom-out" }} />

      {/* แถบโหลดด้านบน ระหว่างรอรูปเต็ม */}
      {!fullLoaded && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            height: "3px",
            background: "rgba(255,255,255,0.08)",
            overflow: "hidden",
            zIndex: 6,
          }}
        >
          <div
            className="ivw-bar"
            style={{ height: "100%", background: `linear-gradient(90deg,${C.main},${C.soft})` }}
          />
        </div>
      )}

      {/* รูปเต็ม */}
      <img
        ref={imgRef}
        src={p.src}
        alt={p.name}
        draggable={false}
        onLoad={(e) => {
          const t = e.currentTarget;
          const nw = t.naturalWidth || t.offsetWidth || 0,
            nh = t.naturalHeight || t.offsetHeight || 0;
          setDim(nw > 0 && nh > 0 ? { w: nw, h: nh } : null);
          setFullLoaded(true);
        }}
        onWheel={onWheel}
        onMouseDown={onMouseDown}
        onClick={(e) => stop(e)}
        onDoubleClick={onDblClick}
        onContextMenu={(e) => e.preventDefault()}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        style={{
          ...imgBase,
          transform: open ? liveT : startT,
          opacity: open && fullLoaded ? 1 : 0,
          transition: imgTrans,
          imageRendering: imgRendering,
          touchAction: "none",
          cursor: dragging ? fistCur : handCur,
        }}
      />

      {k.showMap && <ViewerMap s={s} k={k} src={p.src} />}

      <ViewerTop s={s} bar={k.bar} />
      <ViewerInfo s={s} rows={k.rows} />
      <ViewerBar s={s} z={z} k={k} />
    </div>,
    document.querySelector("[data-app]") ?? document.body,
  );
}
