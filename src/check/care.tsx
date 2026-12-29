// ตรวจเรื่องที่คนใช้เจอบ่อย เครื่องที่ซ่อนอยู่ต้องพัก ลากแถบกับภาพใหญ่ไม่ค้าง รอยแปรงไม่หาย รูปใหม่ไม่โดนทับ และพิมพ์เร็วตัวไม่หาย
import { stamp, makeStamps } from "../lib/ink";
import { NAME } from "../lib/keep";
import { charOf } from "../lib/letters";
import type { Stage } from "../scene/stage";
import { baseOf } from "../ui/pane";
import { Plate } from "../ui/plate";
import type { Art } from "../ui/useArt";
import { drag, settle } from "./fresh";
import { close, fresh, open, type Test } from "./steps";
import { button, dialog, give, must, photo, press, slide, stage, strikes, text, until, wait } from "./tools";
import { crowd } from "./view";

const frames = () =>
  (stage() as unknown as { view: { gl: { info: { render: { frame: number } } } } }).view.gl.info.render.frame;
/** เครื่องต้องนิ่งสนิท ไม่พิมพ์และไม่วาดจอ */
async function asleep(where: string) {
  await wait(150);
  const [n, at] = [frames(), stage().at];
  await wait(600);
  must(frames() === n && stage().at === at, `${where} เครื่องยังวาด ${frames() - n} เฟรม พิมพ์ ${stage().at - at} ครั้ง`);
}
const awake = async () => {
  const at = stage().at;
  await until(() => stage().at > at, "พิมพ์ต่อ", 3000);
};

export const pixels = (c: HTMLCanvasElement) => c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
/** ต่างกันมากสุดเท่าไหร่ในทุกจุดที่มองเห็น */
export function apart(a: Uint8ClampedArray, b: Uint8ClampedArray) {
  let most = 0;
  for (let i = 0; i < a.length; i += 4) {
    most = Math.max(most, Math.abs(a[i + 3]! - b[i + 3]!));
    if (a[i + 3]! > 100) most = Math.max(most, Math.abs(a[i]! - b[i]!), Math.abs(a[i + 2]! - b[i + 2]!));
  }
  return most;
}

const esc = () => {
  const at = document.activeElement?.closest("dialog") ? document.activeElement : dialog()!;
  at.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  return wait(60);
};
const asks = () => text().includes("รอยแปรงที่เพิ่งระบายจะหายไป");

type Page = Window & typeof globalThis & { __stage?: Stage };
/** เปิดเว็บใหม่อีกหน้าหนึ่ง shown คือชื่อรูปที่เปิดอยู่ ดูทั้งหน้าไม่ได้เพราะรายการ seed ก็มีชื่อรูป · รูปที่ชื่อมีคำว่า ช้า เปิดไม่เสร็จจนกว่าจะเรียก `free` เหมือนรูปใหญ่มาก */
export async function visit(
  f: (w: Page, shown: () => string, free: () => Promise<void>) => Promise<void>,
  size = [1400, 900],
) {
  const frame = document.createElement("iframe");
  frame.src = "/?check=view";
  frame.style.cssText = `position:fixed;left:0;top:0;width:${size[0]}px;height:${size[1]}px;opacity:0.01;pointer-events:none`;
  document.body.append(frame);
  try {
    const w = frame.contentWindow as Page;
    await until(() => w.location.search && w.document.getElementById("root"), "หน้าใหม่", 8000);
    const real = w.createImageBitmap.bind(w);
    let held: (() => void)[] = [];
    w.createImageBitmap = (async (...a: Parameters<typeof real>) => {
      if ("name" in a[0] && String(a[0].name).includes("ช้า")) await new Promise<void>((ok) => held.push(ok));
      return real(...a);
    }) as typeof real;
    await until(() => w.document.querySelector("[data-file]"), "ช่องเลือกรูป", 15_000);
    await f(
      w,
      () => w.document.querySelector<HTMLImageElement>("aside img")?.alt ?? "",
      async () => {
        await until(() => held.length, "รูปช้าที่รออยู่", 20_000);
        for (const ok of held) ok();
        held = [];
        await wait(1000);
      },
    );
  } finally {
    frame.remove();
  }
}
export function handTo(w: Page, f: File) {
  const d = new w.DataTransfer();
  d.items.add(f);
  const i = w.document.querySelector<HTMLInputElement>("[data-file]")!;
  i.files = d.files;
  i.dispatchEvent(new w.Event("change", { bubbles: true }));
}

