// ตรวจเรื่อง พิมพ์ อัปรูป และ seed
import { LETTERS } from "../lib/letters";
import { fresh, picks, type Test } from "./steps";
import {
  alertText,
  all,
  button,
  dialog,
  drawn,
  give,
  must,
  photo,
  press,
  slide,
  stage,
  strikes,
  text,
  until,
  wait,
} from "./tools";

export const typing: Test[] = [
  [
    "ยังไม่มีรูป ปุ่มที่ใช้ไม่ได้ต้องกดไม่ได้และบอกเหตุผล",
    async () => {
      await until(stage, "เวทีสามมิติ");
      must(button("เลือกรูปก่อนวาด")?.disabled, "ปุ่มวาดต้องกดไม่ได้");
      const n = picks.length;
      await press("เลือกรูป");
      must(picks.length === n + 1, "ปุ่มเลือกรูปไม่เปิดหน้าต่างเลือกไฟล์");
      for (const n of ["ภาพที่พิมพ์", "เทียบคู่กัน", "เทียบแบบเลื่อน", "ส่งออก"])
        must(button(n)?.disabled && button(n)?.title, `${n} ต้องบอกเหตุผล`);
    },
  ],
  [
    "ไฟล์ที่ไม่ใช่รูปและรูปเสีย ต้องบอก ไม่ใช่เงียบ",
    async () => {
      give(new File(["hello"], "note.txt", { type: "text/plain" }));
      await until(() => alertText().includes("ไม่ใช่ไฟล์รูป"), "ข้อความไฟล์ผิดชนิด", 3000);
      give(new File([new Uint8Array(50)], "bad.png", { type: "image/png" }));
      await until(() => alertText().includes("เปิดรูป bad.png ไม่ได้"), "ข้อความรูปเสีย", 3000);
      await press("ปิดข้อความนี้");
      must(!alertText(), "กดปิดแล้วข้อความต้องหาย");
    },
  ],
  [
    "อัปรูปแล้วเข้าหน้าครอป Esc ปิดได้ กดข้างนอกปิดได้",
    async () => {
      give(await photo(300, 420));
      const d = await until(dialog, "หน้าครอป", 4000);
      d.dispatchEvent(new Event("cancel", { cancelable: true }));
      await until(() => !dialog(), "Esc ต้องปิดหน้าต่าง", 2000);
      await press("ครอปรูป");
      const again = dialog()!;
      again.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      again.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await until(() => !dialog(), "กดข้างนอกต้องปิด", 2000);
      // ปิดหน้าครอปไปแล้วก็ยังสั่งวาดเองได้ กดซ้ำตอนไม่ได้เปลี่ยนอะไรได้ภาพเดิม
      await press("วาดภาพ");
      await drawn();
      const first = strikes().raw.join();
      await press("ภาพนี้วาดตามค่าปัจจุบันแล้ว");
      await drawn();
      must(strikes().raw.join() === first, "วาดซ้ำด้วยค่าเดิมต้องได้ภาพเดิม");
    },
  ],
  [
    "วาดแล้วเครื่องเริ่มพิมพ์ ทุกครั้งอยู่ในกระดาษ",
    async () => {
      await fresh();
      await until(() => stage().playing, "เริ่มพิมพ์", 5000);
      const { raw, order, sheet } = strikes();
      must(raw.length > 2000 && order.length === raw.length / 4, `พิมพ์ ${raw.length / 4} ครั้ง`);
      for (let i = 0; i < raw.length; i += 4)
        must(raw[i]! < sheet.w && raw[i + 1]! < sheet.h && raw[i + 2]! < LETTERS.length, "มีตัวอักษรหลุดกระดาษ");
    },
  ],
  [
    "พิมพ์ หยุด ข้ามไปจบ เริ่มใหม่ และกดพิมพ์ตอนจบแล้วเริ่มต้นใหม่",
    async () => {
      await press("หยุด");
      must(!stage().playing, "ต้องหยุด");
      await press("เสร็จเลย");
      must(stage().at === strikes().order.length && text().includes("พิมพ์เสร็จแล้ว"), "ต้องไปครั้งสุดท้าย");
      must(button("เสร็จเลย")!.disabled && button("เสร็จเลย")!.title === "พิมพ์ครบแล้ว", "เสร็จแล้วปุ่มต้องกดไม่ได้และบอกเหตุผล");
      await press("พิมพ์");
      must(stage().playing && stage().at < 500, "จบแล้วกดพิมพ์ต้องเริ่มต้นใหม่");
      await press("เริ่มพิมพ์ใหม่ตั้งแต่ต้น");
      await press("หยุด");
      await slide("พิมพ์ไปแล้ว", 100);
      must(stage().at === 100, `เลื่อนไป 100 ได้ ${stage().at}`);
    },
  ],
  [
    "สลับลำดับการพิมพ์ ความเร็ว มุมกล้อง และเสียง",
    async () => {
      await press("บนลงล่าง");
      await wait(300);
      const { raw, order } = strikes();
      must(raw[order[0]! * 4 + 1]! <= raw[order.at(-1)! * 4 + 1]!, "บนลงล่างต้องเริ่มจากข้างบน");
      await press("ส่วนหลักก่อน");
      await slide("ความเร็ว", 1);
      must(stage().speed === 6000, `ความเร็ว ${stage().speed}`);
      await slide("ความเร็ว", 0);
      must(stage().speed === 4, `ความเร็ว ${stage().speed}`);
      for (const n of ["ใกล้หัวพิมพ์", "มองจากบน", "ดูกลไก", "ทั้งเครื่อง"]) await press(n);
      const loud = () => button("เสียงพิมพ์ดีด")!.getAttribute("aria-pressed") === "true";
      must(!loud(), "เสียงต้องปิดไว้ก่อน");
      await press("เสียงพิมพ์ดีด");
      must(loud(), "เปิดเสียงไม่ได้");
      await press("เสียงพิมพ์ดีด");
    },
  ],
  [
    "ลดความเหมือนแล้วพิมพ์น้อยลง เพิ่มกลับได้เท่าเดิม",
    async () => {
      await press("เหมือนที่สุด");
      await wait(300);
      const full = strikes().order.length;
      await slide("ความเหมือน", 0.3);
      await until(() => strikes().order.length === Math.round(full * 0.3), "พิมพ์ 30%", 4000);
      await slide("ความเหมือน", 1);
      await until(() => strikes().order.length === full, "กลับมาเต็ม", 4000);
      await press("เกือบเหมือน");
    },
  ],
  [
    "seed เดิมได้ภาพเดิม สุ่มใหม่ได้ภาพใหม่ กดกลับไปอันเก่าได้",
    async () => {
      const a = strikes().raw.join();
      await press("สุ่มใหม่");
      await drawn();
      const b = strikes().raw.join();
      must(a !== b, "สุ่มใหม่แล้วต้องได้ภาพใหม่");
      const rows = all<HTMLButtonElement>("[aria-label='seed ที่เคยวาด'] li > button:first-child");
      must(rows.length >= 2, `เก็บ seed ไว้ ${rows.length} อัน`);
      rows[1]!.click();
      await wait(60);
      await drawn();
      must(strikes().raw.join() === a, "กลับไป seed เดิมแล้วภาพไม่เหมือนเดิม");
    },
  ],
  [
    "ลบ seed ต้องกดยืนยัน และ seed ของรูปอื่นกดไม่ได้พร้อมบอกเหตุผล",
    async () => {
      const list = () => all<HTMLElement>("[aria-label='seed ที่เคยวาด'] li");
      const n = list().length;
      const del = list()[0]!.querySelectorAll("button")[1]!;
      del.click();
      await wait(40);
      must(list().length === n && del.innerText.includes("ยืนยันลบ"), "กดครั้งแรกต้องยังไม่ลบ");
      del.click();
      await until(() => list().length === n - 1, "กดยืนยันแล้วต้องลบ", 2000);
      await fresh(260, 260, "รูปอื่น.png");
      const old = list().at(-1)!.querySelector("button")!;
      must(old.disabled && old.title.includes("ก่อน ถึงจะกลับไปภาพนี้ได้"), "seed ของรูปอื่นต้องกดไม่ได้");
    },
  ],
];
