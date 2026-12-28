// ตรวจเรื่อง กระดาษ แถบปรับ และกรณีแปลก
import { crop, fresh, type Test } from "./steps";
import { alertText, all, button, dialog, drawn, give, must, photo, press, slide, strikes, until, wait } from "./tools";

export const paper: Test[] = [
  [
    "กดหลายปุ่มติดกันในจังหวะเดียว ได้ครบทุกปุ่ม",
    async () => {
      for (const n of ["A3", "คน", "เล็ก"]) button(n)!.click();
      await wait(60);
      for (const n of ["A3", "คน", "เล็ก"]) must(button(n)!.getAttribute("aria-pressed") === "true", `${n} หาย`);
      for (const n of ["A4", "คมแบบลายเส้น", "ปกติ"]) await press(n);
    },
  ],
  [
    "ครอปให้เต็มกรอบ ลาก ขยาย แล้ววาดเต็มกระดาษ",
    async () => {
      await press("ครอปรูป");
      await press("ครอปให้เต็มกรอบ");
      await slide("ขยายรูป", 2, dialog()!);
      await slide("ขอบขาวรอบภาพ", 0, dialog()!);
      await crop();
      await drawn();
      const { raw, sheet } = strikes();
      let low = 0;
      for (let i = 1; i < raw.length; i += 4) low = Math.max(low, raw[i]!);
      must(low > sheet.h * 0.95, "ครอปเต็มแล้วต้องพิมพ์ถึงขอบล่าง");
    },
  ],
  [
    "กระดาษทุกขนาด ทุกแนว และขนาดตัวอักษร",
    async () => {
      for (const [n, w, h] of [
        ["A5", 583, 827],
        ["จัตุรัส", 827, 827],
        ["A3", 1169, 1654],
      ] as const) {
        await press(n);
        await press("วาดใหม่ตามค่าที่ปรับ");
        await drawn();
        const s = strikes().sheet;
        must(s.w === w && s.h === h, `${n} ได้ ${s.w} × ${s.h}`);
      }
      await press("นอน");
      await press("A5");
      await press("เล็ก");
      await press("วาดใหม่ตามค่าที่ปรับ");
      await drawn();
      must(strikes().sheet.w > strikes().sheet.h, "แนวนอนต้องกว้างกว่าสูง");
    },
  ],
  [
    "กระดาษกำหนดเอง ค่าเกินช่วงหรือว่างถูกปรับให้ใช้ได้",
    async () => {
      await press("กำหนดเอง");
      must(
        (await slide("กว้าง (mm)", 9999)) &&
          document.querySelector<HTMLInputElement>("[aria-label='กว้าง (mm)']")!.value === "600",
        "ต้องไม่เกิน 600",
      );
      await slide("กว้าง (mm)", "");
      must(
        document.querySelector<HTMLInputElement>("[aria-label='กว้าง (mm)']")!.value === "600",
        "ค่าว่างต้องกลับเป็นค่าเดิม",
      );
      await slide("กว้าง (mm)", 60);
      await slide("สูง (mm)", 60);
      await press("วาดใหม่ตามค่าที่ปรับ");
      await drawn();
      must(!alertText() && strikes().sheet.w === 283, `กระดาษเล็กสุด ${strikes().sheet.w} ${alertText()}`);
      await press("A5");
      await press("ตามรูป");
      await press("ปกติ");
    },
  ],
  [
    "เลื่อนทุกแถบจนสุดสองด้าน แล้วยังวาดได้",
    async () => {
      const bars = [
        "ความสว่าง",
        "ความต่างของมืดกับสว่าง",
        "ความชัดของเส้น",
        "ดึงแสงเงาที่ซ่อนอยู่",
        "ความเข้มของส่วนมืด",
        "เน้นแสงเงามากกว่าเส้น",
        "ความหลากหลายของตัวอักษร",
      ];
      for (const v of [0, 1]) {
        await press("คมแบบลายเส้น");
        for (const b of bars) if (b !== "ความสว่าง") await slide(b, v);
        await press("วาดใหม่ตามค่าที่ปรับ");
        await drawn();
        must(!alertText() && strikes().raw.length > 400, `สุดด้าน ${v} ${alertText()}`);
      }
      await press("คน");
      await press("คมแบบลายเส้น");
    },
  ],
  [
    "รูปขาวล้วน บอกว่าไม่มีอะไรให้พิมพ์ ภาพเดิมไม่หาย",
    async () => {
      const before = strikes().order.length;
      give(await photo(200, 200, "ขาว.png", true));
      await crop();
      await until(() => alertText().includes("สว่างเกินไป"), "ข้อความรูปสว่างเกินไป", 20_000);
      must(strikes().order.length === before, "ภาพเดิมต้องยังอยู่");
      await press("ปิดข้อความนี้");
    },
  ],
  [
    "กดวาดรัว ได้ผลของครั้งล่าสุด",
    async () => {
      await fresh();
      for (let i = 0; i < 4; i++) (button("สุ่มใหม่") as HTMLButtonElement).click();
      await wait(60);
      await drawn();
      const seed = document.querySelector<HTMLInputElement>("[aria-label='เลข seed']")!.value;
      const top = document.querySelector<HTMLElement>(
        "[aria-label='seed ที่เคยวาด'] button[aria-pressed=true]",
      )!.innerText;
      must(top.startsWith(seed), `ช่อง seed ${seed} แต่ภาพเป็น ${top}`);
    },
  ],
  [
    "เปลี่ยนสีทุกช่อง แล้วคืนสีตั้งต้น",
    async () => {
      const boxes = all<HTMLInputElement>("input[type=color]");
      must(boxes.length === 8, `มี ${boxes.length} ช่องสี`);
      const first = boxes.map((b) => b.value).join();
      for (const b of boxes) await slide(b.getAttribute("aria-label")!, "#3355aa");
      await press("คืนสีตั้งต้น");
      must(
        all<HTMLInputElement>("input[type=color]")
          .map((b) => b.value)
          .join() === "#17171a,#ffffff,#ffffff,#23262b,#9c2f2f,#17181b,#17171a,#ffffff",
        `คืนสีไม่ครบ เดิม ${first}`,
      );
    },
  ],
];