export const care: Test[] = [
  [
    "อยู่หน้าเทียบหรือเปิดหน้าต่างทับ เครื่องพิมพ์ดีดที่มองไม่เห็นพักสนิท กลับมาแล้วพิมพ์ต่อ",
    async () => {
      await fresh(600, 800, "พัก.png");
      const s = stage();
      s.seek(0);
      [s.speed, s.playing] = [100, true];
      await awake();
      await press("เทียบคู่กัน");
      await asleep("หน้าเทียบ");
      await press("เครื่องพิมพ์ดีด");
      await awake();
      await open();
      await asleep("หน้าส่งออก");
      await close();
      await awake();
      // วาดเสร็จตอนอยู่หน้าอื่น ก็ต้องรอ ไม่พิมพ์ไปเองข้างหลัง
      await press("ภาพที่พิมพ์");
      await fresh(600, 800, "พักสอง.png");
      await asleep("วาดเสร็จตอนอยู่หน้าภาพ");
      must(stage().at === 0, `พิมพ์ไปแล้ว ${stage().at} ครั้งทั้งที่ไม่มีใครเห็น`);
      await press("เครื่องพิมพ์ดีด");
      await awake();
    },
  ],
  [
    "ลากแถบความเหมือนและเปลี่ยนสีหมึกกับภาพ 150,000 ครั้ง หน้าไม่ค้าง ภาพสุดท้ายตรงกับปั๊มตรง ๆ",
    async () => {
      const { raw, count, sheet, glyphs } = await crowd();
      const art = { raw, count, sheet, glyphs } as Art;
      const plate = new Plate(art, null, { count: 100_000, ink: "#17171a" }, () => {});
      const straight = (n: number, ink: string) => {
        const c = document.createElement("canvas");
        const k = baseOf(sheet);
        [c.width, c.height] = [sheet.w * k, sheet.h * k];
        const ctx = c.getContext("2d")!;
        const s = makeStamps(glyphs, k, ink);
        for (let i = 0; i < n; i++) stamp(ctx, s, raw, i);
        return pixels(c);
      };
      const done = (n: number, ink: string) =>
        until(() => plate.shown.count === n && plate.shown.ink === ink, `ภาพ ${n} ครั้ง`, 20_000);
      const next = () => new Promise<number>(requestAnimationFrame);
      let worst = 0;
      const pull = async (to: (i: number) => [number, string]) => {
        let last = await next();
        for (let i = 1; i <= 20; i++) {
          const [n, ink] = to(i);
          plate.set({ count: n, ink });
          const now = await next();
          worst = Math.max(worst, now - last);
          last = now;
        }
      };
      try {
        await wait(1000); // เปิดภาพครั้งแรกปั๊มทั้งแผ่น ไม่ใช่การลาก
        await pull((i) => [100_000 + i * 2500, "#17171a"]);
        await done(150_000, "#17171a");
        await pull((i) => [150_000, `#${(0x1d4fa3 + i).toString(16)}`]);
        await done(150_000, `#${(0x1d4fa3 + 20).toString(16)}`);
        await pull((i) => [150_000 - i * 5000, "#b3261e"]);
        await done(50_000, "#b3261e");
        must(worst < 110, `ระหว่างลาก หน้าค้างนานสุด ${Math.round(worst)} มิลลิวินาที`);
        const off = apart(pixels(plate.mips.full as HTMLCanvasElement), straight(50_000, "#b3261e"));
        must(off <= 6, `ภาพสุดท้ายต่างจากปั๊มตรง ๆ ${off}`);
      } finally {
        plate.free();
      }
      // บนหน้าจริง ปล่อยแถบแล้วเครื่องต้องได้จำนวนใหม่
      await slide("ความเหมือน", 1);
      await wait(600);
      const all = strikes().order.length;
      await slide("ความเหมือน", 0.5);
      await until(() => Math.abs(strikes().order.length - all / 2) < 2, "เครื่องได้จำนวนใหม่", 3000);
      await slide("ความเหมือน", 1);
      await until(() => strikes().order.length === all, "เครื่องได้จำนวนเดิม", 3000);
    },
  ],
  [
    "ระบายแปรงค้างไว้ Esc วางแปรงก่อน ปิดแล้วถาม วางรูปใหม่ไม่ทับ และรอยยังอยู่จนกว่าจะสั่งทิ้ง",
    async () => {
      give(await photo(300, 420, "แปรง.png"));
      await press("ปรับสีก่อนวาด");
      await until(() => dialog()?.getAttribute("aria-label") === "ปรับสีและแสงเงา", "หน้าปรับสี", 4000);
      await settle();
      const d = dialog()!;
      const undo = () => button("ย้อนหนึ่งขั้น", d)!;
      const canvas = () => document.querySelector<HTMLCanvasElement>("[data-tone]")!;
      await press("สว่างขึ้น", d);
      drag(canvas(), [0.1, 0.1], [0.4, 0.1]);
      await settle();
      must(!undo().disabled, "ระบายไม่ติด");
      await esc();
      must(d.isConnected && !asks() && button("ไม่ใช้แปรง", d)!.ariaPressed === "true", "Esc ครั้งแรกต้องแค่วางแปรง");
      await esc();
      must(d.isConnected && asks(), "Esc ครั้งที่สองต้องถามก่อนปิด");
      must(document.activeElement === button("กลับไประบายต่อ"), "กด Enter ต้องได้ปุ่มที่ไม่เสียงาน");
      await esc();
      must(d.isConnected && !asks(), "Esc ตอนถามต้องแปลว่ายังไม่ปิด");
      await press("ปิดหน้าต่างนี้", d);
      must(asks(), "กากบาทต้องถามก่อน");
      await press("กลับไประบายต่อ");
      must(!asks() && !undo().disabled, "กลับมาแล้วรอยต้องยังอยู่");
      d.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      d.click();
      await wait(60);
      must(asks(), "กดข้างนอกต้องถามก่อน");
      await press("กลับไประบายต่อ");
      const board = new DataTransfer();
      board.items.add(await photo(200, 200, "แทรก.png"));
      dispatchEvent(new ClipboardEvent("paste", { clipboardData: board }));
      await wait(300);
      must(d.isConnected && !undo().disabled && !text().includes("แทรก"), "วางรูปใหม่ต้องไม่ทับงานที่ค้าง");
      const say = document.querySelector<HTMLElement>("[data-notice]");
      must(say?.matches(":popover-open") && say.offsetHeight > 20, "ต้องบอกว่าทำไมรูปไม่เข้า");
      await press("ปิดหน้าต่างนี้", d);
      await press("ทิ้งรอยแปรงแล้วปิด");
      must(!dialog(), "สั่งทิ้งแล้วต้องปิด");
      // ไม่ได้ระบายอะไร ปิดได้เลยไม่ต้องถาม
      await press("ปรับสีและแสงเงา");
      await settle();
      must(button("ล้างที่ระบาย", dialog()!)!.disabled, "ทิ้งแล้วรอยต้องไม่กลับมา");
      await esc();
      must(!dialog(), "ไม่มีรอยแปรงต้องปิดได้เลย");
    },
  ],
  [
    "เปิดเว็บแล้วรีบเลือกรูปใหม่ งานเก่าไม่มาทับ และวางสองรูปติดกันได้รูปหลัง",
    async () => {
      await fresh(300, 420, "งานเก่าช้า.png");
      await wait(700);
      await visit(async (w, shown, free) => {
        handTo(w, await photo(260, 300, "รูปใหม่.png"));
        await until(() => w.document.querySelector("dialog"), "หน้าจัดวางรูป", 20_000);
        must(shown().includes("รูปใหม่") && !shown().includes("งานเก่าช้า"), "ต้องได้รูปใหม่ก่อน");
        await free();
        must(shown().includes("รูปใหม่") && !shown().includes("งานเก่าช้า"), "งานเก่ามาทับรูปที่เพิ่งเลือก");
        const two = [await photo(260, 300, "ใบแรกช้า.png"), await photo(200, 300, "ใบหลัง.png")] as const;
        for (const f of two) handTo(w, f);
        await until(() => shown().includes("ใบหลัง"), "รูปหลัง", 8000);
        await free();
        must(shown().includes("ใบหลัง") && !shown().includes("ใบแรกช้า"), "รูปที่วางก่อนมาทับรูปที่วางทีหลัง");
      });
    },
  ],
  [
    "เปิดเว็บแล้วพิมพ์ทันที ได้ครบทุกตัวตามลำดับ งานเก่าที่เปิดเสร็จทีหลังไม่ปิดโหมดพิมพ์เอง",
    async () => {
      await fresh(300, 420, "งานเก่าช้า.png");
      await wait(700);
      localStorage.removeItem(`${NAME}desk`); // หัวพิมพ์ที่ข้ออื่นทิ้งไว้สุดขอบขวา เคาะแล้วไม่ลง
      await visit(async (w, shown, free) => {
        const tap = (k: string) => {
          for (const type of ["keydown", "keyup"])
            w.document.body.dispatchEvent(new w.KeyboardEvent(type, { key: k, bubbles: true, cancelable: true }));
        };
        await until(() => w.document.querySelector("[data-stage]"), "หน้าเครื่อง", 15_000);
        await wait(80); // หน้าขึ้นแล้ว รออีกนิดให้เริ่มฟังแป้น
        const hands = () => w.__stage?.hands;
        must(!hands(), "ต้องพิมพ์ตั้งแต่ยังไม่ได้เปิดโหมดพิมพ์เอง");
        for (const c of "Hello wo") tap(c);
        const { desk } = await until(hands, "เริ่มพิมพ์เอง", 30_000);
        const typed = () => Array.from({ length: desk.count }, (_, i) => charOf(desk.raw[i * 4 + 2]!)).join("");
        await wait(300);
        must(typed().endsWith("Hellowo"), `พิมพ์ได้ ${typed().slice(-12)}`);
        const x = (n: number) => desk.raw[(desk.count - n) * 4]!;
        must(x(2) - x(3) === 2 * (x(1) - x(2)), "เว้นวรรคกลางคำหาย");
        await free();
        await until(() => shown().includes("งานเก่าช้า"), "งานเก่าเปิดเสร็จ", 10_000);
        await wait(300);
        must(hands()?.desk === desk, "งานเก่ามาแล้วปิดโหมดพิมพ์เอง");
        tap("!");
        must(typed().endsWith("Hellowo!"), "ต้องพิมพ์ต่อได้");
      });
    },
  ],
];
