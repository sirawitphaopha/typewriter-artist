// ตรวจว่าจอบอกความจริง ฉากตรงกับรูปที่วาด ส่งออกค้างอยู่ก็รู้ ล้างอะไรบอกครบ และเก็บไม่ได้ต้องเห็นคำเตือน
import { NAME } from "../lib/keep";
import { visit } from "./care";
import { tap, typed } from "./free";
import { close, crop, fresh, made, open, type Test } from "./steps";
import { all, button, dialog, drawn, give, must, photo, press, slide, text, until, wait } from "./tools";

const film = () => document.querySelector<HTMLCanvasElement>("[data-making] canvas");
/** ในฉากมีหมึกกี่จุด */
const inked = (c: HTMLCanvasElement) => {
  const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i]! < 140) n++;
  return n;
};
const bin = () => document.querySelector<HTMLElement>("[data-bin]")?.innerText ?? "";

export const trust: Test[] = [
  [
    "ระหว่างวาด ขยับแถบหรือเลือกรูปอื่น ฉากยังเป็นรูปที่วาดอยู่และไม่เริ่มใหม่",
    async () => {
      await press("จิ๋ว");
      give(await photo(900, 1200, "มีวงกลม.png"));
      await crop();
      const c = await until(film, "ฉาก", 8000);
      await until(() => inked(c) > 200, "ตัวอักษรในฉาก", 8000);
      await wait(4000); // เพิ่งเริ่มหมึกยังน้อย ฉากเริ่มใหม่ก็ดูไม่ออก
      const before = inked(c);
      for (const v of [0.6, 0.7, 0.55]) await slide("ความสว่าง", v);
      await wait(200);
      must(film() === c, "วาดเสร็จเร็วเกินไป ตรวจไม่ได้");
      must(inked(c) >= before * 0.8, `ขยับแถบแล้วฉากเริ่มใหม่ หมึกจาก ${before} เหลือ ${inked(c)}`);
      give(await photo(900, 1200, "ขาวล้วน.png", true));
      await until(dialog, "หน้าจัดวางรูป", 8000);
      await close();
      await wait(200);
      must(film() === c, "วาดเสร็จเร็วเกินไป ตรวจไม่ได้");
      must(inked(c) >= before * 0.8, `เลือกรูปอื่นแล้วฉากเปลี่ยนตาม หมึกจาก ${before} เหลือ ${inked(c)}`);
      await until(() => !text().includes("กำลังวาด"), "วาดเสร็จ", 90_000);
      await press("ปกติ");
      await slide("ความสว่าง", 0.5);
      await fresh();
    },
  ],
  [
    "จอเตี้ย 1280 × 650 ปุ่มส่งออกกับข้อความผลอยู่ในจอโดยไม่ต้องเลื่อน",
    async () => {
      await fresh();
      await wait(600);
      await visit(
        async (w) => {
          const page = w.document;
          await until(() => button("ส่งออก", page)?.disabled === false, "เปิดงานเดิม", 20_000);
          await press("ส่งออก", page);
          await until(() => page.querySelector("dialog"), "หน้าส่งออก", 4000);
          await wait(100);
          const end = page.querySelector("dialog")!.getBoundingClientRect().bottom;
          const main = button("ส่งออก", page.querySelector("dialog")!)!;
          const go = main.getBoundingClientRect();
          must(end <= 650 && go.bottom <= end, `ปุ่มส่งออกอยู่ที่ ${go.bottom} ใต้ขอบหน้าต่าง ${end}`);
          must(main.contains(page.elementFromPoint(go.left + go.width / 2, go.top + go.height / 2)), "ปุ่มส่งออกถูกบัง");
          const body = page.querySelector("dialog .overflow-y-auto")!;
          must(body.scrollHeight > body.clientHeight && body.clientHeight > 200, "เนื้อหาต้องเลื่อนในกรอบของตัวเอง");
        },
        [1280, 650],
      );
    },
  ],
  [
    "ปิดหน้าส่งออกระหว่างทำไฟล์ ปุ่มข้างบนบอกว่าถึงไหน เปิดใหม่กดซ้อนไม่ได้ ได้ไฟล์เดียว",
    async () => {
      await open();
      const main = () => dialog()!.querySelector<HTMLButtonElement>(".btn-main")!;
      await press("PNG", dialog()!);
      await slide("ความละเอียด", 50, dialog()!);
      const n = made.length;
      const go = main();
      go.click();
      go.click();
      await wait(60);
      const told = dialog()!.innerText.includes("ปิดหน้าต่างนี้ไปทำอย่างอื่นได้");
      await close();
      const top = () => all<HTMLButtonElement>("header .btn").at(-1)!;
      must(/ส่งออก \d+%/.test(top().innerText), `ปุ่มข้างบนต้องบอกว่าถึงไหน ได้ ${top().innerText}`);
      top().click();
      await wait(60);
      must(main().disabled && told, "กำลังทำไฟล์อยู่ต้องกดซ้อนไม่ได้ และต้องบอกว่าปิดไปก่อนได้");
      await until(() => dialog()!.innerText.includes("ส่งออกแล้ว"), "ทำไฟล์เสร็จ", 90_000);
      await wait(1500);
      must(made.length === n + 1, `ต้องได้ไฟล์เดียว ได้ ${made.length - n}`);
      await close();
      must(top().innerText.trim() === "ส่งออก", "เสร็จแล้วปุ่มข้างบนต้องกลับเป็นปกติ");
    },
  ],
  [
    "ล้างแล้วบอกครบว่าอะไรหาย แผ่นที่พิมพ์เองกับที่ติ๊กไว้บอกเมื่อมีจริง ปุ่มทิ้งชื่อตรงกับที่ทำ",
    async () => {
      const was = localStorage.getItem(NAME + "desk");
      localStorage.removeItem(NAME + "desk");
      for (const k of Object.keys(localStorage)) if (k.startsWith(`${NAME}guide:`)) localStorage.removeItem(k);
      await press("ล้างทั้งหมด");
      await until(bin, "แถบล้างแล้ว", 5000);
      must(!bin().includes("แผ่นที่พิมพ์เอง") && !bin().includes("ใบคำสั่ง"), `ไม่มีของก็ไม่ต้องบอก ได้ ${bin()}`);
      await press("เอากลับคืน");
      await until(() => !bin(), "เอากลับ", 5000);
      localStorage.setItem(NAME + "desk", was ?? "{}");
      localStorage.setItem(`${NAME}guide:ลอง`, "[1]");
      await press("ล้างทั้งหมด");
      await until(bin, "แถบล้างแล้ว", 5000);
      for (const what of ["seed", "แผ่นที่พิมพ์เอง", "ที่ติ๊กไว้ในใบคำสั่ง", "จนกว่าจะเปิดรูปใหม่"])
        must(bin().includes(what), `แถบไม่ได้บอกเรื่อง ${what}`);
      must(button("ไม่เอากลับแล้ว"), "ปุ่มทิ้งต้องบอกว่าทิ้งเลย");
      await press("เอากลับคืน");
      await until(() => !bin(), "เอากลับ", 5000);
      localStorage.removeItem(`${NAME}guide:ลอง`);
      if (was === null) localStorage.removeItem(NAME + "desk");
      await until(() => button("ส่งออก")?.disabled === false, "ภาพเดิมกลับมา", 5000);
    },
  ],
  [
    "ติ๊กใบคำสั่งแล้วเบราว์เซอร์เก็บไม่ได้ เห็นคำเตือนในหน้าใบคำสั่งพร้อมเลขบรรทัด เก็บได้แล้วหายไป",
    async () => {
      await press("พิมพ์ตามได้จริง");
      await press("วาดใหม่ตามค่าที่ปรับ");
      await drawn();
      await press("ใบคำสั่งพิมพ์");
      await until(() => all("[data-line]").length > 5, "ใบคำสั่ง", 8000);
      const lost = () => dialog()!.querySelector<HTMLElement>("[data-lost]");
      const put = Storage.prototype.setItem;
      Storage.prototype.setItem = () => {
        throw new DOMException("เต็ม", "QuotaExceededError");
      };
      try {
        await press("เสร็จแล้ว บรรทัดถัดไป");
        const say = await until(lost, "คำเตือน", 3000);
        const at = say.getBoundingClientRect();
        must(/รอบที่ \d+ บรรทัด \d+/.test(say.innerText), `ต้องบอกว่าถึงบรรทัดไหน ได้ ${say.innerText}`);
        must(say.contains(document.elementFromPoint(at.left + 60, at.top + at.height / 2)), "คำเตือนถูกบัง");
      } finally {
        Storage.prototype.setItem = put;
      }
      await press("เสร็จแล้ว บรรทัดถัดไป");
      await until(() => !lost(), "เก็บได้แล้วคำเตือนต้องหาย", 3000);
      for (let i = 0; i < 2; i++) await press("ย้อนหนึ่งบรรทัด");
      await close();
      await press("วางอิสระ");
      await fresh();
    },
  ],
  [
    "ระหว่างวาด เคาะแป้นแล้วไม่มีตัวอักษรลงแผ่นที่มองไม่เห็น",
    async () => {
      tap("a");
      await until(() => document.querySelector("[data-freebar]"), "พิมพ์เอง", 8000);
      const n = typed().length;
      give(await photo(900, 1200, "เคาะ.png"));
      await crop();
      await until(film, "ฉาก", 8000);
      for (const c of "xyz") tap(c);
      await drawn();
      await press("พิมพ์เอง");
      await until(() => document.querySelector("[data-freebar]"), "พิมพ์เอง", 8000);
      must(typed().length === n, `มีตัวเกินมา ${typed().length - n} ตัว`);
      await press("เลิกพิมพ์เอง");
    },
  ],
];
