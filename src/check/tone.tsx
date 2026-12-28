// ตรวจเรื่อง ปรับแสงเงาละเอียด ค่าตั้งต้นนุ่ม และแบบคมเดิม
import { FINES, HUES } from "../lib/develop";
import { EN } from "../lib/en";
import { KNOBS } from "../lib/paper";
import { type Tip, TIPS } from "../lib/tips";
import { crop, fresh, type Test } from "./steps";
import { button, dialog, drawn, give, must, press, slide, until, wait } from "./tools";

const canvas = () => document.querySelector<HTMLCanvasElement>("[data-tone]")!;
const settle = () => wait(500);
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
const open = async () => {
  await press("ปรับสีและแสงเงา");
  await until(dialog, "หน้าปรับสี", 4000);
  await settle();
};

/** กล่องคำอธิบายที่เปิดอยู่ */
const tips = () => document.querySelector<HTMLElement>("[data-tip]");
/** เปิดปุ่ม ⓘ ทุกปุ่มที่เห็น กล่องต้องอยู่ในจอและปิดได้ คืนว่ามีกี่ปุ่ม */
const look = async (root: Element) => {
  const shown = [...root.querySelectorAll<HTMLElement>("[data-info]")].filter((e) => e.offsetParent);
  for (const b of shown) {
    b.scrollIntoView({ block: shown.indexOf(b) % 2 ? "start" : "end" });
    await wait(60);
    b.click();
    await wait(40);
    const r = tips()?.getBoundingClientRect();
    must(r && r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && r.left >= 0, `${b.title} กล่องตกขอบจอ`);
    must(r.height > 90, `${b.title} กล่องเตี้ยเกินอ่าน`);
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
      must((await look(document.querySelector("aside")!)) >= 13, "ปุ่ม ⓘ ในแผงซ้ายไม่ครบ");
      await fresh();
    },
  ],
];
