// ตรวจของที่ต้องทน ตัววาดล้มแล้วลุกได้ แรมคืนเครื่อง ใช้คีย์บอร์ดล้วนได้ กดข้างเครื่องไม่พิมพ์ และจอแคบ
import * as T from "three";
import { engine, pulse } from "../engine/client";
import { sheetOf } from "../lib/paper";
import { knobsOf, openKeys, START } from "../lib/recipe";
import type { Part } from "../scene/pick";
import { handTo, visit } from "./care";
import { bar, blankPage, click, desk, inside, tap, typed } from "./free";
import { close, fresh, made, open, type Test } from "./steps";
import { all, button, dialog, must, photo, press, slide, stage, until, wait } from "./tools";
import { loadGlyphs } from "../ui/glyphs";
import { cast } from "../ui/useMoulds";
import { NAME } from "../lib/keep";

/** รูปขาวที่มีสี่เหลี่ยมมืดเล็ก ๆ */
function spotted(w: number, h: number) {
  const rgba = new Uint8ClampedArray(w * h * 4).fill(255);
  for (let y = 40; y < 200; y++) for (let x = 40; x < 200; x++) rgba.fill(60, (y * w + x) * 4, (y * w + x) * 4 + 3);
  return {
    rgba,
    sheet: [w, h, 0, 0, w, h],
    knobs: knobsOf(START, sheetOf(START.paper)),
    paint: new Uint8Array(),
    keys: openKeys(START.letters),
    seed: 1,
    thai: null,
  };
}
const paint = (w: number, h: number) => engine.draw(spotted(w, h), () => undefined);
const strike = (from: Element, key: string, more: KeyboardEventInit = {}) => {
  const e = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...more });
  from.dispatchEvent(e);
  from.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true, ...more }));
  return e.defaultPrevented;
};

