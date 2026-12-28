// แถบควบคุมของตัวดูรูปเต็มจอ หมุน ซูม และเมนู ย้ายได้ 4 ด้าน จางลงเมื่อไม่ได้ใช้
import { Maximize, RotateCcw, RotateCw, ZoomIn, ZoomOut } from "lucide-react";
import { t } from "../lib/lang";
import { C, stop } from "./base";
import type { ViewerLook } from "./look";
import type { ViewerState } from "./useViewerState";
import { MovePick, RenderPick, ZoomPick } from "./ViewerMenus";
import type { ViewerZoom } from "./zoom";

export function ViewerBar({ s, z, k }: { s: ViewerState; z: ViewerZoom; k: ViewerLook }) {
  const { setRot, scale, setBarHover, dismissPopups } = s;
  const { vertical, fit, zoomTo, zoomToPct, pct } = z;
  const { bar, barStyle, divider } = k;
  return (
    <div
      onClick={(e) => stop(e)}
      onMouseEnter={() => setBarHover(true)}
      onMouseLeave={() => setBarHover(false)}
      data-viewer-bar
      style={barStyle}
    >
      <button
        onClick={(e) => {
          stop(e);
          dismissPopups();
          setRot((r) => r - 90);
        }}
        title={t("หมุนซ้าย")}
        aria-label={t("หมุนซ้าย")}
        className="ivw-btn"
        style={bar}
      >
        <RotateCcw size={16} />
      </button>
      <button
        onClick={(e) => {
          stop(e);
          dismissPopups();
          setRot((r) => r + 90);
        }}
        title={t("หมุนขวา")}
        aria-label={t("หมุนขวา")}
        className="ivw-btn"
        style={bar}
      >
        <RotateCw size={16} />
      </button>
      <button onClick={fit} title={t("พอดีจอ (กด 0)")} aria-label={t("พอดีจอ (กด 0)")} className="ivw-btn" style={bar}>
        <Maximize size={16} />
      </button>
      <button
        onClick={(e) => {
          stop(e);
          dismissPopups();
          zoomToPct(100);
        }}
        title={t("ขนาดจริง 1:1")}
        aria-label={t("ขนาดจริง 1:1")}
        className="ivw-btn"
        style={{ ...bar, width: "auto", padding: "0 10px", fontSize: "12px", fontWeight: 800 }}
      >
        1:1
      </button>
      <div style={divider} />
      <button
        onClick={(e) => {
          stop(e);
          dismissPopups();
          zoomTo(scale * 0.8);
        }}
        title={t("ย่อ (−)")}
        aria-label={t("ย่อ (−)")}
        className="ivw-btn"
        style={bar}
      >
        <ZoomOut size={16} />
      </button>
      {/* แถบตั้งไม่มีที่ให้สไลเดอร์ ใช้ปุ่มขยายย่อกับเมนูเลือก % แทน */}
      {!vertical && (
        <input
          type="range"
          min={10}
          max={4000}
          step={1}
          value={Math.min(4000, Math.max(10, pct))}
          onChange={(e) => {
            stop(e);
            dismissPopups();
            zoomToPct(Number(e.target.value));
          }}
          onMouseDown={(e) => stop(e)}
          title={t("เลื่อนปรับขนาด")}
          aria-label={t("เลื่อนปรับขนาด")}
          style={{ width: "130px", accentColor: C.main, cursor: "pointer" }}
        />
      )}
      <button
        onClick={(e) => {
          stop(e);
          dismissPopups();
          zoomTo(scale * 1.25);
        }}
        title={t("ขยาย (+)")}
        aria-label={t("ขยาย (+)")}
        className="ivw-btn"
        style={bar}
      >
        <ZoomIn size={16} />
      </button>
      <div style={divider} />
      <ZoomPick s={s} z={z} k={k} />
      <div style={divider} />
      <RenderPick s={s} z={z} k={k} />
      <div style={divider} />
      <MovePick s={s} z={z} k={k} />
    </div>
  );
}
