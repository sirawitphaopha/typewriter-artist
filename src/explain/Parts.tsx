// ใครทำหน้าที่อะไรในโปรแกรม ก้อนข้อมูลวิ่งไปกลับระหว่างชิ้นส่วน
import { useEffect, useState } from "react";
import { t } from "../lib/lang";
import { Rich } from "./anim";

const PARTS = [
  { name: "หน้าจอ", by: "React", text: "รับรูป แถบปรับ และปุ่มทั้งหมด" },
  { name: "เธรดแยก", by: "Web Worker", text: "ทำงานหนักข้างหลัง หน้าจอจึงไม่ค้าง" },
  { name: "typist.js", by: "ล่ามที่เครื่องมือสร้างให้", text: "แปลงค่าไปมาระหว่าง JavaScript กับ Rust" },
  { name: "ตัววาด", by: "Rust เป็น WebAssembly", text: "คิดว่าจะเคาะตัวไหน ตรงไหน" },
];
const GO = ["ส่งรูปกับค่าที่ตั้งไว้", "ส่งต่อให้ทำข้างหลัง", "แปลเป็นข้อมูลที่ Rust อ่านได้", "คิดจนได้รายการเคาะแป้น"];
const BACK = ["พิมพ์ให้ดูด้วย three.js", "ส่งรายการกลับหน้าจอ", "แปลรายการกลับเป็นตัวเลขของ JavaScript"];
const ROUTE = [0, 1, 2, 3, 2, 1, 0];

export function Parts() {
  const [step, setStep] = useState(3);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setStep((s) => (s + 1) % ROUTE.length), 1700);
    return () => clearInterval(id);
  }, []);
  const at = ROUTE[step]!;
  return (
    <section className="band dark parts">
      <h2>{t("ข้างในโปรแกรมใครทำอะไร")}</h2>
      <p>
        <Rich>
          {
            "`typist.js` คือล่าม หน้าเว็บพูดภาษา JavaScript ส่วนตัววาดเขียนด้วย Rust สองฝั่งคุยกันตรง ๆ ไม่ได้ เครื่องมือชื่อ wasm-bindgen สร้างไฟล์นี้ให้ใหม่ทุกครั้งที่แปลง Rust จึงไม่ต้องแก้เอง"
          }
        </Rich>
      </p>
      <ol>
        {PARTS.map((p, i) => (
          <li key={p.name} className={i === at ? "now" : ""}>
            <b>{t(p.name)}</b>
            <i>{t(p.by)}</i>
            <span>{t(p.text)}</span>
          </li>
        ))}
      </ol>
      <p className="say" aria-hidden="true">
        {t((step < 4 ? GO[step] : BACK[at]) ?? "")}
      </p>
    </section>
  );
}
