// ตรวจว่าใช้เสร็จแล้วเก็บกวาด หน้าต่างพิมพ์ แรมการ์ดจอ และเครื่องมือของตัวตรวจเอง
import { engine } from "../engine/client";
import { sheetOf } from "../lib/paper";
import { START } from "../lib/recipe";
import { loadModel } from "../scene/model";
import { Stage } from "../scene/stage";
import { loadGlyphs } from "../ui/glyphs";
import { close, crop, fresh, type Test } from "./steps";
import { button, drawn, give, links, must, photo, press, stage, titleOf, until, wait } from "./tools";

type Inside = { view: { gl: { info: { memory: { textures: number } }; getContext(): WebGL2RenderingContext } } };
const cardOf = (s: Stage) => (s as unknown as Inside).view.gl;

export const tidy: Test[] = [
  [
    "ใบ A4 แขวนรอจนหน้าต่างพิมพ์ปิด เบราว์เซอร์ที่ไม่หยุดรอก็ได้ใบครบและชื่อไฟล์ถูก",
    async () => {
      const real = window.print;
      const title = document.title;
      let asked = 0;
      window.print = () => void asked++; // แบบเบราว์เซอร์ที่คืนทันทีแล้วค่อยอ่านหน้า
      try {
        await press("พิมพ์ตามได้จริง");
        await fresh(300, 420, "รอพิมพ์.png");
        await press("ใบคำสั่งพิมพ์");
        await until(() => button("เก็บเป็น PDF"), "ใบคำสั่ง", 8000);
        const ends = [
          () => dispatchEvent(new Event("afterprint")),
          () => document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })),
        ];
        for (const [i, end] of ends.entries()) {
          await press("เก็บเป็น PDF");
          await until(() => asked === i + 1, "สั่งพิมพ์", 25_000);
          await wait(500);
          must(document.getElementById("paper"), "หน้าต่างพิมพ์ยังเปิดอยู่ ใบต้องยังแขวนอยู่");
          must(document.title.includes("ใบคำสั่ง"), `ชื่อไฟล์คือ ${document.title}`);
          end();
          await until(() => !document.getElementById("paper"), "พิมพ์เสร็จแล้วต้องเก็บใบ", 2000);
          must(document.title === title, `ชื่อหน้าต้องกลับเป็นเดิม ได้ ${document.title}`);
        }
        must(asked === 2, `สั่งพิมพ์ ${asked} ครั้ง`);
      } finally {
        window.print = real;
        await close();
      }
      await press("วางอิสระ");
      await fresh();
    },
  ],
  [
    "เปลี่ยนขนาดกระดาษ 20 รอบ ลายในการ์ดจอไม่เพิ่ม ปิดเวทีแล้วคืนการ์ดจอทันที",
    async () => {
      const host = document.createElement("div");
      host.style.cssText = "position:fixed;left:-2000px;top:0;width:600px;height:400px";
      document.body.append(host);
      const colors = { ink: "#17171a", paper: "#ffffff", body: "#17181b", screen: "#ffffff" };
      const s = new Stage(host, await loadModel(), await loadGlyphs(null), colors);
      try {
        s.manual = true;
        const count = () => cardOf(s).info.memory.textures;
        const seen: number[] = [];
        for (let i = 0; i < 20; i++) {
          const sheet = sheetOf({ ...START.paper, id: i % 2 ? "a5" : "a4" });
          s.load({ raw: new Uint16Array(4), order: new Uint32Array(1), sheet });
          s.advance(0.01);
          seen.push(count());
          await wait(20);
        }
        must(seen[1]! > 5, `ต้องมีลายขึ้นการ์ดจอจริง ได้ ${seen[1]}`);
        must(seen.at(-1)! <= seen[1]!, `ลายในการ์ดจอเพิ่มจาก ${seen[1]} เป็น ${seen.at(-1)}`);
      } finally {
        const card = cardOf(s).getContext();
        s.free();
        host.remove();
        must(card.isContextLost(), "ปิดเวทีแล้วต้องคืนการ์ดจอทันที");
      }
      must(!cardOf(stage()).getContext().isContextLost(), "เวทีบนจอต้องยังอยู่");
    },
  ],
  [
    "ลิงก์บนหน้าวาดพาไปหน้าที่มีจริง",
    async () => {
      const list = links(document.querySelector("#root")!);
      must(list.length > 0, "ไม่เจอลิงก์เลย");
      const slides = list.find((a) => a.innerText.includes("ดูว่าทำงานยังไง"))!;
      const name = await titleOf(slides);
      must(name.includes("ทุกฟังก์ชัน"), `พาไป ${name}`);
    },
  ],
  [
    "ตัวตรวจเอง วาดล้มแล้วต้องฟ้อง ไม่ตรวจต่อกับภาพเก่า และช่องเก็บภาพไม่รับชื่อไฟล์แปลก",
    async () => {
      const { draw } = engine;
      engine.draw = () => Promise.reject(new Error("แกล้งล้ม"));
      let told = "";
      try {
        give(await photo(300, 420, "แกล้งล้ม.png"));
        await crop();
        await drawn().catch((e: Error) => (told = e.message));
      } finally {
        engine.draw = draw;
      }
      must(told.includes("วาดไม่สำเร็จ"), "วาดล้มแล้วตัวตรวจไม่รู้");
      for (const name of ["..", ".env", "a?b"]) {
        const got = await fetch(`/api/devshot?name=${encodeURIComponent(name)}`, { method: "POST", body: "x" });
        must(got.status === 400, `ชื่อ ${name} ได้ ${got.status}`);
      }
      must((await fetch("/api/devshot?name=x.txt")).status === 403, "รับเฉพาะที่หน้านี้ส่ง");
      await fresh();
    },
  ],
];
