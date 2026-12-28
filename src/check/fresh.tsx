// ตรวจของชุดสอง ปรับโทน กระดาษตามรูป ขนาดตัว อักษรไทย เปิดงานค้าง และข้อมูลในไฟล์ส่งออก
import { stampOf } from "../lib/label";
import { LATIN, still } from "../lib/letters";
import { SIZES } from "../lib/paper";
import { close, crop, fresh as again, made, names, open, type Test } from "./steps";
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
  strikes,
  text,
  until,
  wait,
} from "./tools";

const redraw = async () => {
  await press("วาดใหม่ตามค่าที่ปรับ");
  await drawn();
};
const canvas = () => document.querySelector<HTMLCanvasElement>("[data-tone]")!;
/** ความสว่างเฉลี่ยของกรอบเล็กตรงตำแหน่งที่บอกเป็นส่วนของรูป */
function lightAt(x: number, y: number) {
  const c = canvas();
  const n = 9;
  const d = c.getContext("2d")!.getImageData(Math.floor(c.width * x) - 4, Math.floor(c.height * y) - 4, n, n).data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += d[i]!;
  return sum / (n * n);
}
/** รอจนได้ภาพคมของค่าล่าสุด */
const settle = async () => {
  await wait(80);
  await until(() => canvas().ariaBusy === "false", "ภาพตัวอย่าง", 15_000);
  await wait(40);
};
/** ฉากหลังเข้มสีเดียว มีวงกลมสว่างตรงกลาง */
async function portrait() {
  const ctx = new OffscreenCanvas(300, 300).getContext("2d")!;
  ctx.fillStyle = "#101a70";
  ctx.fillRect(0, 0, 300, 300);
  ctx.fillStyle = "#d8b090";
  ctx.beginPath();
  ctx.arc(150, 170, 80, 0, 7);
  ctx.fill();
  return new File([await ctx.canvas.convertToBlob()], "หน้าคน.png", { type: "image/png" });
}
/** ลากเมาส์บนรูป ตำแหน่งเป็นส่วนของรูป */
function drag(el: Element, from: [number, number], to: [number, number]) {
  const b = el.getBoundingClientRect();
  const send = (type: string, [x, y]: [number, number]) =>
    el.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        pointerId: 1,
        clientX: b.left + b.width * x,
        clientY: b.top + b.height * y,
      }),
    );
  Object.assign(el, { setPointerCapture: () => undefined }); // เมาส์จำลองจับไว้ไม่ได้
  send("pointerdown", from);
  for (let i = 1; i <= 6; i++)
    send("pointermove", [from[0] + ((to[0] - from[0]) * i) / 6, from[1] + ((to[1] - from[1]) * i) / 6]);
  send("pointerup", to);
}
const thaiPart = () => {
  const { raw } = strikes();
  let n = 0;
  for (let i = 2; i < raw.length; i += 4) if (raw[i]! >= LATIN.length) n++;
  return n / (raw.length / 4);
};

