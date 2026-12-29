// ตรวจว่าพลาดแล้วบอก หน้าไม่ค้าง ใช้ด้วยคีย์บอร์ดได้ และปุ่มที่ควรทำเหมือนกันทำเท่ากัน
import { engine } from "../engine/client";
import { NAME, FIRST_TONES } from "../lib/keep";
import { apart } from "../lib/legible";
import { CELL } from "../lib/paper";
import { BED_MAKERS } from "../scene/beds";
import { BEDS_OWN } from "../scene/sound";
import { firstOf } from "../ui/useArt";
import type { Kind } from "../lib/kinds";
import { sizeOf } from "../ui/useExport";
import { handTo, visit } from "./care";
import { bar, blankPage, tap } from "./free";
import { drag, settle } from "./fresh";
import { close, fresh, made, names, open, type Test } from "./steps";
import { alertText, all, button, dialog, drawn, give, must, photo, press, slide, stage, until, wait } from "./tools";

const hit = (e: Element, key: string) => {
  const ev = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  e.dispatchEvent(ev);
  return ev.defaultPrevented;
};
const seen = (e: HTMLElement) => e.focus({ focusVisible: true } as FocusOptions);
/** หน้าจอหยุดตอบนานสุดกี่มิลลิวินาทีระหว่างทำ f */
async function stuck(f: () => Promise<unknown>) {
  let [worst, last, on] = [0, performance.now(), true];
  const beat = () => {
    const now = performance.now();
    worst = Math.max(worst, now - last);
    last = now;
    if (on) setTimeout(beat, 1);
  };
  beat();
  await f();
  await wait(20);
  on = false;
  return worst;
}
const tabs = () => all<HTMLButtonElement>("[role=tab]");
const onTab = () =>
  tabs()
    .find((x) => x.ariaSelected === "true")!
    .innerText.trim();
/** สีที่เบราว์เซอร์ใช้จริง เป็นเลขสามช่อง */
function inked(css: string) {
  const c = new OffscreenCanvas(1, 1).getContext("2d")!;
  c.fillStyle = css;
  c.fillRect(0, 0, 1, 1);
  return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3) as [number, number, number];
}

