// ตรวจเรื่อง ปรับแสงเงาละเอียด ค่าตั้งต้นนุ่ม และแบบคมเดิม
import { FINES, HUES } from "../lib/develop";
import { EN } from "../lib/en";
import { KNOBS } from "../lib/paper";
import { type Tip, TIPS } from "../lib/tips";
import { crop, fresh, openAll, type Test } from "./steps";
import { all, button, dialog, drawn, give, must, press, slide, until, wait } from "./tools";

const canvas = () => document.querySelector<HTMLCanvasElement>("[data-tone]")!;
/** รอจนได้ภาพคมของค่าล่าสุด */
const settle = async () => {
  await wait(80);
  await until(() => canvas().ariaBusy === "false", "ภาพตัวอย่าง", 15_000);
  await wait(40);
};
/** ความสว่างของทุกจุดในภาพที่กำลังปรับ */
const seen = () => {
  const c = canvas();
  const { data } = c.getContext("2d")!.getImageData(0, 0, c.width, c.height);
  return Array.from({ length: c.width * c.height }, (_, i) => data[i * 4]!);
};
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const apart = (a: number[], b: number[]) => mean(a.map((v, i) => Math.abs(v - b[i]!)));

/** ผิวสีเนื้อไล่เงา บนฉากน้ำเงินมีลายผ้า */
async function skin() {
  const c = new OffscreenCanvas(300, 400);
  const x = c.getContext("2d")!;
  for (let y = 0; y < 400; y += 4) {
    x.fillStyle = y % 8 ? "#31507e" : "#3f6296";
    x.fillRect(0, y, 300, 4);
  }
  const g = x.createLinearGradient(80, 0, 220, 0);
  g.addColorStop(0, "#f3cdb4");
  g.addColorStop(1, "#a9745a");
  x.fillStyle = g;
  x.fillRect(80, 100, 140, 200);
  return new File([await c.convertToBlob()], "ผิว.png", { type: "image/png" });
}
/** สี่มุมสี่สี แดง เขียว เหลือง น้ำเงิน */
async function corners() {
  const c = new OffscreenCanvas(600, 800);
  const x = c.getContext("2d")!;
  ["#f00", "#0f0", "#ff0", "#00f"].forEach((s, i) => {
    x.fillStyle = s;
    x.fillRect((i % 2) * 300, i > 1 ? 400 : 0, 300, 400);
  });
  return new File([await c.convertToBlob()], "สี่มุม.png", { type: "image/png" });
}
const open = async () => {
  await press("ปรับสีและแสงเงา");
  await until(dialog, "หน้าปรับสี", 4000);
  await settle();
};

/** กล่องคำอธิบายที่เปิดอยู่ */
const tips = () => document.querySelector<HTMLElement>("[data-tip]");
/** สีไม่โปร่งเลย */
const solid = (c: string) => {
  const x = new OffscreenCanvas(1, 1).getContext("2d")!;
  x.fillStyle = c;
  x.fillRect(0, 0, 1, 1);
  return x.getImageData(0, 0, 1, 1).data[3] === 255;
};
/** คำอธิบายที่เปิดดูแล้ว ต้องครบทุกอันของเว็บ */
const opened = new Set<string>();
/** เปิดปุ่ม ⓘ ทุกปุ่มที่เห็น กล่องต้องอยู่ในจอและปิดได้ คืนว่ามีกี่ปุ่ม */
const look = async (root: Element) => {
  const shown = [...root.querySelectorAll<HTMLElement>("[data-info]")].filter((e) => e.offsetParent);
  for (const b of shown) {
    b.scrollIntoView({ block: shown.indexOf(b) % 2 ? "start" : "end" });
    await wait(60);
    // เบราว์เซอร์แจ้งการเลื่อนตอนวาดเฟรม เครื่องช้าแล้วมาหลังเปิดกล่อง กล่องจึงปิดตามที่ออกแบบไว้
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
    b.click();
    await wait(40);
    const r = tips()?.getBoundingClientRect();
    must(r, `${b.title} กดแล้วกล่องไม่เปิด`);
    must(r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && r.left >= 0, `${b.title} กล่องตกขอบจอ`);
    must(r.height > 90, `${b.title} กล่องเตี้ยเกินอ่าน`);
    const ground = getComputedStyle(tips()!).backgroundColor;
    must(solid(ground), `${b.title} พื้นกล่องต้องทึบ ได้ ${ground}`);
    const own = b.getBoundingClientRect();
    must(
      own.bottom <= r.top || own.top >= r.bottom || own.right <= r.left || own.left >= r.right,
      `${b.title} กล่องทับปุ่มตัวเอง`,
    );
    for (const x of [0.03, 0.5, 0.97])
      for (const y of [0.05, 0.5, 0.95])
        must(
          tips()!.contains(document.elementFromPoint(r.left + r.width * x, r.top + r.height * y)),
          `${b.title} มีของทับกล่อง`,
        );
    opened.add(b.dataset.info!);
    tips()!.querySelector("button")!.click();
    await wait(20);
    must(!tips(), `${b.title} กดปิดแล้วไม่หาย`);
  }
  return shown.length;
};

