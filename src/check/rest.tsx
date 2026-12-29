// กวาดปุ่มกับแถบที่ข้ออื่นไม่ได้แตะ ทุกแถบต้องขยับแล้วตัวเลขเปลี่ยน ทุกตัวเลือกกดแล้วต้องติด
import type { Machine } from "../scene/machine";
import { close, fresh, open, openAll, picks, type Test } from "./steps";
import { all, button, dialog, must, press, slide, stage, strikes, until, wait } from "./tools";

const shown = (e: Element) => !e.closest("[hidden]");
/** ลากจริงด้วยเมาส์จำลอง */
function drag(el: HTMLElement, dx: number, dy: number, from = 0.5) {
  const b = el.getBoundingClientRect();
  const [x, y] = [b.left + b.width * from, b.top + b.height * 0.5];
  Object.assign(el, { setPointerCapture: () => undefined, releasePointerCapture: () => undefined });
  const send = (type: string, x: number, y: number) =>
    el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, buttons: 1, clientX: x, clientY: y }));
  send("pointerdown", x, y);
  for (let i = 1; i <= 5; i++) send("pointermove", x + (dx * i) / 5, y + (dy * i) / 5);
  send("pointerup", x + dx, y + dy);
}
/** ภาพย่อของผืนวาด ไว้ดูว่าเปลี่ยนไหม */
function look(c: HTMLCanvasElement) {
  const s = new OffscreenCanvas(48, 36).getContext("2d")!;
  s.drawImage(c, 0, 0, 48, 36);
  return s.getImageData(0, 0, 48, 36).data;
}
const far = (a: Uint8ClampedArray, b: Uint8ClampedArray) =>
  a.reduce((s, v, i) => s + Math.abs(v - b[i]!), 0) / a.length;