export const solid: Test[] = [
  [
    "ตัววาดล้มเพราะแรมไม่พอ บอกเป็นภาษาคน งานที่รออยู่ไม่หาย และวาดภาพต่อไปได้เลย",
    async () => {
      const n = pulse.hired;
      const fall = engine.glyphs(60_000, null).then(
        () => "ไม่ล้ม",
        (e: Error) => e.message,
      );
      const next = engine.grey(new Uint8ClampedArray(64).fill(90), 4, [0, 0.5, 0.5, 0.5]);
      const said = await fall;
      must(said.includes("แรมอาจไม่พอ"), `ข้อความต้องอ่านรู้เรื่อง ได้ ${said}`);
      must((await next).length === 64, "งานที่ต่อคิวอยู่ต้องได้คำตอบ");
      must(pulse.hired === n + 1, `ต้องเปลี่ยนเธรดใหม่หนึ่งครั้ง เปลี่ยน ${pulse.hired - n}`);
      must(((await paint(300, 300))?.raw.length ?? 0) > 100, "ล้มแล้วภาพต่อไปต้องวาดได้");
    },
  ],
  [
    "วาดภาพใหญ่เสร็จแล้วแรมคืนเครื่อง ไม่ค้างจนปิดแท็บ",
    async () => {
      const n = pulse.hired;
      must(((await paint(3700, 3100))?.raw.length ?? 0) > 100, "ภาพใหญ่ต้องวาดได้");
      must(pulse.hired === n + 1, "ใช้แรมเกิน 200 MB แล้วต้องเปลี่ยนเธรด");
      await paint(300, 300);
      const mb = Math.round(pulse.heap / 1e6);
      must(mb > 0 && mb < 60, `ภาพเล็กถัดไปต้องใช้แรมน้อย ได้ ${mb} MB`);
    },
  ],
  [
    "พิมพ์เองด้วยคีย์บอร์ดล้วน Shift Tab ไปแถบปุ่ม Enter กับเว้นวรรคเป็นของปุ่ม เคาะตัวอักษรแล้วกลับมาพิมพ์",
    async () => {
      tap("a");
      await until(() => stage().hands && document.querySelector("[data-freebar]"), "พิมพ์เอง", 8000);
      await blankPage();
      (document.activeElement as HTMLElement | null)?.blur();
      tap("a");
      const at = () => [desk().x, desk().y, desk().count].join();
      const was = at();
      must(strike(document.body, "Tab", { shiftKey: true }), "Shift Tab ต้องไปแถบปุ่ม");
      const on = document.activeElement!;
      must(bar().contains(on) && on.matches(":focus-visible"), "ต้องเห็นกรอบบนปุ่มแรกของแถบ");
      for (const k of ["Tab", "Enter", " "]) must(!strike(on, k), `แป้น ${k} ต้องเป็นของปุ่ม`);
      must(at() === was, `อยู่ที่ปุ่มแล้วเครื่องต้องไม่ขยับ ${was} เป็น ${at()}`);
      must(strike(on, "b") && typed() === "ab" && document.activeElement === document.body, "เคาะตัวอักษรต้องกลับมาพิมพ์");
      // ปุ่มที่คลิกด้วยเมาส์ เว้นวรรคครั้งต่อไปต้องเป็นของเครื่อง
      const b = button("กระดาษแผ่นใหม่", bar())!;
      b.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      b.focus();
      const x = desk().x;
      must(strike(b, " ") && desk().x > x, "คลิกปุ่มแล้วเว้นวรรคต้องเลื่อนแคร่");
      must(bar().innerText.includes("Shift Tab"), "ต้องบอกบนแถบว่าออกยังไง");
    },
  ],
  [
    "หันดูข้างเครื่อง กดแผ่นข้างแล้วไม่มีตัวอักษรเกิด ทะลุไปโดนแป้นข้างในไม่ได้",
    async () => {
      await wait(500);
      const { machine, view, mouse } = inside();
      const find = (machine as unknown as { find: (r: T.Raycaster) => Part | null }).find;
      const { camera } = view;
      const home = camera.position.clone();
      const turn = camera.quaternion.clone();
      const box = view.gl.domElement.getBoundingClientRect();
      const body = machine.root.children[0]!;
      let [plate, behind] = [0, 0];
      let dot: [number, number] | null = null;
      try {
        camera.position.set(home.length() * 0.5, 9, 6);
        camera.lookAt(0, 6, 4);
        camera.updateMatrixWorld(true);
        machine.root.updateMatrixWorld(true);
        const ray = new T.Raycaster();
        for (let i = 2; i < 38; i++)
          for (let j = 2; j < 28; j++) {
            ray.setFromCamera(new T.Vector2((i / 40) * 2 - 1, 1 - (j / 30) * 2), camera);
            const hits = ray.intersectObject(machine.root, true);
            const inBody = (o: T.Object3D | null): boolean => !!o && (o === body || inBody(o.parent));
            if (!hits[0] || !inBody(hits[0].object)) continue;
            plate++;
            if (hits.some((h) => !inBody(h.object))) behind++;
            must(find(ray) === null, "ตัวถังบังอยู่ แต่เมาส์ยังโดนชิ้นข้างใน");
            const xy: [number, number] = [box.left + (i / 40) * box.width, box.top + (j / 30) * box.height];
            if (!dot && !mouse.at(new MouseEvent("pointermove", { clientX: xy[0], clientY: xy[1] }))) dot = xy;
          }
        must(plate > 30 && behind > 10 && dot, `มุมนี้ตรวจไม่ได้ เห็นตัวถัง ${plate} จุด มีของข้างหลัง ${behind}`);
        const n = desk().count;
        await click(dot);
        must(desk().count === n, "กดแผ่นข้างแล้วมีตัวอักษรเกิด");
      } finally {
        camera.position.copy(home);
        camera.quaternion.copy(turn);
      }
      await press("ทั้งเครื่อง");
      await press("เลิกพิมพ์เอง");
    },
  ],
  [
    "จอมือถือกว้าง 390 เห็นภาพเต็มกว้าง ไม่มีปุ่มตกขอบ ปุ่มวาดอยู่ในจอ หน้าต่างพอดีจอ จอคอมเหมือนเดิม",
    async () => {
      await press("พิมพ์ตามได้จริง");
      await fresh();
      await wait(600);
      const spill = (page: Document, wide: number, root: ParentNode = page) =>
        all<HTMLElement>("button, a, input, select", root)
          .filter((e) => e.offsetParent && !e.hidden)
          .map((e) => [e, e.getBoundingClientRect()] as const)
          .filter(([, r]) => r.width > 0 && (r.left < -1 || r.right > wide + 1))
          .map(([e, r]) => `${e.innerText || e.ariaLabel} ถึง ${Math.round(r.right)}`)
          .filter(() => page.documentElement.clientWidth === wide);
      await visit(
        async (w) => {
          const page = w.document;
          await until(() => button("ส่งออก", page)?.disabled === false, "เปิดงานเดิม", 20_000);
          await wait(300);
          const app = page.querySelector<HTMLElement>("[data-app]")!;
          must(app.scrollWidth <= 390, `หน้าเลื่อนข้างได้ กว้าง ${app.scrollWidth}`);
          must(!spill(page, 390).length, `ปุ่มตกขอบ ${spill(page, 390).join(" · ")}`);
          const see = page.querySelector("[data-stage]")!.getBoundingClientRect();
          must(
            see.width >= app.clientWidth - 1 && see.height > 240 && see.top < 300,
            `ที่ดูภาพเหลือ ${see.width} × ${see.height}`,
          );
          const draw = page.querySelector("aside > :last-child > button:last-child")!.getBoundingClientRect();
          must(draw.bottom <= 844 && draw.top > 400, `ปุ่มวาดอยู่ที่ ${draw.top}`);
          const small = all<HTMLInputElement>("input:not([type=range],[type=file],[type=checkbox],[type=color])", page);
          must(!small.some((e) => Number.parseFloat(w.getComputedStyle(e).fontSize) < 16), "ช่องกรอกเล็กกว่า 16 จุด");
          for (const name of ["ส่งออก", "ใบคำสั่งพิมพ์", "ครอปรูป", "ปรับสีและแสงเงา"]) {
            await press(name, page);
            const d = await until(() => page.querySelector("dialog"), `หน้าต่าง ${name}`, 5000);
            await wait(700);
            const r = d.getBoundingClientRect();
            must(r.left >= 0 && r.right <= 390 && r.bottom <= 845, `หน้าต่าง ${name} เกินจอ ${r.right} × ${r.bottom}`);
            must(!spill(page, 390, d).length, `หน้าต่าง ${name} ปุ่มตกขอบ ${spill(page, 390, d).join(" · ")}`);
            const main = d.querySelector(".btn-main")!.getBoundingClientRect();
            must(main.bottom <= r.bottom + 1 && main.height > 0, `หน้าต่าง ${name} ปุ่มหลักอยู่ใต้ขอบ ${main.bottom}`);
            const list = d.querySelector("[data-guide]");
            must(!list || list.scrollWidth <= list.clientWidth, `ใบคำสั่งโดนตัดข้าง ${list?.scrollWidth}`);
            await press("ปิดหน้าต่างนี้", d);
          }
        },
        [390, 844],
      );
      await visit(async (w) => {
        await until(() => button("ส่งออก", w.document)?.disabled === false, "เปิดงานเดิม", 20_000);
        const side = w.document.querySelector("aside")!.getBoundingClientRect();
        must(
          side.width === 330 && side.left === 0 && side.height === 900,
          `แผงซ้ายบนคอมเปลี่ยน ${side.width} × ${side.height}`,
        );
      });
      await press("วางอิสระ");
      await fresh();
    },
  ],
  [
    "หยุดส่งออกกลางทาง ไม่มีไฟล์ลงเครื่อง ส่งออกใหม่ได้ทันที และเปลี่ยนชนิดไฟล์ไม่ปั้นหมึกซ้ำ",
    async () => {
      await fresh();
      await open();
      const d = dialog()!;
      await press("PNG", d);
      await slide("ความละเอียด", 50, d);
      const n = made.length;
      const main = () => d.querySelector<HTMLButtonElement>(".btn-main")!;
      main().click();
      await until(() => /[1-9]\d*%/.test(main().innerText), "เริ่มพิมพ์ลงไฟล์", 60_000);
      await press("หยุดส่งออก", d);
      must(!main().disabled && main().innerText.trim() === "ส่งออก", "หยุดแล้วปุ่มต้องกดได้เลย");
      must(!button("หยุดส่งออก", d), "หยุดแล้วปุ่มหยุดต้องหายไป");
      await wait(2500);
      must(made.length === n, "หยุดแล้วยังมีไฟล์ออกมา");
      // ปั้นหมึกนับจากคำสั่งที่ส่งให้เธรดปั้น
      const post = Worker.prototype.postMessage;
      let casts = 0;
      Worker.prototype.postMessage = function (this: Worker, ...a: unknown[]) {
        const ask = a[0] as { glyphs?: { paths?: unknown }; do?: string; job?: { moulds?: unknown } };
        if (ask.glyphs?.paths || (ask.do === "file" && !ask.job?.moulds)) casts++;
        return (post as (...a: unknown[]) => void).apply(this, a);
      };
      try {
        await slide("ความละเอียด", 8, d);
        for (const kind of ["PNG", "WebP", "JPEG"]) {
          const had = made.length;
          await press(kind, d);
          main().click();
          await until(() => made.length > had, `ไฟล์ ${kind}`, 60_000);
          await until(() => !main().disabled, "ปุ่มกลับมา", 5000);
        }
      } finally {
        Worker.prototype.postMessage = post;
      }
      must(casts <= 1, `ส่งออกสามชนิดปั้นหมึก ${casts} ครั้ง`);
      await close();
    },
  ],
  [
    "เธรดคำนวณโหลดไม่ขึ้น บอกทุกครั้งที่กด ไม่ใช่ครั้งเดียว เน็ตกลับมาแล้วใช้ต่อได้เลย",
    async () => {
      await visit(async (w) => {
        const page = w.document;
        await until(() => button("พิมพ์เอง", page)?.disabled === false, "เครื่องพร้อม", 30_000);
        await wait(500);
        const Real = w.Worker;
        const live: Worker[] = [];
        const post = Real.prototype.postMessage;
        Real.prototype.postMessage = function (this: Worker, ...a: unknown[]) {
          live.push(this);
          return (post as (...a: unknown[]) => void).apply(this, a);
        };
        const said = () => page.querySelector<HTMLElement>("[role=alert]")?.innerText ?? "";
        // เน็ตหลุด ไฟล์ของเธรดโหลดไม่ได้
        w.Worker = class extends Real {
          constructor() {
            super(`/ไม่มีไฟล์นี้-${Math.random()}.js`, { type: "module" });
          }
        } as typeof Worker;
        w.document.body.click();
        await press("ภาพที่พิมพ์", page).catch(() => undefined);
        handTo(w, await photo(200, 260, "เน็ตหลุด.png"));
        await press("ใช้การวางแบบนี้", page);
        await until(() => live.length, "ส่งงานให้เธรด", 8000);
        for (const x of new Set(live)) x.dispatchEvent(new w.Event("error"));
        await until(() => said().includes("เธรดคำนวณหยุดทำงาน"), "ข้อความครั้งแรก", 8000);
        await press("ปิดข้อความนี้", page);
        await press("วาด", page);
        await until(() => said().includes("เธรดคำนวณหยุดทำงาน"), "ข้อความครั้งที่สอง", 8000);
        w.Worker = Real;
        await press("วาด", page);
        await until(() => button("ภาพนี้วาดตามค่าปัจจุบันแล้ว", page), "เน็ตกลับมาแล้ววาดได้", 30_000);
      });
    },
  ],
  [
    "เธรดปั้นหมึกล้ม บอกงานที่รออยู่ทันที แล้วขอแบบเดิมใหม่ได้ ไม่ค้างไม่จำที่พลาด",
    async () => {
      const glyphs = { ...(await loadGlyphs(null)) }; // ชุดใหม่ ยังไม่มีหมึกที่ปั้นไว้
      const post = Worker.prototype.postMessage;
      const casters: Worker[] = [];
      Worker.prototype.postMessage = function (this: Worker, ...a: unknown[]) {
        casters.push(this);
        return (post as (...a: unknown[]) => void).apply(this, a);
      };
      const ask = () =>
        Promise.race([
          cast(glyphs, "typewriter", 2).then(
            () => "ได้หมึก",
            () => "บอกว่าพลาด",
          ),
          wait(20_000).then(() => "ค้าง"),
        ]);
      try {
        const first = ask();
        casters[0]!.dispatchEvent(new Event("error"));
        const [a, b] = [await first, await ask()];
        must(a === "บอกว่าพลาด" && b === "ได้หมึก", `ครั้งแรก${a} ครั้งที่สอง${b}`);
      } finally {
        Worker.prototype.postMessage = post;
      }
    },
  ],
  [
    "จอกว้าง 360 ระหว่างส่งออก ปุ่มหยุดอยู่ในกรอบครบทั้งไทยและอังกฤษ",
    async () => {
      const lang = localStorage.getItem(`${NAME}lang`);
      try {
        await visit(
          async (w) => {
            const page = w.document;
            for (const [l, go, halt] of [
              ["ไทย", "ส่งออก", "หยุดส่งออก"],
              ["English", "Export", "Stop export"],
            ] as const) {
              await until(() => button(l, page), "ปุ่มภาษา", 20_000);
              await press(l, page);
              await until(() => button(go, page)?.disabled === false, "เปิดงานเดิม", 20_000);
              await press(go, page);
              const d = page.querySelector<HTMLElement>("dialog[open]")!;
              await slide(l === "ไทย" ? "ความละเอียด" : "Resolution", 100, d);
              d.querySelector<HTMLButtonElement>(".btn-main")!.click();
              const b = await until(() => button(halt, d), "ปุ่มหยุด", 20_000);
              const edge = d.getBoundingClientRect().right;
              for (const e of b.parentElement!.children) {
                const over = Math.round(e.getBoundingClientRect().right - edge);
                must(over <= 0, `${(e as HTMLElement).innerText} ล้นกรอบ ${over} พิกเซล`);
              }
              b.click();
              await wait(200);
              d.querySelector<HTMLButtonElement>("button")!.click();
              await until(() => !page.querySelector("dialog[open]"), "ปิดหน้าส่งออก", 5000);
            }
          },
          [360, 740],
        );
      } finally {
        if (lang === null) localStorage.removeItem(`${NAME}lang`);
        else localStorage.setItem(`${NAME}lang`, lang);
      }
    },
  ],
];
