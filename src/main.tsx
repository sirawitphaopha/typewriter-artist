import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";

// ตัวตรวจถูกตัดกลางทาง คืนของคนใช้ก่อนหน้าเว็บอ่าน มีเฉพาะตอนพัฒนา ไม่ติดไปกับเว็บจริง
if (import.meta.env.DEV && sessionStorage.getItem("check-kept")) (await import("./check/guard")).giveBack();

const root = document.getElementById("root");
if (root)
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );

// ตัวตรวจหน้าเว็บ เปิดเฉพาะตอนพัฒนา
if (import.meta.env.DEV && location.search.includes("check=1")) void import("./check/check").then((m) => m.runChecks());
// บันทึกเสียงทุกจังหวะให้ตัวฟัง ear/listen.mjs
if (import.meta.env.DEV && location.search.includes("ear=1")) void import("./check/ear").then((m) => m.record());
