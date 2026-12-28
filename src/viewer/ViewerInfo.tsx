// แผงข้อมูลรูปของตัวดูรูปเต็มจอ สไลด์เข้าจากขวา
import { Info, X } from "lucide-react";
import { t } from "../lib/lang";
import { C, stop } from "./base";
import type { ViewerLook } from "./look";
import type { ViewerState } from "./useViewerState";

export function ViewerInfo({ s, rows }: { s: ViewerState; rows: ViewerLook["rows"] }) {
  const { showInfo, setShowInfo } = s;
  return (
    <div
      onClick={(e) => stop(e)}
      style={{
        position: "fixed",
        top: 0,
        right: 0,
        bottom: 0,
        width: "312px",
        background: "var(--panel)",
        boxShadow: "-12px 0 40px rgba(0,0,0,0.35)",
        overflowY: "auto",
        display: "flex",
        flexDirection: "column",
        zIndex: 9,
        transform: showInfo ? "translateX(0)" : "translateX(106%)",
        transition: "transform 0.34s cubic-bezier(0.16,1,0.3,1)",
        visibility: showInfo ? "visible" : "hidden",
        pointerEvents: showInfo ? "auto" : "none",
      }}
    >
      <div
        style={{
          background: C.main,
          padding: "18px 20px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexShrink: 0,
        }}
      >
        <p
          style={{
            fontSize: "15px",
            fontWeight: 700,
            margin: 0,
            color: C.on,
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <Info size={16} />
          {t("ข้อมูลรูป")}
        </p>
        <button
          onClick={(e) => {
            stop(e);
            setShowInfo(false);
          }}
          title={t("ปิดข้อมูลรูป")}
          aria-label={t("ปิดข้อมูลรูป")}
          style={{
            width: "30px",
            height: "30px",
            borderRadius: "8px",
            background: "rgba(255,255,255,0.22)",
            color: C.on,
            border: "none",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <X size={16} />
        </button>
      </div>
      <div style={{ padding: "6px 20px 20px" }}>
        {rows.map(([k, v]) => (
          <div
            key={k}
            style={{ padding: "11px 0", borderBottom: "1px solid color-mix(in oklab, var(--text) 16%, var(--panel))" }}
          >
            <p
              style={{
                fontSize: "12px",
                color: "color-mix(in oklab, var(--text) 64%, var(--panel))",
                margin: "0 0 3px",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
              }}
            >
              {k}
            </p>
            <p style={{ fontSize: "13px", color: "var(--text)", fontWeight: 600, margin: 0, wordBreak: "break-all" }}>
              {v}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