export const tone: Test[] = [
  [
    "ภาพใหม่เริ่มแบบนุ่ม เห็นเงาบนผิว แบบคมเดิมยังเลือกได้",
    async () => {
      give(await skin());
      await crop();
      await drawn();
      await open();
      await press("คมแบบลายเส้น", dialog()!);
      await press("คืนค่าตั้งต้นทั้งหมด", dialog()!);
      await settle();
      must(button("นุ่มแบบรูปถ่าย", dialog()!)!.ariaPressed === "true", "ค่าตั้งต้นต้องเป็นแบบนุ่ม");
      const shade = () => {
        const [v, w] = [seen(), canvas().width];
        const row = Math.floor(canvas().height / 2) * w;
        return v[row + Math.floor(w * 0.3)]! - v[row + Math.floor(w * 0.7)]!;
      };
      const soft = [seen(), shade()] as const;
      must(soft[1] > 50, `เงาบนผิวต้องต่างกันให้เห็น ได้ ${soft[1]}`);
      await press("คมแบบลายเส้น", dialog()!);
      await settle();
      must(apart(soft[0], seen()) > 5, "กดแบบคมแล้วภาพต้องเปลี่ยน");
      await press("นุ่มแบบรูปถ่าย", dialog()!);
      await settle();
      must(apart(soft[0], seen()) < 0.5, "กลับมาแบบนุ่มต้องเหมือนเดิม");
    },
  ],
  [
    "แถบละเอียดทุกแถบเปลี่ยนภาพจริง กดสองครั้งแล้วคืนค่า",
    async () => {
      const d = dialog()!;
      const first = seen();
      const [mine, others] = [["สีส้ม", "สีน้ำเงิน"], HUES.map((h) => h.name)];
      const looks = KNOBS.map((k) => k.name).filter((n) => d.querySelector(`input[aria-label="${n}"]`));
      for (const name of [...looks, ...others.filter((n) => !mine.includes(n))]) {
        const bar = d.querySelector<HTMLInputElement>(`input[aria-label="${name}"]`)!;
        const was = bar.value;
        await slide(name, 1, d);
        bar.closest("label")!.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
        await wait(60);
        must(bar.value === was, `${name} กดสองครั้งแล้วไม่คืนค่า`);
      }
      for (const name of [...FINES.map((f) => f.name), ...mine]) {
        await slide(name, 1, d);
        await settle();
        const up = apart(first, seen());
        must(up > 0.3, `${name} เลื่อนขวาแล้วภาพไม่เปลี่ยน ${up}`);
        const bar = d.querySelector<HTMLInputElement>(`input[aria-label="${name}"]`)!;
        bar.closest("label")!.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
        await settle();
        must(Number(bar.value) === 0 && apart(first, seen()) < 0.5, `${name} กดสองครั้งแล้วไม่คืนค่า`);
      }
    },
  ],
  [
    "เส้นโค้งแสง เพิ่มจุด ลาก ลบ และคืนเส้นตรง",
    async () => {
      const d = dialog()!;
      const first = seen();
      const svg = d.querySelector<SVGSVGElement>("[data-curve]")!;
      svg.scrollIntoView({ block: "center" });
      const b = svg.getBoundingClientRect();
      const send = (kind: string, x: number, y: number) =>
        svg.dispatchEvent(
          new PointerEvent(kind, {
            bubbles: true,
            pointerId: 1,
            clientX: b.left + b.width * x,
            clientY: b.top + b.height * (1 - y),
          }),
        );
      const grab = svg.setPointerCapture;
      svg.setPointerCapture = () => undefined; // ตัวชี้จำลองจับไม่ได้
      send("pointerdown", 0.5, 0.5);
      await wait(60);
      send("pointermove", 0.5, 0.8);
      await wait(60);
      send("pointerup", 0.5, 0.8);
      svg.setPointerCapture = grab;
      await settle();
      const dots = () => [...svg.querySelectorAll("ellipse")];
      must(dots().length === 3, `ต้องมีสามจุด ได้ ${dots().length}`);
      must(mean(seen()) > mean(first) + 8, "ลากเส้นขึ้นแล้วภาพต้องสว่างขึ้น");
      dots()[1]!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      await wait(60);
      must(dots()[1]!.getAttribute("aria-valuenow") === "78", "กดลูกศรแล้วจุดต้องขยับ");
      const dot = dots()[1]!.getBoundingClientRect();
      const [clientX, clientY] = [dot.x + dot.width / 2, dot.y + dot.height / 2];
      svg.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, clientX, clientY }));
      await wait(60);
      must(dots().length === 2, "กดจุดสองครั้งแล้วจุดต้องหาย");
      dots()[0]!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
      await wait(60);
      await press("คืนเส้นตรง", d);
      await settle();
      must(dots().length === 2 && apart(first, seen()) < 0.5, "ลบจุดแล้วต้องเป็นเส้นตรงเหมือนเดิม");
    },
  ],
  [
    "ปุ่ม ⓘ ทุกปุ่ม กล่องอยู่ในจอทั้งสองภาษา Esc ปิดแค่กล่อง",
    async () => {
      const d = dialog()!;
      must((await look(d)) >= 17, "ปุ่ม ⓘ ในหน้าปรับสีไม่ครบ");
      d.querySelector<HTMLElement>("[data-info]")!.click();
      await wait(40);
      document.activeElement!.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
      );
      await wait(40);
      must(!tips() && !!dialog(), "Esc ต้องปิดแค่กล่อง");
      const thai = Object.values(TIPS).flatMap((x: Tip) => [x.title, x.w, ...x.o.flat(), x.r ?? ""]);
      const missing = thai.filter((s) => /[ก-๙]/.test(s) && !EN[s]);
      must(!missing.length, `ยังไม่มีคำแปล ${missing.join(" · ")}`);
    },
  ],
  [
    "ครอปแล้วหน้าปรับสีเห็นเฉพาะส่วนที่ครอป รอยแปรงอยู่ที่เดิมของรูป",
    async () => {
      await press("ปิดหน้าต่างนี้", dialog()!);
      give(await corners());
      await until(dialog, "หน้าครอป", 4000);
      const d = () => dialog()!;
      await press("ครอปให้เต็มกรอบ", d());
      const to = async (zoom: number, x: number, y: number) => {
        await slide("ขยายรูป", zoom, d());
        const c = d().querySelector<HTMLElement>("[data-crop]")!;
        const b = c.getBoundingClientRect();
        const grab = c.setPointerCapture;
        c.setPointerCapture = () => undefined; // ตัวชี้จำลองจับไม่ได้
        for (const [kind, k] of [
          ["pointerdown", 0],
          ["pointermove", 1],
          ["pointerup", 1],
        ] as const) {
          const [clientX, clientY] = [b.left + 9 + x * k * 9999, b.top + 9 + y * k * 9999];
          c.dispatchEvent(new PointerEvent(kind, { bubbles: true, pointerId: 1, clientX, clientY }));
          await wait(60);
        }
        c.setPointerCapture = grab;
        await press("ปรับสีก่อนวาด", d());
        await until(() => document.querySelector("[data-tone]"), "หน้าปรับสี", 4000);
        await settle();
      };
      const back = async () => {
        await press("วาดตามที่ปรับ", d());
        await drawn();
        await press("ครอปรูป");
        await until(dialog, "หน้าครอป", 4000);
      };
      /** สีจริงกลางรูปที่เห็น */
      const colour = async () => {
        await press("รูปสี", d());
        await settle();
        const c = canvas();
        return [...c.getContext("2d")!.getImageData(c.width / 2, c.height / 2, 1, 1).data].slice(0, 3).join(" ");
      };
      await to(3, 1, 1);
      must((await colour()) === "255 0 0", "ครอปมุมซ้ายบน ต้องเห็นสีแดงอย่างเดียว");
      const [v, page] = [canvas(), 297 / 210];
      must(Math.abs(v.height / v.width - page) < 0.02, `สัดส่วนต้องเท่ากระดาษ ได้ ${v.height / v.width}`);
      await press("หลังปรับ", d());
      await settle();
      const plain = mean(seen());
      await press("สว่างขึ้น", d());
      await slide("ขนาดแปรง", 120, d());
      await slide("ความแรง", 1, d());
      const b = v.getBoundingClientRect();
      const grab = v.setPointerCapture;
      v.setPointerCapture = () => undefined;
      const [clientX, clientY] = [b.left + b.width / 2, b.top + b.height / 2];
      for (const kind of ["pointerdown", "pointerup"])
        v.dispatchEvent(new PointerEvent(kind, { bubbles: true, pointerId: 1, clientX, clientY }));
      v.setPointerCapture = grab;
      await settle();
      const mine = seen();
      must(mean(mine) > plain + 3, `ระบายแล้วต้องสว่างขึ้น ${plain} ${mean(mine)}`);
      await back();
      await to(3, -1, -1);
      must((await colour()) === "0 0 255", "ครอปมุมขวาล่าง ต้องเห็นสีน้ำเงินอย่างเดียว");
      must(button("ล้างที่ระบาย", d())!.disabled, "รอยแปรงของมุมซ้ายบนต้องไม่ตามมามุมอื่น");
      await back();
      await to(3, 1, 1);
      await press("หลังปรับ", d());
      await settle();
      must(apart(mine, seen()) < 1.5, `กลับมามุมเดิม รอยแปรงต้องอยู่ที่เดิม ต่าง ${apart(mine, seen())}`);
      await press("ปิดหน้าต่างนี้", d());
      give(await skin());
      await crop();
      await drawn();
      await open();
    },
  ],
  [
    "ภาพตัวอย่างคม ซูมที่เมาส์ ลากเลื่อนไม่เลยขอบ ปุ่มก่อนและหลังอยู่เหนือรูป",
    async () => {
      const [d, c] = [dialog()!, canvas()];
      const room = d.querySelector<HTMLElement>("[data-room]")!;
      must(Math.max(c.width, c.height) >= 900, `ภาพตัวอย่างต้องละเอียด ได้ ${c.width} × ${c.height}`);
      const views = ["ก่อนปรับ", "หลังปรับ", "รูปสี"].map((n) => button(n, d)!.getBoundingClientRect());
      const [area, first] = [room.getBoundingClientRect(), c.getBoundingClientRect()];
      must(
        views.every((b) => b.bottom <= area.top && b.left >= area.left && b.right <= area.right),
        "ปุ่มต้องอยู่เหนือรูป",
      );
      must(first.top >= area.top && first.bottom <= area.bottom, "ตอนเปิดต้องเห็นทั้งรูป");
      const [clientX, clientY] = [first.left + first.width * 0.4, first.top + first.height * 0.5];
      const spot = () => {
        const b = c.getBoundingClientRect();
        return [(clientX - b.left) / b.width, (clientY - b.top) / b.height] as const;
      };
      const before = spot();
      const wheel = (deltaY: number) =>
        c.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY, clientX, clientY }));
      for (let i = 0; i < 6; i++) wheel(-200);
      await wait(80);
      const near = c.getBoundingClientRect();
      must(near.width > first.width * 4, "หมุนล้อแล้วต้องขยาย");
      must(
        spot().every((v, i) => Math.abs(v - before[i]!) < 0.01),
        `จุดใต้เมาส์ต้องอยู่ที่เดิม ${before} ${spot()}`,
      );
      const grab = c.setPointerCapture;
      c.setPointerCapture = () => undefined;
      const drag = async (dx: number, dy: number) => {
        const send = (kind: string, x: number, y: number) =>
          c.dispatchEvent(new PointerEvent(kind, { bubbles: true, pointerId: 1, clientX: x, clientY: y }));
        send("pointerdown", clientX, clientY);
        send("pointermove", clientX + dx, clientY + dy);
        send("pointerup", clientX + dx, clientY + dy);
        await wait(80);
      };
      await drag(40, -30);
      const moved = c.getBoundingClientRect();
      must(Math.abs(moved.left - near.left - 40) < 1 && Math.abs(moved.top - near.top + 30) < 1, "ลากแล้วรูปต้องตามมือ");
      await drag(99999, 99999);
      const edge = c.getBoundingClientRect();
      must(Math.abs(edge.left - first.left) < 1 && Math.abs(edge.top - first.top) < 1, "ลากสุดแล้วต้องหยุดที่ขอบรูป");
      c.setPointerCapture = grab;
      await press("ก่อนปรับ", d);
      await settle();
      must(Math.abs(c.getBoundingClientRect().width - near.width) < 1, "สลับก่อนหลังแล้วต้องซูมอยู่ที่เดิม");
      await press("หลังปรับ", d);
      for (let i = 0; i < 30; i++) wheel(400);
      await wait(80);
      must(Math.abs(c.getBoundingClientRect().width - first.width) < 1, "ย่อสุดต้องเห็นทั้งรูป");
      await press("ขยาย", d);
      await press("เห็นทั้งรูป", d);
      must(Math.abs(c.getBoundingClientRect().width - first.width) < 1, "กดเห็นทั้งรูปแล้วต้องกลับ");
      must(all("button", d).filter((b) => b.textContent?.trim() === "ก่อนปรับ").length === 1, "ปุ่มก่อนปรับต้องมีที่เดียว");
      await settle();
    },
  ],
  [
    "ดูก่อนปรับได้ วาดแล้วเปิดใหม่ค่าละเอียดยังอยู่ คืนค่าแล้วหมด",
    async () => {
      const first = seen();
      await slide("สีส้ม", -0.6, dialog()!);
      await slide("Vignette", 0.8, dialog()!);
      await settle();
      const mine = seen();
      await press("ก่อนปรับ", dialog()!);
      await settle();
      must(apart(first, seen()) < 0.5, "ก่อนปรับต้องเป็นภาพตั้งต้น");
      await press("วาดตามที่ปรับ", dialog()!);
      await drawn();
      await open();
      must(apart(mine, seen()) < 0.5, "เปิดใหม่แล้วค่าที่ปรับหาย");
      await press("คืนค่าตั้งต้นทั้งหมด", dialog()!);
      await settle();
      must(apart(first, seen()) < 0.5, "คืนค่าแล้วยังไม่เหมือนตอนแรก");
      await press("วาดตามที่ปรับ", dialog()!);
      await drawn();
      await openAll();
      const side = document.querySelector("aside")!;
      for (const name of ["โหมดมืด", "English", "Dark mode", "ไทย"]) {
        must((await look(side)) >= 13, "ปุ่ม ⓘ ในแผงซ้ายไม่ครบ");
        await press(name);
        await wait(200);
      }
      const unseen = Object.keys(TIPS).filter((id) => !opened.has(id));
      must(!unseen.length, `ยังไม่ได้เปิดดู ${unseen.join()}`);
      await fresh();
    },
  ],
];
