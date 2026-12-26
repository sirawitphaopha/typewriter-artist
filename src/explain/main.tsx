import { createRoot } from "react-dom/client";
import { Explain } from "./Explain";
import "./explain.css";

const root = document.getElementById("root");
if (root) createRoot(root).render(<Explain />);