export const reach: Test[] = [
  [
    "กระดาษใหญ่ที่มีรอยแปรงและเสียงคลอเตาผิงกับนาฬิกา เตรียมแล้วหน้าไม่ค้าง ผลเท่าเดิม",
    async () => {
      const big = new Uint8ClampedArray(17_400_000 * 4);
      for (let i = 0; i < big.length; i += 4001) big[i] = i % 251;
      const t = performance.now();
      const one = firstOf(big);
      const ms = performance.now() - t;
      must(ms < 250, `รอยแปรงบน A3 ตัวจิ๋วใช้ ${Math.round(ms)} ms`);
      must(one.length === 17_400_000 && one.every((v, i) => v === big[i * 4]), "รอยแปรงเพี้ยน");
      for (const id of ["fire", "clock"] as const) {
        let got: AudioBuffer | undefined;
        const worst = await stuck(async () => (got = await BEDS_OWN[id](48_000)));
        must(worst < 100, `ปั้นเสียง ${id} หน้าค้าง ${Math.round(worst)} ms`);
        const [wave, same] = [got!.getChannelData(0), BED_MAKERS[id](48_000)];
        must(wave.length === same.length && same.every((v, i) => v === wave[i]), `เสียง ${id} เปลี่ยนไปจากเดิม`);
      }
    },
  ],
  [
    "WebP ภาพผอมสูงพร้อมข้อมูลใต้ภาพไม่เกินที่ทำได้ และขนาดบนจอตรงกับไฟล์",
    async () => {
      for (const kind of ["png", "webp"] as Kind[])
        for (const [w, h] of [
          [400, 1200],
          [827, 1169],
          [300, 2400],
          [2400, 300],
          [100, 100],
        ] as const)
          for (const signed of [false, true]) {
            const { pw, ph } = sizeOf({ w, h }, 100, kind, signed);
            const most = kind === "webp" ? 16_383 : 32_767;
            must(pw > 0 && Math.max(pw, ph) <= most, `${kind} ${w} × ${h} ได้ ${pw} × ${ph}`);
          }
      const size = { w: 200, h: 4000 };
      const { pw, ph } = sizeOf(size, 100, "webp", true);
      const job = {
        raw: Uint16Array.of(20, 20, 40, 255),
        cell: CELL,
        line: 17,
        ...size,
        mm: [20, 400] as [number, number],
      };
      const look = { ink: "#111111", inkKind: "digital" as const, paper: "#ffffff", fonts: [], thai: null };
      const tall = await engine.file({ kind: "webp", ...job, ...look, caption: "ทดสอบ", scale: pw / size.w }, () => {});
      const img = await createImageBitmap(tall!);
      must(img.width === pw && img.height === ph, `ไฟล์ ${img.width} × ${img.height} บอก ${pw} × ${ph}`);
      await fresh();
      await open();
      const d = dialog()!;
      await press("PNG", d);
      await slide("ความละเอียด", 3, d);
      const sign = [...d.querySelectorAll<HTMLInputElement>("input[type=checkbox]")].at(-1)!;
      sign.click();
      await wait(40);
      const n = made.length;
      await press("ส่งออก", d.querySelector("[data-go]")!);
      await until(() => made.length > n, "ไฟล์", 30_000);
      const p = await createImageBitmap(made[n]!);
      must(
        d.innerText.includes(`${p.width.toLocaleString()} × ${p.height.toLocaleString()}`),
        `บนจอไม่ตรงกับไฟล์ ${p.width} × ${p.height}`,
      );
      sign.click();
      await close();
    },
  ],
  [
    "แถบขอบขาวเลื่อนได้เท่าที่กระดาษแผ่นนั้นเว้นได้จริง",
    async () => {
      await press("กำหนดเอง");
      await slide("กว้าง (mm)", 60);
      await slide("สูง (mm)", 60);
      await press("ครอปรูป");
      const d = dialog()!;
      const bar = await slide("ขอบขาวรอบภาพ", 0, d);
      must(bar.max === "15", `กระดาษ 60 × 60 เว้นได้ 15 แถบให้ถึง ${bar.max}`);
      const wide = () => d.querySelector<HTMLElement>("[data-crop] > div")!.offsetWidth;
      await press("ครอปให้เต็มกรอบ", d);
      const sizes: number[] = [];
      for (const v of [0, 7, 14, 15]) {
        await slide("ขอบขาวรอบภาพ", v, d);
        sizes.push(wide());
      }
      must(
        sizes.every((v, i) => !i || v < sizes[i - 1]!),
        `เลื่อนแล้วภาพต้องเปลี่ยนทุกขั้น ${sizes.join()}`,
      );
      await press("เห็นรูปครบ เว้นขอบขาว", d);
      await close();
      await press("A4");
      await press("ครอปรูป");
      must((await slide("ขอบขาวรอบภาพ", 10, dialog()!)).max === "50", "A4 ต้องได้ถึง 50");
      await close();
    },
  ],
  [
    "หน้าภาพที่พิมพ์ไม่เตรียมรูปต้นฉบับ หน้าเทียบเตรียมครั้งเดียวใช้ร่วมกันทุกหน้า",
    async () => {
      await fresh(3000, 4200, "รูปใหญ่.png");
      const Real = window.OffscreenCanvas;
      const halves: number[] = [];
      window.OffscreenCanvas = class extends Real {
        constructor(w: number, h: number) {
          super(w, h);
          if (w === 1500 && h === 2100) halves.push(performance.now());
        }
      };
      try {
        await press("ภาพที่พิมพ์");
        await wait(500);
        must(!halves.length, "หน้าภาพที่พิมพ์เตรียมรูปต้นฉบับทั้งที่ไม่ได้แสดง");
        for (const x of ["เทียบคู่กัน", "เทียบแบบเลื่อน", "เทียบคู่กัน"]) {
          await press(x);
          await wait(500);
        }
        must(halves.length === 1, `หน้าเทียบเตรียมรูปเดิม ${halves.length} ครั้ง`);
      } finally {
        window.OffscreenCanvas = Real;
      }
      await press("เครื่องพิมพ์ดีด");
    },
  ],
  [
    "อะไรพลาดแล้วต้องบอก และหายเองเมื่อทำใหม่ได้",
    async () => {
      const { want, order, grey } = engine;
      const say = "เธรดคำนวณหยุดทำงาน กรุณาเปิดหน้านี้ใหม่";
      const no = () => Promise.reject(new Error(say));
      try {
        // ภาพตัวอย่างในหน้าปรับสี
        engine.want = no;
        await press("ปรับสีและแสงเงา");
        await until(
          () => dialog()?.querySelector<HTMLElement>("[role=alert]")?.innerText.includes(say),
          "ข้อความหน้าปรับสี",
          8000,
        );
        engine.want = want;
        await slide("ความสว่าง", 0.4, dialog()!);
        await until(() => !dialog()!.querySelector("[role=alert]"), "คิดได้แล้วข้อความต้องหาย", 8000);
        await close();
        // เรียงลำดับไม่ได้ พิมพ์เองต้องยังได้
        engine.order = no;
        const missed = await fresh(300, 420, "เรียงไม่ได้.png").then(
          () => "",
          (e: Error) => e.message,
        );
        must(missed.includes("เรียงลำดับ"), `ต้องพลาดตรงเรียงลำดับ ได้ ${missed}`);
        await until(() => alertText().includes("เรียงลำดับการพิมพ์ภาพนี้ไม่ได้"), "ข้อความเรียงลำดับ", 8000);
        tap("a");
        await until(() => stage().hands, "เรียงพลาดแล้วยังพิมพ์เองได้", 8000);
        await press("เลิกพิมพ์เอง");
        engine.order = order;
        await fresh();
        await until(() => !alertText(), "ภาพใหม่เรียงได้แล้วข้อความต้องหาย", 8000);
        // ใบคำสั่ง บอกว่ากำลังทำ และพลาดแล้วเป็นภาษาที่เลือก
        await press("พิมพ์ตามได้จริง");
        await fresh();
        let go = () => {};
        engine.order = (...a) => new Promise<void>((ok) => (go = ok)).then(() => order(...a));
        await press("ใบคำสั่งพิมพ์");
        await until(() => dialog()?.innerText.includes("กำลังเรียงขั้นตอนการพิมพ์"), "ข้อความระหว่างรอใบ", 4000);
        go();
        await until(() => dialog()!.querySelector("[data-line]"), "ใบคำสั่ง", 8000);
        must(!dialog()!.innerText.includes("กำลังเรียงขั้นตอนการพิมพ์"), "ได้ใบแล้วยังบอกว่ากำลังทำ");
        await close();
        engine.order = no;
        await press("English");
        await press("Typing sheet");
        const told = await until(() => dialog()?.querySelector<HTMLElement>("[role=alert]")?.innerText, "ใบพลาด", 8000);
        must(!/[ก-๙]/.test(told), `หน้าอังกฤษมีไทยปน ${told}`);
      } finally {
        Object.assign(engine, { want, order, grey });
        dialog()?.querySelector<HTMLButtonElement>("header button")!.click();
        await wait(60);
        await press("ไทย");
      }
      await press("วางอิสระ");
      await fresh();
    },
  ],
  [
    "เปิดงานค้างไม่สำเร็จ รูปใหญ่เกิน และหมึกปั้นไม่ได้ มีข้อความบอกทุกครั้ง",
    async () => {
      await press("พิมพ์ตามได้จริง");
      await fresh(300, 420, "ค้างแล้วเปิดไม่ได้.png");
      await press("ใบคำสั่งพิมพ์");
      await until(() => dialog()?.querySelector("[data-line]"), "ใบคำสั่ง", 8000);
      await press("เสร็จแล้ว บรรทัดถัดไป");
      await wait(400);
      await close();
      await visit(async (w) => {
        const page = w.document;
        const said = () => page.querySelector<HTMLElement>("[role=alert]")?.innerText ?? "";
        // เปิดเว็บมาแล้วเธรดปั้นหมึกล้มทุกครั้ง
        const post = w.Worker.prototype.postMessage;
        w.Worker.prototype.postMessage = function (this: Worker, ...a: unknown[]) {
          const ask = a[0] as { glyphs?: { paths?: unknown } };
          if (ask.glyphs?.paths) return void w.setTimeout(() => this.dispatchEvent(new w.Event("error")), 50);
          return (post as (...a: unknown[]) => void).apply(this, a);
        };
        await until(() => said().includes("ปั้นเนื้อหมึกไม่ได้"), "ข้อความเรื่องหมึก", 20_000);
        w.Worker.prototype.postMessage = post;
        await until(() => button("พิมพ์ต่อ", page)?.disabled === false, "แถบพิมพ์ต่อ", 20_000);
        await wait(500);
        await press("ปิดข้อความนี้", page);
        const real = w.createImageBitmap;
        w.createImageBitmap = (() => Promise.reject(new Error("ใหญ่เกิน"))) as typeof real;
        await press("พิมพ์ต่อ", page);
        await until(() => said().includes("300 × 420 พิกเซล เบราว์เซอร์เปิดไม่ไหว"), `งานค้างที่เปิดไม่ได้ ${said()}`, 8000);
        await press("ปิดข้อความนี้", page);
        handTo(w, new File(["ไม่ใช่รูป"], "เสีย.png", { type: "image/png" }));
        await until(() => said().includes("ไฟล์อาจเสีย"), "ไฟล์เสียจริง", 8000);
        w.createImageBitmap = real;
      });
      await press("วางอิสระ");
      await fresh();
    },
  ],
  [
    "ลากรูปในหน้าเว็บเอง แผ่นวางรูปไม่ขึ้น ลากไฟล์จากข้างนอกยังขึ้น",
    async () => {
      const loose = all<HTMLImageElement>("#root img").filter((i) => i.draggable);
      must(all("#root img").length > 1 && !loose.length, `รูปที่ยังลากได้ ${loose.map((i) => i.alt).join()}`);
      const app = document.querySelector("[data-app]")!;
      const dt = new DataTransfer();
      dt.items.add(await photo(40, 40, "ลาก.png"));
      const send = (type: string, dataTransfer = dt) =>
        app.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }));
      const cover = () => document.body.innerText.includes("วางรูปตรงนี้");
      const words = new DataTransfer();
      words.setData("text/plain", "ข้อความ");
      send("dragover", words);
      await wait(40);
      must(!cover(), "ลากข้อความแล้วแผ่นวางรูปขึ้น");
      send("dragstart");
      send("dragover");
      await wait(40);
      must(!cover(), "ลากรูปในหน้าแล้วแผ่นวางรูปขึ้น");
      send("drop");
      await wait(300);
      must(!dialog(), "ปล่อยรูปในหน้าแล้วกลายเป็นเปิดรูปใหม่");
      send("dragover");
      await wait(40);
      must(cover(), "ลากไฟล์จากข้างนอกแล้วแผ่นต้องขึ้น");
      send("dragleave");
      await wait(40);
      must(!cover(), "ลากออกแล้วแผ่นต้องหาย");
    },
  ],
  [
    "ใช้คีย์บอร์ดล้วน สลับแท็บ เลื่อนเส้นแบ่ง ดูภาพ และเลือกส่วนที่ครอปได้",
    async () => {
      await press("เครื่องพิมพ์ดีด");
      seen(tabs()[0]!);
      hit(document.activeElement!, "ArrowRight");
      await wait(60);
      must(onTab() === "ภาพที่พิมพ์" && document.activeElement === tabs()[1], `ลูกศรขวาได้ ${onTab()}`);
      hit(document.activeElement!, "End");
      await wait(60);
      must(onTab() === "เทียบแบบเลื่อน", `End ได้ ${onTab()}`);
      must(tabs().filter((x) => x.tabIndex === 0).length === 1, "กด Tab ต้องหยุดที่แท็บเดียว");
      const line = await until(() => document.querySelector<HTMLElement>("[data-split]"), "ที่จับเส้นแบ่ง", 2000);
      await wait(300);
      const from = line.offsetLeft;
      for (let i = 0; i < 5; i++) hit(line, "ArrowRight");
      await until(() => line.ariaValueNow === "60", `เส้นแบ่งอยู่ที่ ${line.ariaValueNow}`, 3000);
      must(line.offsetLeft > from + 20, "ที่จับไม่ตามเส้น");
      for (let i = 0; i < 5; i++) hit(line, "ArrowLeft");
      const c = document.querySelector<HTMLCanvasElement>("[data-compare]")!;
      const shot = () => c.toDataURL();
      await wait(1300);
      const a = shot();
      for (const k of ["+", "+", "ArrowLeft", "ArrowDown"]) must(hit(c, k), `แป้น ${k} ไม่ทำงาน`);
      await wait(1300);
      must(shot() !== a, "ขยายและเลื่อนด้วยแป้นแล้วภาพไม่เปลี่ยน");
      hit(c, "0");
      seen(tabs()[3]!);
      hit(document.activeElement!, "Home");
      await wait(60);
      must(onTab() === "เครื่องพิมพ์ดีด", "Home ต้องกลับแท็บแรก");
      await press("ครอปรูป");
      const d = dialog()!;
      await press("ครอปให้เต็มกรอบ", d);
      await slide("ขยายรูป", 2, d);
      const img = d.querySelector<HTMLElement>("[data-crop] img")!;
      const at = () => [img.style.left, img.style.top, img.style.width].join();
      const crop = d.querySelector<HTMLElement>("[data-crop]")!;
      must(crop.tabIndex === 0, "ช่องครอปต้องเดินมาถึงด้วย Tab");
      for (const k of ["ArrowRight", "ArrowDown", "+"]) {
        const was = at();
        hit(crop, k);
        await wait(40);
        must(at() !== was, `ครอป กด ${k} แล้วรูปไม่ขยับ`);
      }
      await close();
    },
  ],
  [
    "โปรแกรมอ่านจอได้ยินค่าของแถบ ปุ่มลบที่รอยืนยัน ขั้นของการวาด และปิดหน้าต่างแล้วกลับไปปุ่มเดิม",
    async () => {
      const mute = all<HTMLInputElement>("input[type=range]").filter((e) => {
        const shown = e.closest("label")?.querySelector(".tabular-nums")?.textContent ?? "";
        return (e.getAttribute("aria-valuetext") ?? "") !== shown;
      });
      must(!mute.length, `แถบที่ไม่บอกค่า ${mute.map((e) => e.ariaLabel).join()}`);
      const del = all<HTMLButtonElement>("[aria-label='seed ที่เคยวาด'] li > button:last-child")[0]!;
      del.click();
      await wait(40);
      must(del.ariaLabel!.startsWith("ยืนยันลบ seed"), `ปุ่มลบอ่านว่า ${del.ariaLabel}`);
      del.focus();
      del.blur();
      await wait(40);
      for (const name of ["ครอปรูป", "ปรับสีและแสงเงา", "ส่งออก"]) {
        const b = button(name)!;
        b.focus();
        b.click();
        await until(dialog, name, 4000);
        await close();
        must(document.activeElement === b, `ปิดหน้า${name}แล้วโฟกัสไปอยู่ที่ ${document.activeElement?.tagName}`);
      }
      (document.activeElement as HTMLElement).blur();
      const heard = new Set<string>();
      const o = new MutationObserver(() => {
        const live = document.querySelector("[data-making] [role=status], [data-making][role=status]");
        if (live) heard.add(live.textContent ?? "");
      });
      o.observe(document.body, { childList: true, subtree: true, characterData: true });
      await press("เล็กมาก");
      give(await photo(600, 800, "ฟังเสียง.png"));
      await press("ใช้การวางแบบนี้");
      await drawn();
      o.disconnect();
      const said = [...heard];
      must(
        said.length > 0 && said.length <= 4 && !said.some((s) => /\d/.test(s)),
        `อ่านออกเสียง ${said.length} ครั้ง ${said.slice(0, 3).join(" · ")}`,
      );
      await press("ปกติ");
      await fresh();
    },
  ],
  [
    "ข้อความแดงกับเขียวอ่านออกบนแผงทุกสี รวมสีเทากลางที่เลือกเอง",
    async () => {
      const was = localStorage.getItem(`${NAME}tones`);
      try {
        for (const panel of ["#808080", "#6b6b6b", "#5a7a5a", "#b0b0b0", "#1f1f23", "#f8f2e6", "#ffffff"]) {
          const text = apart(inked(panel), [0, 0, 0]) > apart(inked(panel), [255, 255, 255]) ? "#000000" : "#ffffff";
          localStorage.setItem(`${NAME}tones`, JSON.stringify({ ...FIRST_TONES, panel, text }));
          await visit(async (w) => {
            const page = w.document;
            await until(() => button("ส่งออก", page)?.disabled === false, "เปิดงานเดิม", 20_000);
            await press("ส่งออก", page);
            for (const [name, css] of [
              ["ข้อดี", ".text-green-700"],
              ["ข้อเสีย", ".text-red-700"],
            ] as const) {
              const e = page.querySelector(`dialog ${css}`)!;
              const k = apart(inked(w.getComputedStyle(e).color), inked(panel));
              must(k >= 4.5, `แผง ${panel} ${name} ต่างแค่ ${k.toFixed(2)} เท่า`);
            }
          });
        }
      } finally {
        if (was === null) localStorage.removeItem(`${NAME}tones`);
        else localStorage.setItem(`${NAME}tones`, was);
      }
    },
  ],
  [
    "Esc ล้างข้อความสุดขอบเหมือนปุ่มเลิก คืนค่าทั้งหมดแล้วย้อนได้ครบ และชื่อไฟล์ใบคำสั่งมี seed",
    async () => {
      await press("เครื่องพิมพ์ดีด");
      tap("a");
      await until(() => document.querySelector("[data-freebar]") && stage().hands, "พิมพ์เอง", 8000);
      await blankPage();
      for (let i = 0; i < 200 && !bar().innerText.includes("สุดขอบขวาแล้ว"); i++) {
        tap("m");
        if (i % 20 === 19) await wait(30);
      }
      must(bar().innerText.includes("สุดขอบขวาแล้ว"), "ต้องสุดขอบก่อน");
      tap("Escape");
      await until(() => !document.querySelector("[data-freebar]"), "Esc เลิกพิมพ์เอง", 3000);
      await press("พิมพ์เอง");
      await until(() => document.querySelector("[data-freebar]"), "กลับมาพิมพ์เอง", 4000);
      must(!bar().innerText.includes("สุดขอบขวาแล้ว"), "Esc แล้วเปิดใหม่ยังเห็นข้อความเก่า");
      await blankPage();
      await press("เลิกพิมพ์เอง");

      await press("ปรับสีและแสงเงา");
      await settle();
      const d = dialog()!;
      const val = () => Number(d.querySelector<HTMLInputElement>("input[aria-label='ความสว่าง']")!.value);
      await press("สว่างขึ้น", d);
      drag(d.querySelector("[data-tone]")!, [0.2, 0.2], [0.5, 0.2]);
      await settle();
      await slide("ความสว่าง", 0.31, d);
      await press("คืนค่าตั้งต้นทั้งหมด", d);
      must(val() !== 0.31, "คืนค่าแล้วแถบต้องกลับ");
      await press("ย้อนหนึ่งขั้น", d);
      must(val() === 0.31 && !button("ล้างที่ระบาย", d)!.disabled, `ย้อนแล้วแถบต้องคืนด้วย ได้ ${val()}`);
      await press("ย้อนหนึ่งขั้น", d);
      must(val() === 0.31 && button("ล้างที่ระบาย", d)!.disabled, "ย้อนรอยแปรงแล้วแถบที่เลื่อนทีหลังต้องอยู่เดิม");
      await press("ไม่ใช้แปรง", d);
      await close();

      await press("พิมพ์ตามได้จริง");
      await fresh();
      await press("ใบคำสั่งพิมพ์");
      await until(() => dialog()?.querySelector("[data-line]"), "ใบคำสั่ง", 8000);
      await press("เก็บเป็นข้อความ");
      const seed = document.querySelector<HTMLInputElement>("[aria-label='เลข seed']")!.value;
      must(names.at(-1)!.includes(`-seed${seed}-`), `ชื่อไฟล์ ${names.at(-1)}`);
      await close();
      await press("วางอิสระ");
      await fresh();
    },
  ],
];
