// เครื่องมือของตัวตรวจ หาปุ่ม กดปุ่ม รอผล
import type { Stage } from "../scene/stage";

export const stage = () => (window as unknown as { __stage: Stage }).__stage;
export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
export async function until<T>(f: () => T, what: string, ms = 60_000): Promise<NonNullable<T>> {
  const t = performance.now();
  for (;;) {
    const v = f();
    if (v) return v as NonNullable<T>;
    if (performance.now() - t > ms) throw new Error(`รอนานเกินไป ${what}`);
    await wait(30);
  }
}
export const all = <E extends Element>(q: string, root: ParentNode = document) => [...root.querySelectorAll<E>(q)];
/** ชื่อตรงเป๊ะมาก่อน ไม่มีค่อยเอาปุ่มที่ขึ้นต้นด้วยชื่อนั้น */
export const button = (name: string, root: ParentNode = document) => {
  const every = all<HTMLButtonElement>("button", root);
  return (
    every.find((b) => b.innerText.trim() === name || b.getAttribute("aria-label") === name) ??
    every.find((b) => b.innerText.trim().startsWith(name))
  );
};
export async function press(name: string, root: ParentNode = document) {
  const b = await until(() => button(name, root), `ปุ่ม ${name}`, 4000);
  if (b.disabled) throw new Error(`ปุ่ม ${name} กดไม่ได้`);
  b.click();
  await wait(40);
  return b;
}
export async function slide(name: string, v: number | string, root: ParentNode = document) {
  const el = await until(
    () => root.querySelector<HTMLInputElement>(`input[aria-label="${name}"]`),
    `ช่อง ${name}`,
    4000,
  );
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(el, String(v));
  el.dispatchEvent(new Event("input", { bubbles: true }));
  if (el.type === "number") {
    el.focus();
    el.blur();
    el.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
  }
  await wait(40);
  return el;
}
/** รูปทดสอบ ซ้ายมืดขวาสว่าง มีวงกลมตรงกลาง */
export async function photo(w: number, h: number, name = "ทดสอบ.png", light = false) {
  const c = new OffscreenCanvas(w, h);
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, light ? "#fff" : "#000");
  g.addColorStop(1, "#fff");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  if (!light) {
    ctx.fillStyle = "#222";
    ctx.beginPath();
    ctx.arc(w * 0.7, h / 2, Math.min(w, h) / 5, 0, 7);
    ctx.fill();
  }
  return new File([await c.convertToBlob()], name, { type: "image/png" });
}
export function give(f: File) {
  const d = new DataTransfer();
  d.items.add(f);
  const i = document.querySelector<HTMLInputElement>("[data-file]")!;
  i.files = d.files;
  i.dispatchEvent(new Event("change", { bubbles: true }));
}
export const alertText = () => document.querySelector<HTMLElement>("[role=alert]")?.innerText ?? "";
export const dialog = () => document.querySelector("dialog");
export const text = () => document.body.innerText;

export function must(ok: unknown, why: string): asserts ok {
  if (!ok) throw new Error(why);
}
/** วาดเสร็จแล้ว และเวทีได้งานใหม่ วาดล้มต้องฟ้อง ไม่ใช่ตรวจต่อกับภาพเก่า */
export async function drawn() {
  await until(() => !text().includes("กำลังวาด"), "วาดให้เสร็จ");
  await wait(250);
  must(!alertText(), `วาดไม่สำเร็จ ${alertText()}`);
}
/** กดลิงก์ทุกอันใต้ `root` โดยไม่ออกจากหน้า ทุกอันต้องมีที่ไป และที่เปิดแท็บใหม่ต้องไม่ส่งต่อที่อยู่ของหน้านี้ */
export function links(root: ParentNode = document) {
  const list = all<HTMLAnchorElement>("a[href]", root);
  for (const a of list) {
    must(a.getAttribute("href"), `ลิงก์ ${a.innerText} ไม่มีที่ไป`);
    must(a.target !== "_blank" || a.rel.includes("noreferrer"), `ลิงก์ ${a.innerText} ส่งที่อยู่ของหน้านี้ไปด้วย`);
    a.addEventListener("click", (e) => e.preventDefault(), { once: true });
    a.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  }
  return list;
}
/** ชื่อหน้าที่ลิงก์นี้พาไป เซิร์ฟเวอร์พัฒนาส่งหน้าแรกมาแทนหน้าที่ไม่มี จึงต้องดูชื่อ */
export const titleOf = async (a: HTMLAnchorElement) =>
  /<title>([^<]*)/.exec(await (await fetch(a.href)).text())?.[1] ?? "";
export const strikes = () =>
  (stage() as unknown as { work: { raw: Uint16Array; order: Uint32Array; sheet: { w: number; h: number } } }).work;
/** พื้นทึบ มองไม่เห็นของข้างหลัง */
export const solid = (e: Element) =>
  /^rgb\(|^#|^oklab\([^/]*\)$|^color\([^/]*\)$/.test(getComputedStyle(e).backgroundColor);