export const rest: Test[] = [
  [
    "แถบปรับทุกแถบในแผงซ้าย ขยับแล้วตัวเลขเปลี่ยน คืนค่าได้",
    async () => {
      await fresh();
      await openAll();
      await press("วางอิสระ");
      await press("เข้ากับภาพ");
      await press("เปิด", document.querySelector("[aria-label='เปิดปิดเสียง']")!);
      let count = 0;
      const move = async (only?: string) => {
        const names = all<HTMLInputElement>("aside input[type=range]").filter((e) => shown(e) && !e.disabled);
        for (const { ariaLabel } of names) {
          if (only && ariaLabel !== only) continue;
          count++;
          const at = () => document.querySelector<HTMLInputElement>(`aside input[aria-label="${ariaLabel}"]`)!;
          const say = () => at().closest("label")!.innerText;
          const was = at().value;
          await slide(ariaLabel!, was); // แถบปัดเข้าขั้นของมันก่อน ค่าที่คืนจึงเทียบกันได้
          const before = say();
          const to = Number(was) > (Number(at().min) + Number(at().max)) / 2 ? at().min : at().max;
          await slide(ariaLabel!, to);
          must(say() !== before, `${ariaLabel} ขยับแล้วตัวเลขไม่เปลี่ยน`);
          await slide(ariaLabel!, was);
          must(say() === before, `${ariaLabel} คืนค่าแล้วไม่เหมือนเดิม`);
        }
      };
      await move();
      await press("พิมพ์ตามได้จริง");
      await move("มือเบาเข้มแค่ไหน");
      await press("วางอิสระ");
      must(count >= 15, `เจอแถบแค่ ${count}`);
      await press("ปิด", document.querySelector("[aria-label='เปิดปิดเสียง']")!);
      for (const head of all<HTMLButtonElement>("aside section > button[aria-expanded]")) {
        const name = head.innerText.split("\n")[0];
        head.click();
        await wait(40);
        must(
          head.getAttribute("aria-expanded") === "false" && head.nextElementSibling!.hasAttribute("hidden"),
          `${name} พับไม่ได้`,
        );
        head.click();
        await wait(40);
        must(
          head.getAttribute("aria-expanded") === "true" && !head.nextElementSibling!.hasAttribute("hidden"),
          `${name} กางไม่ได้`,
        );
      }
    },
  ],
  [
    "ตัวเลือกทุกปุ่มในแผงซ้าย กดแล้วติดปุ่มเดียว",
    async () => {
      await openAll();
      const groups = all("aside [role=group]").filter(
        (g) => shown(g) && g.querySelector("button[aria-pressed]:not(.key)"),
      );
      const labels = groups.map((g) => g.getAttribute("aria-label")!).filter((l) => l !== "ภาษาของหน้าเว็บ");
      must(labels.length >= 8, `เจอกลุ่มแค่ ${labels.join()}`);
      for (const label of labels) {
        const group = () => document.querySelector(`aside [role=group][aria-label="${label}"]`)!;
        const now = () => all<HTMLButtonElement>("button[aria-pressed]:not(.key)", group());
        const first = now().findIndex((b) => b.ariaPressed === "true");
        for (let i = 0; i < now().length; i++) {
          const b = now()[i]!;
          if (b.disabled) continue;
          const name = b.ariaLabel || b.innerText;
          b.click();
          await wait(60);
          const on = now().filter((x) => x.ariaPressed === "true");
          must(on.length === 1 && (on[0]!.ariaLabel || on[0]!.innerText) === name, `${label} กด ${name} แล้วไม่ติดปุ่มเดียว`);
        }
        if (first >= 0) now()[first]!.click();
        await wait(40);
      }
      for (const [set, count] of [
        ["ตัวใหญ่", 26],
        ["ตัวเลข", 10],
        ["เครื่องหมาย", 32],
        ["ตัวหนังสือ", 52],
        ["ทั้งหมด", 94],
      ] as const) {
        const box = document.querySelector("[aria-label='เปิดเป็นชุด']")!;
        if (!button(set, box)) continue;
        await press(set, box);
        const on = all("[aria-label='แป้นตัวอักษร'] button[aria-pressed=true]").length;
        must(on === count, `ชุด ${set} เปิด ${on} ตัว ต้องเป็น ${count}`);
      }
      await slide("สีหมึกอื่น", "#336699");
      must(document.querySelector<HTMLInputElement>("[aria-label='สีหมึกอื่น']")!.value === "#336699", "สีหมึกอื่นไม่เปลี่ยน");
      await press("คืนสีตั้งต้น");
      await slide("เลข seed", "4242");
      must(document.querySelector<HTMLInputElement>("[aria-label='เลข seed']")!.value === "4242", "พิมพ์เลข seed ไม่ได้");
    },
  ],
  [
    "ปุ่มเปลี่ยนรูปเปิดหน้าต่างเลือกไฟล์ ลากหมุนเครื่อง ลากดูภาพ ลากเส้นแบ่ง ล้อเมาส์ขยาย",
    async () => {
      const n = picks.length;
      await press("เปลี่ยนรูป");
      must(picks.length === n + 1 && picks[n] === "image/*", "ปุ่มเปลี่ยนรูปไม่เปิดหน้าต่างเลือกไฟล์");
      await press("เครื่องพิมพ์ดีด");
      const view = document.querySelector<HTMLCanvasElement>("[data-stage] canvas")!;
      const cam = () =>
        JSON.stringify((stage() as unknown as { view: { camera: { matrixWorld: unknown } } }).view.camera.matrixWorld);
      await wait(900);
      const seat = cam();
      drag(view, 160, 30);
      await wait(400);
      must(cam() !== seat, "ลากแล้วกล้องไม่หมุน");
      await press("ทั้งเครื่อง");
      for (const [tab, kind] of [
        ["ภาพที่พิมพ์", "art"],
        ["เทียบคู่กัน", "pair"],
        ["เทียบแบบเลื่อน", "wipe"],
      ] as const) {
        await press(tab);
        await wait(700);
        const c = document.querySelector<HTMLCanvasElement>(`[data-compare=${kind}]`)!;
        const a = look(c);
        drag(c, 150, 0);
        await wait(300);
        must(far(look(c), a) > 1, `${tab} ลากแล้วภาพไม่ขยับ`);
        const b = look(c);
        const r = c.getBoundingClientRect();
        c.dispatchEvent(
          new WheelEvent("wheel", {
            deltaY: -400,
            bubbles: true,
            cancelable: true,
            clientX: r.left + 200,
            clientY: r.top + 200,
          }),
        );
        await wait(300);
        must(far(look(c), b) > 1, `${tab} หมุนล้อแล้วไม่ขยาย`);
        await press("เห็นทั้งแผ่น");
      }
      await press("เครื่องพิมพ์ดีด");
    },
  ],
  [
    "ครอปรูปทุกปุ่ม ลากรูป และเลือกความละเอียดสำเร็จรูป",
    async () => {
      await press("ครอป");
      const d = dialog()!;
      await press("ครอปให้เต็มกรอบ", d);
      await slide("ขยายรูป", 2, d);
      const c = d.querySelector<HTMLElement>("[data-crop]")!;
      const spot = () => c.innerHTML + (c.getAttribute("style") ?? "");
      const pic = () => (c instanceof HTMLCanvasElement ? [...look(c)].join() : spot());
      const a = pic();
      drag(c, 40, 40);
      await wait(200);
      must(pic() !== a, "ลากรูปในหน้าครอปแล้วไม่ขยับ");
      await press("เห็นรูปครบ เว้นขอบขาว", d);
      await slide("ขอบขาวรอบภาพ", 0, d);
      await close();
      await open();
      const e = dialog()!;
      await press("PNG", e);
      for (const m of ["8", "16", "50", "สูงสุด 100"]) {
        await press(m, e);
        must(e.innerText.includes(`${m.replace("สูงสุด ", "")} ล้านพิกเซล`), `กด ${m} แล้วความละเอียดไม่เปลี่ยน`);
      }
      await close();
    },
  ],
  [
    "เฟืองทุกชุดหมุนตามกัน ฟันนับได้ทีละซี่",
    async () => {
      must(stage().pieces > 2500, `เครื่องมี ${stage().pieces} ชิ้น`);
      const { machine } = stage() as unknown as { machine: Machine };
      const turn = (n: string) => {
        const m = machine.at(n);
        must(m, `ไม่มีชิ้นชื่อ ${n}`);
        // เอาเฉพาะการหมุน แคร่เลื่อนพาไปที่อื่นไม่นับ
        return m.elements
          .slice(0, 11)
          .map((v) => v.toFixed(4))
          .join();
      };
      const gears = [
        "spool_l",
        "spool_r",
        "drive_v_l",
        "drive_v_r",
        "drive_a_l",
        "drive_a_r",
        "drive_c",
        "feed_0",
        "feed_1",
      ];
      await press("เริ่มพิมพ์ใหม่ตั้งแต่ต้น");
      const a = gears.map(turn);
      await press("เสร็จเลย");
      await until(() => turn("spool_l") !== a[0], "ผ้าหมึกหมุน", 5000);
      await wait(300);
      const still = gears.filter((g, i) => turn(g) === a[i]);
      must(still.length === 0, `เฟืองที่ไม่หมุน ${still.join()}`);
      must(strikes().order.length > 0, "ไม่มีงาน");
    },
  ],
  [
    "กดรูปในแผงซ้ายแล้วดูเต็มจอ ซูมที่เมาส์ ลาก หมุน แป้นพิมพ์ไม่ไปโดนเครื่องข้างหลัง Esc ปิด",
    async () => {
      const seen = () => document.querySelector<HTMLElement>("[data-viewer]");
      const pic = () => seen()!.querySelector("img")!;
      const box = () => pic().getBoundingClientRect();
      const key = (k: string) =>
        document.body.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
      await fresh(); // ข้อก่อนหน้าอาจทิ้งรูปคนละขนาดไว้
      await press("ดูรูปเต็มจอ", document.querySelector("aside")!);
      await until(() => seen() && pic().complete, "ตัวดูรูป", 4000);
      await wait(700);
      must(getComputedStyle(seen()!).position === "fixed" && seen()!.offsetWidth === innerWidth, "ต้องเต็มจอ");
      const first = box();
      must(first.top >= 0 && first.bottom <= innerHeight, "เปิดมาต้องเห็นทั้งรูป");
      const [clientX, clientY] = [first.left + first.width * 0.3, first.top + first.height * 0.3];
      const wheel = async (times: number) => {
        for (let i = 0; i < times; i++) {
          pic().dispatchEvent(new WheelEvent("wheel", { bubbles: true, deltaY: -100, clientX, clientY }));
          await wait(20);
        }
        await wait(300);
        return box();
      };
      const big = await wheel(24); // ใหญ่กว่าจอแล้วรูปจึงเลื่อนได้
      const near = await wheel(4);
      const spot = (b: DOMRect) => (clientX - b.left) / b.width;
      must(near.width > first.width * 3, "หมุนล้อแล้วต้องขยาย");
      must(big.width > innerWidth && Math.abs(spot(near) - spot(big)) < 0.01, "จุดใต้เมาส์ต้องอยู่ที่เดิม");
      const mouse = (kind: string, x: number) =>
        pic().dispatchEvent(new MouseEvent(kind, { bubbles: true, cancelable: true, button: 0, clientX: x, clientY }));
      mouse("mousedown", clientX);
      await wait(40);
      mouse("mousemove", clientX + 30);
      mouse("mouseup", clientX + 30);
      await wait(300);
      must(Math.abs(box().left - near.left - 30) < 2, `ลากแล้วรูปต้องตามมือ ${box().left - near.left}`);
      key("0");
      await wait(300);
      must(Math.abs(box().width - first.width) < 2, "กด 0 แล้วต้องพอดีจอ");
      await press("หมุนขวา", seen()!);
      await wait(300);
      must(Math.abs(box().width - first.height) < 3, "หมุนแล้วรูปต้องนอน");
      const typing = stage().hands;
      key("h");
      await wait(300);
      must(stage().hands === typing, "กดแป้นตอนดูรูป เครื่องพิมพ์ดีดต้องไม่พิมพ์");
      await press("ข้อมูลรูป", seen()!);
      await wait(400);
      must(seen()!.innerText.includes(document.querySelector<HTMLImageElement>("aside img")!.alt), "แผงข้อมูลต้องมีชื่อไฟล์");
      key("Escape");
      await until(() => !seen(), "ปิดด้วย Esc", 2000);
    },
  ],
  [
    "ตัวอย่างหมึกเลือกดูไทยหรืออังกฤษได้ ตัวไทยเป็นฟอนต์พิมพ์ดีด",
    async () => {
      await openAll();
      const group = await until(() => document.querySelector("[aria-label='ตัวอย่างหมึกเป็นภาษา']"), "ปุ่มภาษา", 4000);
      const looks = () =>
        [...document.querySelectorAll<HTMLCanvasElement>("[aria-label='แบบหมึก'] canvas")].map((c) => c.toDataURL());
      const [th, en] = [button("ไทย", group)!, button("อังกฤษ", group)!];
      en.click();
      await wait(900);
      const english = looks();
      must(english.length === 4 && new Set(english).size === 4, "หมึกสี่แบบต้องไม่เหมือนกัน");
      th.click();
      const other = () => looks().every((v, i) => v !== english[i]) && new Set(looks()).size === 4;
      await until(other, "ตัวอย่างหมึกไทยครบสี่แบบ", 8000);
      must(document.querySelector("aside")!.innerText.includes("ภาพนี้ยังไม่ใช้ตัวไทย"), "ต้องบอกว่าภาพนี้ยังไม่ใช้ตัวไทย");
      en.click();
      await wait(300);
    },
  ],
  [
    "ปุ่มแบบแป้นคีย์บอร์ด มีเงาให้จม ปุ่มที่เลือกอยู่จมค้าง กดไม่ได้ก็แบน กดแล้วเด้งคืน",
    async () => {
      const lift = (e: Element) => getComputedStyle(e).boxShadow;
      const sunk = (e: Element) => getComputedStyle(e).translate !== "none";
      const names = (list: Element[]) => list.map((e) => (e as HTMLElement).innerText || e.ariaLabel).join();
      const on = all(".btn:enabled, .btn-main:enabled");
      must(on.length > 20, `เห็นปุ่มแค่ ${on.length}`);
      const flat = on.filter((e) => lift(e) === "none");
      must(flat.length === 0, `ปุ่มที่ไม่มีเงา ${names(flat)}`);
      const proud = all(".btn:disabled, .btn-main:disabled").filter((e) => lift(e) !== "none");
      must(proud.length === 0, `ปุ่มที่กดไม่ได้แต่ยังมีเงา ${names(proud)}`);
      const wrong = on.filter((e) => sunk(e) !== (e.ariaPressed === "true" || e.ariaSelected === "true"));
      must(wrong.length === 0, `ปุ่มที่จมไม่ตรงกับสถานะ ${names(wrong)}`);
      // กดปุ่มที่ยังไม่ได้เลือก ต้องวิ่งลงไปเลยที่ก่อนแล้วค่อยหยุด
      const up = on.find((e) => e.ariaPressed === "false" && e.closest("aside section"))!; // ปุ่มโหมดมืดเปลี่ยนสีทั้งหน้า จับเฟรมไม่ทัน
      const group = up.parentElement!;
      const was = [...group.children].find((e) => e.ariaPressed === "true") as HTMLElement | undefined;
      const from = up.getBoundingClientRect().left;
      (up as HTMLElement).click();
      let far = 0;
      for (const t = performance.now(); performance.now() - t < 700; await new Promise(requestAnimationFrame))
        far = Math.max(far, up.getBoundingClientRect().left - from);
      const rest = up.getBoundingClientRect().left - from;
      must(far > rest + 0.2 && rest > 1, `ปุ่มไม่เด้ง ไปไกลสุด ${far.toFixed(2)} หยุดที่ ${rest.toFixed(2)}`);
      was?.click();
    },
  ],
  [
    "จอ 1280 ปุ่มแถวบนอยู่แถวเดียว หัวแถบซ้ายไม่ล้น",
    async () => {
      const frame = document.createElement("iframe");
      frame.src = "/?check=view";
      frame.style.cssText = "position:fixed;left:0;top:0;width:1280px;height:720px;opacity:0.01;pointer-events:none";
      document.body.append(frame);
      try {
        const top = await until(() => frame.contentDocument?.querySelector("header"), "หน้าในจอ 1280", 15_000);
        await wait(800);
        const head = frame.contentDocument!.querySelector("aside > div")!;
        must(head.scrollWidth <= head.clientWidth, `หัวแถบซ้ายล้น ${head.scrollWidth - head.clientWidth}`);
        must(top.clientHeight < 70, `ปุ่มแถวบนตกบรรทัด สูง ${top.clientHeight}`);
      } finally {
        frame.remove();
      }
    },
  ],
  [
    "จอ 2K แถบซ้ายกว้างสองเท่า ไม่มีอะไรล้นหรือถูกตัด",
    async () => {
      const frame = document.createElement("iframe");
      frame.src = "/?check=view";
      frame.style.cssText = "position:fixed;left:0;top:0;width:2560px;height:1300px;opacity:0.01;pointer-events:none";
      document.body.append(frame);
      try {
        const page = () => frame.contentDocument!;
        const side = await until(() => page()?.querySelector<HTMLElement>("aside"), "หน้าในจอ 2K", 15_000);
        await until(() => page().querySelectorAll("aside section").length > 5, "แผงซ้าย", 8000);
        await wait(500);
        must(Math.round(side.getBoundingClientRect().width) === 660, `แถบกว้าง ${side.getBoundingClientRect().width}`);
        const wide = all<HTMLElement>("aside *, header *", page()).filter(
          (e) =>
            e.clientWidth > 0 &&
            e.scrollWidth > e.clientWidth + 2 &&
            getComputedStyle(e).overflowX !== "visible" &&
            !e.classList.contains("truncate"),
        );
        must(wide.length === 0, `ล้น ${wide.map((e) => e.innerText.slice(0, 30)).join(" · ")}`);
      } finally {
        frame.remove();
      }
    },
  ],
];
