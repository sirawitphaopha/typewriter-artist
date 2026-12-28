// ปุ่มที่กางเมนูในแถบควบคุมของตัวดูรูปเต็มจอ เลือกขนาด โหมดภาพเนียนหรือเห็นพิกเซล ย้ายแถบ
import { ChevronDown, Grid3x3, Move, PanelBottom, PanelLeft, PanelRight, PanelTop, Sparkles } from "lucide-react";
import { t } from "../lib/lang";
import { C, stop } from "./base";
import type { ViewerLook } from "./look";
import type { ViewerState } from "./useViewerState";
import type { ViewerZoom } from "./zoom";

type P = { s: ViewerState; z: ViewerZoom; k: ViewerLook };

const RENDER_MODES = [
  { v: "auto" as const, Icon: Sparkles, label: "ภาพเนียน", desc: "เกลี่ยสีให้นุ่ม เหมาะกับดูรูปทั่วไป" },
  {
    v: "pixelated" as const,
    Icon: Grid3x3,
    label: "เห็นเป็นจุดพิกเซล",
    desc: "ไม่เกลี่ยสี เหมาะกับส่องรายละเอียด",
  },
];
// ตำแหน่งแถบควบคุมตามด้านที่ผู้ใช้เลือก
const BAR_POSITIONS = [
  { v: "top" as const, Icon: PanelTop, label: "ด้านบน" },
  { v: "bottom" as const, Icon: PanelBottom, label: "ด้านล่าง" },
  { v: "left" as const, Icon: PanelLeft, label: "ด้านซ้าย" },
  { v: "right" as const, Icon: PanelRight, label: "ด้านขวา" },
];

