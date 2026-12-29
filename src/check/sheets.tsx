// ตรวจของที่เก็บไว้ในเครื่อง ใบคำสั่งค้างหลายใบ รอยแปรงของ seed และเบราว์เซอร์ที่ห้ามเก็บ
import { NAME, readSeeds, saveSeeds, type Seed } from "../lib/keep";
import { footOf, makeGuide } from "../lib/guide";
import { sheetOf } from "../lib/paper";
import { START } from "../lib/recipe";
import { readLeft } from "../lib/sheets";
import { loadGlyphs } from "../ui/glyphs";
import { printer } from "../ui/GuidePaper";
import { bar, blankPage, desk, tap } from "./free";
import { handTo, visit } from "./care";
import { drag, settle } from "./fresh";
import { works } from "./safe";
import { close, fresh, type Test } from "./steps";
import { all, button, dialog, drawn, must, photo, press, slide, stage, text, until, wait } from "./tools";

const rows = () => all<HTMLElement>("button[data-line]");
const ticked = () => rows().filter((r) => r.ariaChecked === "true").length;
const openGuide = async () => {
  await press("ใบคำสั่งพิมพ์");
  await until(() => rows().length > 4, "ใบคำสั่ง", 8000);
  await wait(100);
};
const lefts = () => all("[data-lefts] > li");
const sheetWorks = async () => (await works()).map(([k]) => k).filter((k) => k.startsWith("guide:"));

/** รอจนที่เก็บงานเหลืองานของใบคำสั่งเท่านี้ */
async function stay(n: number) {
  let got: string[] = [];
  for (let i = 0; i < 30; i++) {
    got = await sheetWorks();
    if (got.length === n) return;
    await wait(100);
  }
  throw new Error(`งานของใบคำสั่งต้องมี ${n} มี ${got.length}`);
}

