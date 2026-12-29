// ตรวจโหมดพิมพ์เอง แป้นคอมพิวเตอร์ เมาส์บนเครื่อง และหน้าวิธีใช้
import * as T from "three";
import { Desk } from "../lib/desk";
import { charOf, glyphOf } from "../lib/letters";
import { CELL, sheetOf } from "../lib/paper";
import { START } from "../lib/recipe";
import { KEYS } from "../scene/keys";
import { loadModel } from "../scene/model";
import type { Part } from "../scene/pick";
import { close, made, names, type Test } from "./steps";
import { button, dialog, must, press, stage, strikes, text, until, wait } from "./tools";

const hands = () => stage().hands;
export const desk = () => hands()!.desk;
export const typed = () => Array.from({ length: desk().count }, (_, i) => charOf(desk().raw[i * 4 + 2]!)).join("");
const key = (k: string, type = "keydown", more: KeyboardEventInit = {}) =>
  document.body.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true, ...more }));
export const tap = (k: string) => {
  key(k);
  key(k, "keyup");
};
export const bar = () => document.querySelector<HTMLElement>("[data-freebar]")!;
export async function blankPage() {
  await press("กระดาษแผ่นใหม่", bar());
  if (button("ยืนยันทิ้งแผ่นนี้")) await press("ยืนยันทิ้งแผ่นนี้");
  await until(() => desk().count === 0, "กระดาษเปล่า", 3000);
}

/** ข้างในเวทีที่ตัวตรวจต้องใช้ */
export type Inside = {
  machine: { root: T.Object3D; at: (name: string) => T.Matrix4 | undefined };
  mouse: { at: (e: MouseEvent) => Part | null };
  view: { gl: { domElement: HTMLElement }; camera: T.PerspectiveCamera };
};
export const inside = () => stage() as unknown as Inside;
const canvas = () => inside().view.gl.domElement;

/** จุดบนผิวของชิ้นนี้ในฉาก ชิ้นที่ขยับแยกอยู่ในโมเดล ที่เหลือเป็นก้อนที่ติดแคร่ */
async function skinOf(name: string): Promise<[T.BufferGeometry, T.Matrix4][]> {
  const { machine } = inside();
  machine.root.updateMatrixWorld(true);
  const moving = machine.at(name);
  if (moving) return (await loadModel()).nodes.get(name)!.parts.map((p) => [p.shape, moving]);
  const got: [T.BufferGeometry, T.Matrix4][] = [];
  machine.root.getObjectByName(name)?.traverse((o) => {
    if (o instanceof T.Mesh) got.push([o.geometry as T.BufferGeometry, o.matrixWorld]);
  });
  return got;
}
/** หาจุดบนจอที่ชี้แล้วโดนชิ้นนี้จริง ลองจากผิวของชิ้นทีละจุด */
async function spot(name: string, id: Part["id"]): Promise<[number, number]> {
  const b = canvas().getBoundingClientRect();
  for (const [shape, at] of await skinOf(name)) {
    const pos = shape.attributes.position!;
    for (let i = 0; i < pos.count; i += Math.max(1, Math.floor(pos.count / 60))) {
      const v = new T.Vector3().fromBufferAttribute(pos, i).applyMatrix4(at).project(inside().view.camera);
      // ปัดเป็นพิกเซลเต็ม เหตุการณ์สองชนิดปัดเศษไม่เหมือนกัน จุดริมขอบจะโดนบ้างไม่โดนบ้าง
      const xy = [b.left + ((v.x + 1) / 2) * b.width, b.top + ((1 - v.y) / 2) * b.height].map(Math.round) as [
        number,
        number,
      ];
      if (Math.abs(v.x) > 0.95 || Math.abs(v.y) > 0.95) continue;
      const part = inside().mouse.at(new MouseEvent("pointermove", { clientX: xy[0], clientY: xy[1] }));
      if (part?.id === id && (part.id !== "key" || name === `key_${part.key}`)) return xy;
    }
  }
  throw new Error(`หาชิ้น ${name} บนจอไม่เจอ`);
}
const point = (type: string, [x, y]: [number, number], button = 0) =>
  canvas().dispatchEvent(
    new PointerEvent(type, {
      clientX: x,
      clientY: y,
      button,
      buttons: 1,
      pointerId: 1,
      bubbles: true,
      cancelable: true,
    }),
  );
export async function click(at: [number, number], button = 0) {
  point("pointerdown", at, button);
  point("pointerup", at, button);
  await wait(60);
}

