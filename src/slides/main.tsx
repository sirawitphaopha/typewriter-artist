import { createRoot } from "react-dom/client";
import "../explain/explain.css";
import "./slides.css";
import { Slides } from "./Slides";

const root = document.getElementById("root");
if (root) createRoot(root).render(<Slides />);

// ตัวตรวจสไลด์ เปิดเฉพาะตอนพัฒนา
if (import.meta.env.DEV && location.search.includes("check=1"))
  void import("../check/slides").then((m) => m.runSlides());