export const sheets: Test[] = [
  [
    "ใบคำสั่งค้างไว้สองใบ กลับไปได้ทั้งคู่ ขยับความเหมือนแล้วบอกว่ามีใบเดิม และติ๊กแล้วไม่เขียนรูปซ้ำ",
    async () => {
      await press("พิมพ์ตามได้จริง");
      await fresh(300, 420, "ค้างไว้.png");
      await slide("ความเหมือน", 1);
      await openGuide();
      const put = IDBObjectStore.prototype.put;
      let wrote = 0;
      IDBObjectStore.prototype.put = function (...a: Parameters<typeof put>) {
        wrote++;
        return put.apply(this, a);
      };
      try {
        for (let i = 0; i < 4; i++) {
          await press("เสร็จแล้ว บรรทัดถัดไป");
          await wait(120);
        }
      } finally {
        IDBObjectStore.prototype.put = put;
      }
      must(ticked() === 4 && wrote === 1, `ติ๊ก 4 บรรทัดต้องเก็บงานครั้งเดียว เก็บไป ${wrote}`);
      const long = rows().length;
      await close();
      await slide("ความเหมือน", 0.5);
      await openGuide();
      const say = () => document.querySelector<HTMLElement>("[data-sibling]")?.innerText ?? "";
      must(ticked() === 0 && say().includes(`4 จาก ${long}`), `ต้องบอกว่ามีใบเดิมค้างอยู่ ได้ ${say()}`);
      await press("เสร็จแล้ว บรรทัดถัดไป");
      must(!say(), "เริ่มใบนี้แล้วไม่ต้องชวนอีก");
      await stay(2);
      await close();
      await press("ดูใบที่ค้างทั้ง 2 ใบ");
      must(lefts().length === 2, `รายการต้องมีสองใบ มี ${lefts().length}`);
      await press("พิมพ์ต่อ", lefts()[1]!);
      await until(() => rows().length === long && ticked() === 4, "ใบแรกกลับมาตรงที่ค้าง", 8000);
      await close();
      await press("ดูใบที่ค้างทั้ง 2 ใบ");
      await press("พิมพ์ต่อ", (lefts()[1] as HTMLElement).innerText.includes(`4 จาก`) ? lefts()[0]! : lefts()[1]!);
      await until(() => rows().length > 4 && ticked() === 1, "ใบที่สองกลับมาตรงที่ค้าง", 8000);
      await close();
      // ใบที่สามยังไม่ติ๊ก กดกลับไปใบเดิมจากในใบได้เลย
      await slide("ความเหมือน", 0.8);
      await openGuide();
      await press("กลับไปใบนั้น");
      await until(() => ticked() > 0, "ใบที่ค้าง", 8000);
      await close();
      await press("ดูใบที่ค้างทั้ง 2 ใบ");
      for (let n = 1; n >= 0; n--) {
        const b = all<HTMLButtonElement>("button[aria-label^='เลิกทำใบ']")[0]!;
        b.click();
        await wait(60);
        must(lefts().length === n + 1 && b.innerText.includes("ยืนยันลบ"), "ต้องกดยืนยันก่อนลบ");
        b.click();
        await wait(150);
      }
      must(text().includes("ไม่มีใบที่ค้างแล้ว") && readLeft().length === 0, "ลบแล้วต้องหายจากรายการ");
      await stay(0);
      await close();
      await press("วางอิสระ");
      await fresh();
    },
  ],
  [
    "ใบที่รุ่นก่อนเก็บไว้ยังอยู่ในรายการ พิมพ์ต่อแล้วกลายเป็นใบแบบใหม่ ไม่ซ้ำสองใบ",
    async () => {
      const old = { done: 7, total: 99, pass: 1, row: 3, photo: "รุ่นก่อน" };
      localStorage.setItem(`${NAME}guide-now`, JSON.stringify(old));
      must(readLeft().at(-1)?.photo === "รุ่นก่อน" && readLeft().at(-1)?.id === "", "ใบเก่าต้องอยู่ในรายการ");
      const { noteLeft } = await import("../lib/sheets");
      noteLeft({ ...old, id: "ใหม่", photoKey: "k", done: 8 }, true);
      const now = readLeft();
      must(now.length === 1 && now[0]!.id === "ใหม่" && now[0]!.done === 8, `ต้องเหลือใบเดียว ${JSON.stringify(now)}`);
      noteLeft({ ...old, id: "ใหม่" }, false);
      must(readLeft().length === 0, "พิมพ์ครบแล้วต้องไม่ค้าง");
    },
  ],
  [
    "seed ที่มีรอยแปรงเก็บได้ครบ 80 อัน กลับไปแล้วรอยยังอยู่ ของเดิมย้ายให้เอง และเต็มแล้วทิ้งอันเก่าสุด",
    async () => {
      await fresh(300, 420, "มีรอย.png");
      await press("ปรับสีและแสงเงา");
      await settle();
      await press("สว่างขึ้น", dialog()!);
      drag(document.querySelector<HTMLCanvasElement>("[data-tone]")!, [0.1, 0.1], [0.4, 0.1]);
      await settle();
      (dialog()!.querySelector<HTMLButtonElement>(".btn-main") ?? button("ใช้ค่านี้"))!.click();
      await drawn();
      const top = () => (JSON.parse(localStorage.getItem(`${NAME}seeds`)!) as Seed[])[0]!;
      await until(() => top().tone.paint, "seed ที่มีรอย", 5000);
      const { paint } = top().tone;
      const size = JSON.stringify(top()).length;
      must(paint.startsWith("@") && size < 15_000, `รอยแปรงต้องไม่อยู่ในรายการ ยาว ${size}`);
      const full = (await works()).find(([k]) => k === `paint:${paint}`)?.[1];
      must(typeof full === "string" && full.startsWith("data:image/png"), "รอยแปรงต้องอยู่ในที่เก็บงาน");

      // วาดภาพที่ไม่มีรอย แล้วกลับมา
      const list = () => all<HTMLButtonElement>("[aria-label='seed ที่เคยวาด'] li > button:first-child");
      await fresh(300, 420, "มีรอย.png");
      list()[1]!.click();
      await wait(200);
      await drawn();
      await press("ปรับสีและแสงเงา");
      await settle();
      must(!button("ล้างที่ระบาย", dialog()!)!.disabled, "กลับไป seed เดิมแล้วรอยแปรงหาย");
      await close();

      const was = localStorage.getItem(`${NAME}seeds`)!;
      const one = readSeeds().find((s) => s.tone.paint === paint)!;
      const eighty = Array.from({ length: 80 }, (_, i) => ({ ...one, seed: i }));
      const set = Storage.prototype.setItem;
      try {
        must(saveSeeds(eighty).ok && readSeeds().length === 80, `เก็บได้ ${readSeeds().length} จาก 80`);
        const room = localStorage.getItem(`${NAME}seeds`)!.length * 0.6;
        Storage.prototype.setItem = function (k: string, v: string) {
          if (v.length > room) throw new DOMException("เต็ม", "QuotaExceededError");
          set.call(this, k, v);
        };
        const kept = saveSeeds(eighty);
        must(kept.ok && kept.list.length > 40 && kept.list.length < 80, `เต็มแล้วเหลือ ${kept.list.length}`);
        must(readSeeds()[0]!.seed === 0 && !readSeeds().some((s) => s.seed === 79), "ต้องทิ้งอันเก่าสุดก่อน");
        Storage.prototype.setItem = () => {
          throw new DOMException("ห้าม", "SecurityError");
        };
        const none = saveSeeds(eighty);
        must(!none.ok && none.list.length === 80, "เก็บไม่ได้เลย บนจอต้องยังครบ");
      } finally {
        Storage.prototype.setItem = set;
      }
      // seed ที่รุ่นก่อนเก็บรอยทั้งภาพไว้ในรายการ เปิดเว็บแล้วต้องย้ายออกให้
      const fat = { ...one, seed: 5, tone: { ...one.tone, paint: full } };
      localStorage.setItem(`${NAME}seeds`, JSON.stringify([fat]));
      await visit(async () => {
        await until(() => localStorage.getItem(`${NAME}seeds`)!.length < 15_000, "ย้ายรอยแปรง", 8000);
        must(readSeeds()[0]!.seed === 5 && top().tone.paint === paint, "ย้ายแล้วต้องเป็น seed เดิม รอยเดิม");
      });
      localStorage.setItem(`${NAME}seeds`, was);
    },
  ],
  [
    "เบราว์เซอร์ห้ามเก็บข้อมูล ล้างทั้งหมดแล้วรูปต้องหายจากจอ และเอากลับได้",
    async () => {
      await visit(async (w, shown) => {
        const no = () => {
          throw new w.DOMException("ห้าม", "SecurityError");
        };
        await wait(800); // งานเดิมเปิดเสร็จก่อน
        for (const k of ["localStorage", "indexedDB"]) Object.defineProperty(w, k, { get: no, configurable: true });
        const page = w.document;
        handTo(w, await photo(260, 300, "ห้ามเก็บ.png"));
        await until(() => page.querySelector("dialog"), "หน้าจัดวางรูป", 20_000);
        await press("ใช้การวางแบบนี้", page);
        await until(() => button("ภาพนี้วาดตามค่าปัจจุบันแล้ว", page), "วาดเสร็จ", 30_000);
        await press("ล้างทั้งหมด", page);
        await until(() => !shown() && button("เลือกรูปก่อนวาด", page), "รูปหายจากจอ", 4000);
        await press("เอากลับคืน", page);
        await until(() => shown().includes("ห้ามเก็บ"), "รูปกลับมา", 4000);
      });
    },
  ],
  [
    "พิมพ์เองค้างไว้ เลื่อนหัวพิมพ์หรือเปลี่ยนระยะบรรทัดแล้วปิดเว็บทันที เปิดใหม่ได้ที่เดิม",
    async () => {
      const kept = () =>
        JSON.parse(localStorage.getItem(`${NAME}desk`) ?? "{}") as { x: number; y: number; gap: number };
      tap("a");
      await until(() => document.querySelector("[data-freebar]") && stage().hands, "พิมพ์เอง", 8000);
      await blankPage();
      for (const k of ["a", " ", " ", "Enter", "ArrowRight"]) tap(k);
      await press("2", bar());
      dispatchEvent(new PageTransitionEvent("pagehide")); // ปิดเว็บทันที ไม่รอรอบเก็บ
      const at = [desk().x, desk().y, 2].join();
      must([kept().x, kept().y, kept().gap].join() === at, `ปิดทันทีแล้วเก็บไม่ทัน ${JSON.stringify([kept().x, at])}`);
      tap("Enter");
      await wait(900);
      must(kept().y === desk().y, "ขยับอย่างเดียวต้องถูกเก็บ");
      await visit(async (w) => {
        const page = w.document;
        await until(() => button("พิมพ์เอง", page)?.disabled === false, "เครื่องพร้อม", 30_000);
        await press("พิมพ์เอง", page);
        const d = (await until(() => w.__stage?.hands, "พิมพ์เอง", 8000)).desk;
        must([d.x, d.y, d.gap].join() === [desk().x, desk().y, 2].join(), `เปิดใหม่หัวพิมพ์อยู่ ${[d.x, d.y, d.gap]}`);
        must(button("2", page.querySelector("[data-freebar]")!)!.ariaPressed === "true", "ปุ่มระยะบรรทัดต้องตรง");
      });
      await press("1.5", bar());
      await press("เลิกพิมพ์เอง");
    },
  ],
  [
    "ใบคำสั่งบอกแรงเคาะเบาตามค่าที่ตั้งทั้งบนจอและบนกระดาษ และบอกระยะตีนตัว M ของบรรทัดที่ 0",
    async () => {
      const paper = { ...START.paper, id: "a5" as const };
      const sheet = sheetOf(paper);
      const { paths } = await loadGlyphs(null);
      const foot = footOf(paths);
      must(foot === 12, `ตีนตัว M อยู่ที่ ${foot}`);
      const made = (force: number) => {
        const raw = Uint16Array.of(0, 0, 44, 255, 20, 0, 44, force);
        return makeGuide({ raw, order: Uint32Array.of(0, 1), sheet, paper, title: "", foot });
      };
      for (const p of [30, 60, 85, 98]) {
        const g = made(Math.round(p * 2.55));
        const marked = JSON.stringify(g.passes).includes('"light":true');
        must(marked && g.setup.some((x) => x.includes(`ราว ${p}% ของปกติ`)), `ตั้งมือเบา ${p}% แล้วใบบอก ${g.light}%`);
      }
      must(made(255).light === 0 && made(255).setup.includes("เคาะทุกตัวเต็มแรงเท่ากัน"), "เต็มแรงหมดต้องไม่มีคำว่าเบา");
      must(
        made(76).setup.some((x) => x.includes("ตีนตัว M อยู่ต่ำจากขอบบนกระดาษ 3.0 mm")),
        "ต้องบอกระยะเป็น mm",
      );
      // หน้าจริง ค่าตั้งต้น 30%
      await press("พิมพ์ตามได้จริง");
      await fresh(300, 420, "แรงเคาะ.png");
      await openGuide();
      must(
        /แรงราว 30% ของปกติ/.test(dialog()!.innerText) && dialog()!.innerText.includes("เคาะแรงราว 30%"),
        "บนจอต้องบอก 30%",
      );
      const go = printer.go;
      let page = "";
      printer.go = () => void (page = document.querySelector("#paper")!.textContent!);
      try {
        await press("พิมพ์ลงกระดาษ A4");
        await until(() => page, "ใบบนกระดาษ", 15_000);
      } finally {
        printer.go = go;
      }
      must(page.includes("ตัวจางให้เคาะแรงราว 30%") && page.includes("ตัวจาง เคาะแรงราว 30%"), "บนกระดาษต้องบอก 30%");
      must(!page.includes("ตัวที่มีคำว่า เบา"), "บนกระดาษไม่มีคำว่าเบา ต้องพูดถึงตัวจาง");
      await close();
      await press("วางอิสระ");
      await fresh();
    },
  ],
];