export function ZoomPick({ s, z, k }: P) {
  const { zoomMenu, setZoomMenu, toggleMenu } = s;
  const { vertical, zoomToPct, pct } = z;
  const { bar, menuAnchor } = k;
  return (
    <div style={{ position: "relative" }}>
      {/* แถบตั้ง: บีบให้เท่าปุ่มอื่น ไม่งั้นปุ่มนี้โดดออกมาปุ่มเดียว */}
      <button
        onClick={(e) => {
          stop(e);
          toggleMenu("zoom");
        }}
        title={t("เลือกขนาด")}
        aria-label={t("เลือกขนาด")}
        className="ivw-btn"
        style={
          vertical
            ? { ...bar, fontSize: "11px", fontWeight: 800, letterSpacing: "-0.3px" }
            : { ...bar, width: "auto", padding: "0 12px", fontSize: "13px", fontWeight: 700, gap: "6px" }
        }
      >
        {vertical ? (
          <span className="min-w-[4.5ch] text-center tabular-nums">{pct}%</span>
        ) : (
          <>
            <span className="min-w-[4.5ch] text-center tabular-nums">{pct}%</span> <ChevronDown size={12} />
          </>
        )}
      </button>
      {zoomMenu && (
        <div
          style={{
            position: "absolute",
            ...menuAnchor,
            background: C.panel,
            borderRadius: "10px",
            padding: "6px",
            boxShadow: "0 10px 30px rgba(0,0,0,0.5)",
            display: "flex",
            flexDirection: "column",
            minWidth: "92px",
          }}
        >
          {[4000, 2000, 1000, 400, 200, 100, 50, 25, 10].map((p) => (
            <button
              key={p}
              onClick={(e) => {
                stop(e);
                zoomToPct(p);
                setZoomMenu(false);
              }}
              style={{
                background: pct === p ? C.main : "transparent",
                color: "#fff",
                border: "none",
                padding: "7px 12px",
                borderRadius: "6px",
                cursor: "pointer",
                fontSize: "13px",
                textAlign: "center",
              }}
            >
              {p}%
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** โหมดภาพเนียนหรือเห็นพิกเซล */
export function RenderPick({ s, k }: P) {
  const { renderMenu, setRenderMenu, imgRendering, setImgRendering, toggleMenu } = s;
  const { bar, menuAnchor } = k;
  const curRender = RENDER_MODES.find((m) => m.v === imgRendering) ?? RENDER_MODES[0]!;
  return (
    <div style={{ position: "relative" }}>
      <button
        onClick={(e) => {
          stop(e);
          toggleMenu("render");
        }}
        title={t(curRender.label)}
        aria-label={t("ภาพตอนซูม")}
        className="ivw-btn"
        style={{ ...bar, background: imgRendering !== "auto" ? C.main : "rgba(255,255,255,0.12)" }}
      >
        <curRender.Icon size={16} />
      </button>
      {renderMenu && (
        <div
          style={{
            position: "absolute",
            ...menuAnchor,
            background: C.panel,
            borderRadius: "10px",
            padding: "6px",
            boxShadow: "0 10px 30px rgba(0,0,0,0.5)",
            display: "flex",
            flexDirection: "column",
            minWidth: "190px",
          }}
        >
          <p
            style={{
              fontSize: "10px",
              color: "#94a3b8",
              margin: "4px 8px 6px",
              textTransform: "uppercase",
              letterSpacing: "0.5px",
            }}
          >
            {t("ภาพตอนซูม")}
          </p>
          {RENDER_MODES.map((m) => (
            <button
              key={m.v}
              onClick={(e) => {
                stop(e);
                setImgRendering(m.v);
                setRenderMenu(false);
              }}
              title={t(m.desc)}
              style={{
                background: imgRendering === m.v ? C.main : "transparent",
                color: "#fff",
                border: "none",
                padding: "8px 12px",
                borderRadius: "6px",
                cursor: "pointer",
                fontSize: "13px",
                textAlign: "left",
                display: "flex",
                alignItems: "center",
                gap: "9px",
              }}
            >
              <m.Icon size={16} style={{ color: C.soft }} />
              {t(m.label)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** ย้ายแถบไปด้านอื่น รูปบางรูปมีเนื้อหาสำคัญตรงที่แถบบังพอดี */
export function MovePick({ s, k }: P) {
  const { barPos, barMenu, setBarMenu, moveBar, dismissPopups } = s;
  const { bar, menuAnchor } = k;
  return (
    <div style={{ position: "relative" }}>
      <button
        onClick={(e) => {
          stop(e);
          dismissPopups();
          setBarMenu((v) => !v);
        }}
        title={t("ย้ายแถบไปด้านอื่น")}
        aria-label={t("ย้ายแถบไปด้านอื่น")}
        className="ivw-btn"
        style={{ ...bar, background: barMenu ? C.main : "rgba(255,255,255,0.12)" }}
      >
        <Move size={16} />
      </button>
      {barMenu && (
        <div
          style={{
            position: "absolute",
            ...menuAnchor,
            background: C.panel,
            borderRadius: "10px",
            padding: "6px",
            boxShadow: "0 10px 30px rgba(0,0,0,0.5)",
            display: "flex",
            flexDirection: "column",
            minWidth: "150px",
          }}
        >
          <p
            style={{
              fontSize: "10px",
              color: "#94a3b8",
              margin: "4px 8px 6px",
              textTransform: "uppercase",
              letterSpacing: "0.5px",
            }}
          >
            {t("ย้ายแถบไป")}
          </p>
          {BAR_POSITIONS.map((b2) => (
            <button
              key={b2.v}
              onClick={(e) => {
                stop(e);
                moveBar(b2.v);
              }}
              style={{
                background: barPos === b2.v ? C.main : "transparent",
                color: "#fff",
                border: "none",
                padding: "8px 12px",
                borderRadius: "6px",
                cursor: "pointer",
                fontSize: "13px",
                textAlign: "left",
                display: "flex",
                alignItems: "center",
                gap: "9px",
              }}
            >
              <b2.Icon size={16} style={{ color: C.soft }} />
              {t(b2.label)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