export const fresh: Test[] = [
  [
    "ปรับแสงเงาทั้งภาพ เห็นผลทันที และคืนค่าได้",
    async () => {
      give(await portrait());
      await press("ปรับสีก่อนวาด");
      await until(() => dialog()?.getAttribute("aria-label") === "ปรับสีและแสงเงา", "หน้าปรับสี", 4000);
      await settle();
      const reset = button("คืนค่าตั้งต้นทั้งหมด", dialog()!)!;
      if (!reset.disabled) reset.click(); // ข้อก่อนหน้าอาจปรับค้างไว้
      await settle();
      const back = lightAt(0.1, 0.1);
      const face = lightAt(0.5, 0.57);
      await slide("ส่วนมืดและเงา", 1, dialog()!);
      await settle();
      must(lightAt(0.1, 0.1) > back + 25, `เงาต้องจางลง ${back} เป็น ${lightAt(0.1, 0.1)}`);
      await slide("ส่วนมืดและเงา", 0.5, dialog()!);
      await slide("ส่วนสว่าง", 0, dialog()!);
      await settle();
      must(lightAt(0.5, 0.57) < face - 25, `ส่วนสว่างต้องเข้มขึ้น ${face} เป็น ${lightAt(0.5, 0.57)}`);
      await slide("ส่วนกลาง", 0.8, dialog()!);
      for (const n of ["ดูความต่างสี", "สีแดง", "สีเขียว", "สีน้ำเงิน"]) await slide(n, 0.3, dialog()!);
      await press("คืนค่าการแปลงสี", dialog()!);
      await press("รูปสี", dialog()!);
      await press("หลังปรับ", dialog()!);
      await press("คืนค่าตั้งต้นทั้งหมด", dialog()!);
      await settle();
      must(Math.abs(lightAt(0.1, 0.1) - back) < 2 && Math.abs(lightAt(0.5, 0.57) - face) < 2, "คืนค่าแล้วต้องเหมือนตอนเปิด");
      must(button("คืนค่าตั้งต้นทั้งหมด", dialog()!)!.disabled, "ไม่มีอะไรให้คืนแล้วปุ่มต้องกดไม่ได้");
    },
  ],
  [
    "ลดความดำของฉากหลังด้วยการปรับสี ไม่มีอะไรถูกตัด และวาดออกมาตรงตามนั้น",
    async () => {
      const d = dialog()!;
      const back = lightAt(0.1, 0.1);
      const face = lightAt(0.5, 0.57);
      let last = back;
      for (const v of [0.6, 0.75, 1]) {
        await slide("สีน้ำเงิน", v, d);
        await settle();
        const now = lightAt(0.1, 0.1);
        must(now > last + 8, `เลื่อนสีน้ำเงินเป็น ${v} ฉากหลังต้องจางลงอีก ${last} เป็น ${now}`);
        last = now;
      }
      must(last > 130, `เลื่อนสุดแล้วฉากหลังต้องไม่ดำ ได้ ${last}`);
      must(Math.abs(lightAt(0.5, 0.57) - face) < 12, "หน้าคนต้องแทบไม่เปลี่ยน");
      await slide("สีน้ำเงิน", -1, d);
      await settle();
      must(lightAt(0.1, 0.1) <= back + 2, "เลื่อนซ้ายแล้วฉากหลังต้องเข้มขึ้นหรือเท่าเดิม");
      await slide("สีน้ำเงิน", 1, d);
      await press("วาดตามที่ปรับ", d);
      await drawn();
      const light = strikes().raw.length;
      await press("ปรับสีและแสงเงา");
      await until(dialog, "เปิดหน้าปรับสีอีกครั้ง", 4000);
      await settle();
      must(lightAt(0.1, 0.1) > last - 3, "เปิดใหม่แล้วค่าที่ปรับไว้ต้องยังอยู่");
      await press("คืนค่าตั้งต้นทั้งหมด", dialog()!);
      await press("วาดตามที่ปรับ", dialog()!);
      await drawn();
      must(strikes().raw.length > light * 1.15, `ฉากเข้มต้องพิมพ์มากกว่าฉากจาง ${strikes().raw.length} กับ ${light}`);
      await press("ปรับสีและแสงเงา");
      await until(dialog, "เปิดหน้าปรับสี", 4000);
      await settle();
    },
  ],
  [
    "แปรงระบายให้สว่าง เข้ม ลบ ย้อน ล้าง และเก็บรอยไว้กับภาพ",
    async () => {
      const d = dialog()!;
      const back = lightAt(0.1, 0.1);
      const face = lightAt(0.5, 0.57);
      drag(canvas(), [0.1, 0.1], [0.9, 0.1]);
      await settle();
      must(Math.abs(lightAt(0.5, 0.1) - back) < 3, "ยังไม่ได้เลือกแปรง ลากบนรูปแล้วต้องไม่มีอะไรเปลี่ยน");
      await press("เข้มขึ้น", d);
      await press("สว่างขึ้น", d);
      await slide("ขนาดแปรง", 40, d);
      await slide("ความแรง", 1, d);
      drag(canvas(), [0.1, 0.1], [0.9, 0.1]);
      await settle();
      must(lightAt(0.5, 0.1) > 240 && Math.abs(lightAt(0.5, 0.57) - face) < 4, `ระบายแล้วต้องสว่าง ${lightAt(0.5, 0.1)}`);
      await press("ย้อนหนึ่งขั้น", d);
      await settle();
      must(Math.abs(lightAt(0.5, 0.1) - back) < 4, "ย้อนแล้วต้องกลับมาเข้ม");
      drag(canvas(), [0.1, 0.57], [0.9, 0.57]);
      await settle();
      must(Math.abs(lightAt(0.5, 0.57) - face) < 6, "เปิดระบายเฉพาะสีใกล้กันไว้ ลากผ่านหน้าแล้วหน้าต้องไม่เปลี่ยน");
      d.querySelector<HTMLInputElement>("input[type=checkbox]")!.click();
      await press("เข้มขึ้น", d);
      drag(canvas(), [0.5, 0.57], [0.5, 0.57]);
      await settle();
      must(lightAt(0.5, 0.57) < 120, "แปรงเข้มขึ้นไม่ทำงาน");
      await press("ลบรอยแปรง", d);
      drag(canvas(), [0.5, 0.57], [0.5, 0.57]);
      await settle();
      must(Math.abs(lightAt(0.5, 0.57) - face) < 8, "ลบรอยแปรงแล้วต้องกลับเป็นเดิม");
      await press("ล้างที่ระบาย", d);
      await press("สว่างขึ้น", d);
      drag(canvas(), [0.1, 0.1], [0.9, 0.1]);
      await press("ไม่ใช้แปรง", d);
      await press("วาดตามที่ปรับ", d);
      await drawn();
      await press("ปรับสีและแสงเงา");
      await until(dialog, "เปิดหน้าปรับสีอีกครั้ง", 4000);
      await wait(900);
      must(lightAt(0.5, 0.1) > 240, "เปิดใหม่แล้วรอยแปรงต้องยังอยู่");
      await close();
    },
  ],
  [
    "กระดาษตามสัดส่วนรูป ไม่มีขอบ ไม่ถูกตัด",
    async () => {
      give(await photo(500, 300));
      await crop();
      await drawn();
      await press("ตามสัดส่วนรูป");
      await slide("ด้านยาว (mm)", 200);
      await redraw();
      const { sheet, raw } = strikes();
      must(Math.abs(sheet.w / sheet.h - 500 / 300) < 0.01, `สัดส่วน ${sheet.w} × ${sheet.h}`);
      must(Math.abs(sheet.w - (200 / 25.4) * 100) < 2, `ด้านยาว ${sheet.w}`);
      let [left, low] = [Infinity, 0];
      for (let i = 0; i < raw.length; i += 4) {
        left = Math.min(left, raw[i]!);
        low = Math.max(low, raw[i + 1]!);
      }
      must(left < 6 && low > sheet.h - 26, `ต้องพิมพ์ถึงขอบ ซ้าย ${left} ล่าง ${low}`);
      await press("A5");
      await redraw();
    },
  ],
  [
    "ขนาดตัวเจ็ดขนาด ขนาดที่ไม่มีจริงขึ้นเครื่องพิมพ์ดีดไม่ได้และบอกเหตุผล",
    async () => {
      await press("เครื่องพิมพ์ดีด");
      const count = () =>
        Number(/พิมพ์ ([\d,]+) ครั้ง/.exec(document.querySelector("aside")!.innerText)![1]!.replaceAll(",", ""));
      await press("A5"); // จิ๋วสุดบน A4 วาดราวสองนาที เกินเวลาที่ตัวตรวจรอ
      let last = Infinity;
      for (const s of SIZES) {
        await press(s.name);
        await redraw();
        const n = count();
        must(n < last, `${s.name} พิมพ์ ${n} ครั้ง ต้องน้อยกว่าตัวที่เล็กกว่า ${last}`);
        last = n;
        const tab = button("เครื่องพิมพ์ดีด")!;
        const real = button("พิมพ์ตามได้จริง")!;
        must(tab.disabled !== s.real && real.disabled !== s.real, `${s.name} เครื่องพิมพ์ดีดกดได้ผิดจากที่ควร`);
        if (!s.real) {
          must(tab.title && real.title && document.querySelector("[data-size-note]"), `${s.name} ต้องบอกเหตุผล`);
          must(document.querySelector("[data-compare=art]"), "ต้องสลับไปดูภาพให้เอง");
        }
      }
      // เลือกความกว้างเอง ลากสุดได้ตัวที่กระดาษนี้คิดไหวพอดี กดปุ่มขนาดแล้วแถบหาย
      await press("A5");
      await press("เลือกเอง");
      const bar = () => document.querySelector<HTMLInputElement>('input[aria-label="ความกว้างตัวอักษร"]');
      await slide("ความกว้างตัวอักษร", Math.log2(1.5));
      must(
        document.querySelector("aside")!.innerText.includes("1.49 mm") ||
          document.querySelector("aside")!.innerText.includes("1.50 mm"),
        "ความกว้างต้องตรงกับที่ลาก",
      );
      await redraw();
      must(count() > 1000, "ขนาดที่เลือกเองต้องวาดได้");
      await slide("ความกว้างตัวอักษร", bar()!.min);
      must(document.querySelector("[data-size-note]")!.textContent!.includes("GB"), "ตัวเล็กมากต้องบอกเวลาและแรม");
      await press("ปกติ");
      must(!bar(), "กดปุ่มขนาดแล้วแถบเลือกเองต้องหาย");
      await press("A3");
      must(button("จิ๋วสุด")!.disabled && !button("จิ๋ว")!.disabled, "A3 ต้องได้ถึงจิ๋ว ไม่ถึงจิ๋วสุด");
      await press("กำหนดเอง");
      await slide("กว้าง (mm)", 600);
      await slide("สูง (mm)", 600);
      must(button("จิ๋วสุด")!.title.includes("ใหญ่เกินไป"), "กระดาษใหญ่เกินต้องบอกเหตุผล");
      await press("A5");
      await press("ปกติ");
      await redraw();
    },
  ],
  [
    "อักษรไทยล้วน ไทยปนอังกฤษ ชุดสำเร็จ แป้นบนเครื่อง และไฟล์ HTML",
    async () => {
      const scripts = document.querySelector("[aria-label='ภาษาของตัวอักษร']")!;
      await press("ไทย", scripts);
      await redraw();
      must(thaiPart() === 1, `ไทยล้วนมีตัวอื่นปน ${thaiPart()}`);
      await press("ภาพที่พิมพ์");
      await open();
      await press("HTML", dialog()!);
      const n = made.length;
      await press("ส่งออก", dialog()!.querySelector(".overflow-y-auto")!);
      await until(() => made.length > n, "ไฟล์ HTML ไทย", 20_000);
      const html = new DOMParser().parseFromString(await made[n]!.text(), "text/html");
      const letters = [...html.querySelector("#p")!.textContent!].filter((c) => c !== " " && c !== "\u200c").length;
      must(letters === strikes().order.length, `HTML มี ${letters} จาก ${strikes().order.length} ตัว`);
      await close();
      await press("เครื่องพิมพ์ดีด");
      for (const name of ["พยัญชนะ", "สระ", "วรรณยุกต์และเครื่องหมาย", "เลขไทย", "ไม่เอาสระบนล่าง", "ทั้งหมด"])
        await press(name);
      await press("พยัญชนะ");
      await redraw();
      const { raw } = strikes();
      must(new Set(raw.filter((_, i) => i % 4 === 2)).size <= 44 && thaiPart() === 1, "เลือกพยัญชนะแล้วต้องมีไม่เกิน 44 ตัว");
      await press("พิมพ์ตามได้จริง");
      await press("ทั้งหมด");
      await redraw();
      await press("ใบคำสั่งพิมพ์");
      await until(() => all("[data-line]").length > 10, "ใบคำสั่งไทย", 5000);
      const page = dialog()!.innerText;
      must(page.includes("แป้นเกษมณี") && page.includes("→"), "ใบคำสั่งไทยต้องบอกเรื่องแคร่ไม่เลื่อน");
      // เครื่องไทยสองแบบ เลือกแล้วลูกศรต้องสลับข้าง และจำไว้
      const lines = () =>
        all<HTMLElement>("[data-line]")
          .map((e) => e.innerText.replace(/\s/g, ""))
          .join(" ");
      // คำว่า เบา คั่นหลังลูกศรได้ เมื่อสระที่เคาะเบาอยู่ต่อจากสระอีกตัว
      const [after, before] = [/\u25cc.→(?!\u25cc|‹|เบา)/, /[^\u0e31\u0e34-\u0e3a\u0e47-\u0e4d]→\u25cc/];
      must(
        before.test(lines()) && !after.test(lines()),
        `ตั้งต้นต้องเป็นแบบลงบนตัวที่เพิ่งพิมพ์ เจอ ${lines().match(/.{0,12}\u25cc.→(?!\u25cc|‹|เบา).{0,8}/)?.[0]}`,
      );
      await press("ลงช่องถัดไป", dialog()!);
      must(after.test(lines()) && !before.test(lines()), "เลือกอีกแบบแล้วใบต้องเปลี่ยน");
      must(dialog()!.innerText.includes("ต้องลงช่องถัดไป"), "ข้อเตรียมเครื่องต้องตรงกับแบบที่เลือก");
      await press("ลงบน ก", dialog()!);
      await close();
      await press("วางอิสระ");
      await press("ไทยปนอังกฤษ");
      for (const name of ["เฉพาะไทย", "เฉพาะอังกฤษ", "ตัวหนังสือสองภาษา", "ทั้งหมด"]) await press(name);
      await redraw();
      must(thaiPart() > 0.01 && thaiPart() < 0.95, `ไทยปนอังกฤษมีไทย ${thaiPart()}`);
      must(text().includes("จาก 177 ตัว") || all("[aria-label='แป้นตัวอักษร'] button").length === 177, "แป้นต้องครบ 177 ตัว");
      must([..."่้ิุ"].every(still) && !still("ก") && !still("ำ"), "แยกตัวที่แคร่ไม่เลื่อนผิด");
      await press("อังกฤษ", scripts);
      await redraw();
      must(thaiPart() === 0, "กลับมาอังกฤษแล้วต้องไม่มีตัวไทย");
    },
  ],
  [
    "ปิดเว็บแล้วเปิดใหม่ ได้ภาพเดิม และกลับไปใบคำสั่งบรรทัดที่ค้างไว้",
    async () => {
      await again(300, 420, "ใบคำสั่ง.png");
      await press("พิมพ์ตามได้จริง");
      await redraw();
      await press("ใบคำสั่งพิมพ์");
      await until(() => all("[data-line]").length > 10, "ใบคำสั่ง", 5000);
      for (let i = 0; i < 3; i++) await press("เสร็จแล้ว บรรทัดถัดไป");
      const total = all("[data-line]").length;
      await close();
      await wait(400);
      // วาดรูปอื่นทับ งานที่ทำใบคำสั่งค้างไว้ต้องยังกลับไปได้
      await press("วางอิสระ");
      await again(260, 200, "รูปถัดไป.png");
      await wait(600);
      const frame = document.createElement("iframe");
      frame.src = "/?check=view";
      frame.style.cssText = "position:fixed;inset:0;width:1400px;height:900px;opacity:0.01;pointer-events:none";
      document.body.append(frame);
      try {
        const page = () => frame.contentDocument!;
        const say = () => page()?.body?.innerText ?? "";
        await until(() => say().includes("รูปถัดไป"), "งานล่าสุดกลับมา", 15_000);
        await until(() => say().includes(`ค้างไว้ 3 จาก ${total} บรรทัด`), "แถบบอกว่าค้างอยู่ตรงไหน", 5000);
        await until(() => !button("พิมพ์ต่อ", page())!.disabled, "เปิดงานเดิมเสร็จ", 15_000);
        await press("พิมพ์ต่อ", page());
        await until(() => page().querySelectorAll("[data-line]").length === total, "ใบคำสั่งเดิม", 10_000);
        const ticked = page().querySelectorAll("[data-line][aria-checked=true]").length;
        must(ticked === 3, `กลับมาแล้วติ๊กอยู่ ${ticked} บรรทัด`);
        for (let i = 0; i < 3; i++) await press("ย้อนหนึ่งบรรทัด", page());
      } finally {
        frame.remove();
      }
    },
  ],
  [
    "ไฟล์ส่งออกทุกชนิดมีวันที่ seed และค่าที่ใช้วาด และพิมพ์ใต้ภาพได้",
    async () => {
      const seed = document.querySelector<HTMLInputElement>("[aria-label='เลข seed']")!.value;
      const today = stampOf(new Date()).slice(0, 10);
      await open();
      const d = dialog()!;
      const go = async (kind: string) => {
        await press(kind, d);
        const n = made.length;
        await press("ส่งออก", d.querySelector(".overflow-y-auto")!);
        await until(() => made.length > n, `ไฟล์ ${kind}`, 30_000);
        return made[n]!;
      };
      await slide("ความละเอียด", 2, d); // ดูแค่ข้อมูลในไฟล์ ภาพเล็กพอ
      const sign = [...d.querySelectorAll<HTMLInputElement>("input[type=checkbox]")].at(-1)!;
      for (const kind of ["PNG", "JPEG", "WebP", "SVG", "HTML"]) {
        const b = await go(kind);
        const inside = new TextDecoder().decode(await b.arrayBuffer());
        must(inside.includes(today) && inside.includes(seed) && inside.includes("knobs"), `${kind} ไม่มีข้อมูลติดไป`);
        const version = document.querySelector("[data-version]")!.textContent;
        must(
          /^\d+\.\d+\.\d+$/.test(version) && inside.includes(`Typewriter Art ${version}`),
          `${kind} เลขรุ่นไม่ตรงกับบนจอ`,
        );
        must(names.at(-1)!.includes(`seed${seed}-${today.replaceAll("-", "")}`), `ชื่อไฟล์ ${names.at(-1)}`);
        if (kind === "SVG") {
          const doc = new DOMParser().parseFromString(inside, "image/svg+xml");
          must(!doc.querySelector("parsererror"), "ใส่ข้อมูลแล้ว SVG เสีย");
        } else if (kind !== "HTML") {
          const plain = await createImageBitmap(b);
          sign.click();
          await wait(40);
          const tall = await createImageBitmap(await go(kind));
          must(tall.width === plain.width && tall.height > plain.height, `${kind} ต้องมีแถบข้อมูลใต้ภาพ`);
          sign.click();
          await wait(40);
        }
      }
      sign.click();
      await wait(40);
      for (const kind of ["SVG", "HTML"])
        must((await (await go(kind)).text()).includes("\u2003พิมพ์"), `${kind} ไม่มีข้อมูลใต้ภาพ`);
      sign.click();
      must(!alertText(), alertText());
      await close();
    },
  ],
];