let artAt = 0;
let drawn: unknown;
export const free: Test[] = [
  [
    "กระดาษที่พิมพ์เอง สุดขอบแล้วล็อก กระดิ่งดังก่อนแปดช่อง สระลงบนตัวหน้า",
    async () => {
      const d = new Desk(sheetOf(START.paper), 24);
      const wide = (d.right - d.left) / CELL;
      let rang = -1;
      for (let i = 0; i < wide; i++) if (d.strike(glyphOf("m"), 255).ring) rang = i + 1;
      must(rang === wide - 8, `กระดิ่งดังตอนช่อง ${rang} จาก ${wide}`);
      must(d.strike(glyphOf("m"), 255).jam && d.count === wide, "สุดขอบแล้วต้องกดไม่ลง");
      must(!d.strike(glyphOf("่"), 255).jam, "วรรณยุกต์ของตัวสุดท้ายต้องกดได้");
      must(d.raw[(d.count - 1) * 4] === d.right - CELL, "วรรณยุกต์ต้องอยู่ช่องเดียวกับตัวสุดท้าย");
      d.loose = true;
      must(!d.strike(glyphOf("m"), 255).jam, "ปลดขอบแล้วต้องพิมพ์ต่อได้");
      let lines = 1;
      while (d.enter().more) lines++;
      must(lines > 30 && d.y + 24 <= d.sheet.h && !d.loose, `ได้ ${lines} บรรทัด`);
      const again = Desk.open(JSON.parse(JSON.stringify(d.page)), 24);
      must(again.count === d.count && again.y === d.y, "เปิดแผ่นเดิมกลับมาต้องเหมือนเดิม");
    },
  ],
  [
    "เคาะแป้นคอมพิวเตอร์แล้วเครื่องพิมพ์ตามทันที ไม่ต้องกดปุ่มก่อน",
    async () => {
      await press("เสร็จเลย");
      await until(() => !stage().playing, "หยุดพิมพ์ภาพ", 3000);
      artAt = stage().at;
      drawn = strikes().raw.join();
      tap("H");
      await until(hands, "เริ่มพิมพ์เอง", 8000);
      await until(() => typed().endsWith("H"), "ตัวแรกต้องไม่หาย", 3000);
      await blankPage();
      for (const c of "ello 1") tap(c);
      must(typed() === "ello1", `พิมพ์ได้ ${typed()}`);
      must(desk().x === desk().left + CELL * 6, "เว้นวรรคต้องเลื่อนหนึ่งช่อง");
      for (const c of "น้ำที่") tap(c);
      must(typed().endsWith("น้ํา" + "ที่"), `ไทยได้ ${typed()}`);
      must(desk().x === desk().left + CELL * 9, "สระบนกับวรรณยุกต์ต้องไม่เลื่อนแคร่");
    },
  ],
  [
    "กดค้างได้ตัวเดียว แป้นยุบค้างจนยกนิ้ว Enter Backspace Tab ลูกศร",
    async () => {
      await blankPage();
      key("a");
      for (let i = 0; i < 4; i++) key("a", "keydown", { repeat: true });
      must(desk().count === 1 && hands()!.held.size === 1, "กดค้างต้องได้ตัวเดียวและแป้นยุบอยู่");
      key("a", "keyup");
      must(hands()!.held.size === 0, "ยกนิ้วแล้วแป้นต้องเด้งกลับ");
      tap("Backspace");
      must(desk().x === desk().left && desk().count === 1, "ถอยแล้วตัวเดิมต้องยังอยู่");
      tap("Tab");
      must(desk().x === desk().left + CELL * 5, "Tab ต้องไปห้าช่อง");
      tap("ArrowLeft");
      must(desk().x === desk().left + CELL * 4.5, "ลูกศรต้องเลื่อนครึ่งช่อง");
      const y = desk().y;
      tap("Enter");
      must(
        desk().x === desk().left && Math.abs(desk().y - y - desk().sheet.lineExact * 1.5) < 0.01,
        "Enter ต้องขึ้นบรรทัดใหม่",
      );
      key("Control", "keydown", { ctrlKey: true });
      key("b", "keydown", { ctrlKey: true });
      must(desk().count === 1, "คีย์ลัดของเบราว์เซอร์ต้องไม่พิมพ์");
      while (!desk().full) tap("m");
      tap("m");
      await until(() => text().includes("สุดขอบขวาแล้ว"), "ข้อความสุดขอบ", 2000);
    },
  ],
  [
    "เมาส์กดแป้น ซ้ายได้ตัวล่าง ขวาได้ตัวบน คานเว้นวรรค คันปัดแคร่ และแป้นข้างเครื่อง",
    async () => {
      await press("ทั้งเครื่อง");
      await blankPage();
      await wait(500);
      await press("ตัวอังกฤษ", bar());
      const g = await spot(`key_${KEYS.findIndex((k) => k.low === "g")}`, "key");
      await click(g);
      await click(g, 2);
      await press("ตัวไทย", bar());
      await click(g);
      await click(g, 2);
      must(typed() === "gG" + KEYS.find((k) => k.low === "g")!.thai.join(""), `ได้ ${typed()}`);
      const x = desk().x;
      await click(await spot("space", "space"));
      must(desk().x === x + CELL, "คานเว้นวรรค");
      await click(await spot("back", "back"));
      must(desk().x === x, `แป้นถอยหลัง ${x} ได้ ${desk().x}`);
      await click(await spot("lock", "lock"));
      must(hands()!.lock, "แป้นล็อกต้องค้างตัวบน");
      await click(await spot("shift_l", "shift"));
      must(!hands()!.lock, "กดอีกครั้งต้องเลิกค้าง");
      const y = desk().y;
      await click(await spot("return", "return"));
      must(desk().y > y && desk().x === desk().left, "คันปัดแคร่ต้องขึ้นบรรทัดใหม่");
    },
  ],
  [
    "เมาส์หมุนลูกบิด กดกระดาษ และลากแคร่ ที่ว่างนอกเครื่องยังหมุนกล้องได้",
    async () => {
      await wait(500);
      const knob = await spot("turn_r", "knob");
      const y = desk().y;
      await click(knob);
      must(Math.abs(desk().y - y - desk().sheet.lineExact) < 0.01, "ลูกบิดต้องเลื่อนหนึ่งบรรทัด");
      await click(knob, 2);
      must(Math.abs(desk().y - y) < 0.01, "คลิกขวาต้องเลื่อนกลับ");
      canvas().dispatchEvent(
        new WheelEvent("wheel", { deltaY: 100, clientX: knob[0], clientY: knob[1], bubbles: true, cancelable: true }),
      );
      must(desk().y > y, "ล้อเมาส์บนลูกบิดต้องเลื่อนกระดาษ");
      // กล้องคำนวณตำแหน่งใหม่ทุกเฟรม ทศนิยมหลักที่สิบสี่ขยับเองได้ ปัดก่อนเทียบ
      const eyeNow = () => JSON.stringify(stage().eye, (_, v) => (typeof v === "number" ? v.toFixed(6) : v));
      const eye = eyeNow();
      const x = desk().x;
      const at = await spot("carriage", "carriage");
      point("pointerdown", at);
      point("pointermove", [at[0] - 90, at[1]]);
      point("pointerup", [at[0] - 90, at[1]]);
      await wait(500);
      must(desk().x > x + CELL, "ลากแคร่ไปซ้าย หัวพิมพ์ต้องไปทางขวาของกระดาษ");
      must(eyeNow() === eye, "ลากแคร่แล้วกล้องต้องอยู่นิ่ง");
      const was = [desk().x, desk().y].join();
      await click(await spot("paper", "paper"));
      must([desk().x, desk().y].join() !== was, `กดกระดาษแล้วหัวพิมพ์ต้องไปที่จุดนั้น ${was}`);
      must(desk().count === 4, "กดกระดาษต้องไม่พิมพ์อะไร");
    },
  ],
  [
    "ป้ายบอกว่าชี้ชิ้นไหน ระยะบรรทัด เสียง และเก็บเป็นรูป",
    async () => {
      const at = await spot("return", "return");
      canvas().dispatchEvent(new PointerEvent("pointermove", { clientX: at[0], clientY: at[1], bubbles: true }));
      await until(
        () => document.querySelector<HTMLElement>("[data-tip]")?.innerText.includes("ขึ้นบรรทัดใหม่"),
        "ป้ายของคันปัดแคร่",
        2000,
      );
      for (const n of ["1", "2", "1.5"]) await press(n, bar());
      must(desk().gap === 1.5, "ระยะบรรทัด");
      await press("เสียงพิมพ์ดีด", bar());
      await press("เสียงพิมพ์ดีด", bar());
      const n = made.length;
      await press("เก็บเป็นรูป", bar());
      await until(() => made.length > n, "ไฟล์รูป", 30_000);
      must(names.at(-1)?.startsWith("typed-") && made.at(-1)!.type === "image/png", `ได้ไฟล์ ${names.at(-1)}`);
    },
  ],
  [
    "หน้าวิธีใช้ และเลิกพิมพ์เองแล้วภาพเดิมกลับมาตรงที่ค้างไว้",
    async () => {
      await press("วิธีใช้");
      must(dialog()?.innerText.includes("คลิกขวา"), "ต้องสอนคลิกขวา");
      const n = desk().count;
      tap("q");
      must(desk().count === n, "เปิดหน้าต่างอยู่ต้องไม่พิมพ์");
      await close();
      await press("เลิกพิมพ์เอง");
      await until(() => !hands() && strikes().raw.join() === drawn, "ภาพเดิม", 8000);
      must(stage().at === artAt && !stage().playing, `กลับมาที่ ${stage().at} จาก ${artAt}`);
      await press("พิมพ์เอง");
      await until(hands, "เปิดอีกครั้ง", 8000);
      must(desk().count === n, "แผ่นที่พิมพ์ค้างต้องยังอยู่");
      key("Escape");
      await until(() => !hands() && strikes().raw.join() === drawn, "Esc ต้องเลิกพิมพ์เอง", 8000);
    },
  ],
];
