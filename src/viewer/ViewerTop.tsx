// มุมขวาบนของตัวดูรูปเต็มจอ ป้ายวิธีใช้ ปุ่มข้อมูล ปุ่มปิด แผงวิธีใช้ มินิแมป
import { CircleHelp as HelpCircle, Info, Keyboard, X } from "lucide-react";
import { t } from "../lib/lang";
import { C, panelW, stop } from "./base";
import type { ViewerLook } from "./look";
import type { ViewerState } from "./useViewerState";

export function ViewerTop({ s, bar }: { s: ViewerState; bar: ViewerLook["bar"] }) {
  const { open, hintVisible, showHelp, showInfo, setShowInfo, toggleMenu, dismissPopups, doClose } = s;
  return (
    <>
      {/* ป้ายบอกวิธีใช้ (จางหายเองใน 4 วินาที) */}
      <div
        style={{
          position: "fixed",
          top: "18px",
          left: "50%",
          transform: "translateX(-50%)",
          background: "rgba(17,24,39,0.82)",
          color: "#e5e7eb",
          fontSize: "12px",
          padding: "7px 14px",
          borderRadius: "999px",
          opacity: open && hintVisible ? 1 : 0,
          transition: "opacity 0.4s",
          pointerEvents: "none",
          zIndex: 8,
          whiteSpace: "nowrap",
          maxWidth: "92vw",
          overflow: "hidden",
          textOverflow: "ellipsis",
          display: "flex",
          alignItems: "center",
          gap: "6px",
        }}
      >
        <Info size={14} style={{ color: C.soft }} />
        {t("หมุนล้อเมาส์เพื่อซูม ดับเบิลคลิกเพื่อซูมเข้าออก ลากเพื่อเลื่อนรูป")}
      </div>

      {/* มุมขวาบน */}
      <div
        style={{
          position: "fixed",
          top: "18px",
          right: "18px",
          display: "flex",
          gap: "6px",
          opacity: open ? 1 : 0,
          transition: "opacity 0.3s",
          zIndex: 8,
          background: "rgba(17,24,39,0.6)",
          backdropFilter: "blur(6px)",
          borderRadius: "14px",
          padding: "5px",
          boxShadow: "0 6px 20px rgba(0,0,0,0.35)",
        }}
      >
        <button
          onClick={(e) => {
            stop(e);
            toggleMenu("help");
          }}
          title={t("วิธีใช้และคีย์ลัด")}
          aria-label={t("วิธีใช้และคีย์ลัด")}
          className="ivw-btn"
          style={{ ...bar, background: showHelp ? C.main : "rgba(255,255,255,0.12)" }}
        >
          <HelpCircle size={16} />
        </button>
        <button
          onClick={(e) => {
            stop(e);
            dismissPopups();
            setShowInfo((v) => !v);
          }}
          title={t("ข้อมูลรูป")}
          aria-label={t("ข้อมูลรูป")}
          className="ivw-btn"
          style={{ ...bar, background: showInfo ? C.main : "rgba(255,255,255,0.12)" }}
        >
          <Info size={16} />
        </button>
        <button onClick={doClose} title={t("ปิด (Esc)")} aria-label={t("ปิดตัวดูรูป")} className="ivw-btn" style={bar}>
          <X size={16} />
        </button>
      </div>

      {showHelp && <HelpPanel />}
    </>
  );
}

/** แผงวิธีใช้กับคีย์ลัด */
function HelpPanel() {
  return (
    <div
      onClick={(e) => stop(e)}
      style={{
        position: "fixed",
        top: "70px",
        right: "18px",
        width: "264px",
        background: "rgba(17,24,39,0.97)",
        borderRadius: "14px",
        padding: "14px 16px",
        boxShadow: "0 16px 40px rgba(0,0,0,0.5)",
        zIndex: 9,
        color: "#e5e7eb",
      }}
    >
      <p
        style={{
          margin: "0 0 8px",
          fontWeight: 700,
          fontSize: "13px",
          color: "#fff",
          display: "flex",
          alignItems: "center",
          gap: "6px",
        }}
      >
        <Keyboard size={14} style={{ color: C.soft }} />
        {t("วิธีใช้และคีย์ลัด")}
      </p>
      {(
        [
          ["หมุนล้อเมาส์", "ซูมตรงจุดที่ชี้"],
          ["ดับเบิลคลิก", "ซูมเข้าออกที่จุดนั้น"],
          ["ลากเมาส์", "เลื่อนรูป"],
          ["สองนิ้ว", "ซูมบนจอสัมผัส"],
          ["+ −", "ซูมเข้า ซูมออก"],
          ["0", "พอดีจอ"],
          ["Esc", "ปิด"],
        ] as const
      ).map(([k, v]) => (
        <div
          key={k}
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: "10px",
            padding: "4px 0",
            fontSize: "12px",
          }}
        >
          <span style={{ color: C.soft, fontWeight: 700, flexShrink: 0 }}>{t(k)}</span>
          <span style={{ color: "#cbd5e1", textAlign: "right" }}>{t(v)}</span>
        </div>
      ))}
    </div>
  );
}

/** มินิแมป รูปย่อมุมจอกับกรอบบอกว่ากำลังส่องส่วนไหน */
export function ViewerMap({ s, k, src }: { s: ViewerState; k: ViewerLook; src: string }) {
  const { open, showInfo } = s;
  const { mmW, mmH, rectL, rectT, rectW, rectH } = k;
  return (
    <div
      style={{
        position: "fixed",
        top: "78px",
        right: (showInfo ? panelW + 18 : 18) + "px",
        width: mmW + "px",
        height: mmH + "px",
        borderRadius: "6px",
        overflow: "hidden",
        boxShadow: "0 6px 20px rgba(0,0,0,0.5)",
        border: "2px solid rgba(255,255,255,0.5)",
        opacity: open ? 1 : 0,
        transition: "opacity 0.3s, right 0.34s cubic-bezier(0.16,1,0.3,1)",
        zIndex: 8,
        background: "#0b0f19",
        pointerEvents: "none",
      }}
    >
      <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", opacity: 0.85 }} />
      <div
        style={{
          position: "absolute",
          left: rectL + "px",
          top: rectT + "px",
          width: rectW + "px",
          height: rectH + "px",
          border: `2px solid ${C.main}`,
          background: "color-mix(in oklab, var(--accent) 22%, transparent)",
          boxSizing: "border-box",
        }}
      />
    </div>
  );
}
