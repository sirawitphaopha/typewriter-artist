// จดว่ามีปุ่มกับแถบอะไรโผล่บนจอบ้าง และตัวตรวจลองครบหรือยัง ของใหม่ที่ไม่มีใครลองจะโผล่ในรายชื่อเอง
const SPOTS = "#root button, #root input, #root a[href], [data-crop], [data-tone], [data-compare], [data-stage]";
const seen = new Map<string, string>();
const tried = new Set<string>();

/** ชื่อของชิ้นนี้ ตัวเลขกับชื่อรูปไม่นับ ปุ่มแบบเดียวกันหลายอันนับเป็นอันเดียว */
function nameOf(e: Element) {
  const box = e.closest("dialog")?.getAttribute("aria-label") ?? "";
  if (e.classList.contains("key")) return "แป้นตัวอักษร";
  if (e.matches("[role=checkbox]")) return `${box}|ติ๊กบรรทัด`;
  if (e.closest("li") && e.matches("button")) return e.getAttribute("aria-label") ? "ลบ seed" : "กลับไป seed";
  const data = ["crop", "tone", "compare", "stage"].find((k) => e.hasAttribute(`data-${k}`));
  const label = data ?? e.getAttribute("aria-label") ?? e.closest("label")?.innerText;
  const own = (e as HTMLElement).innerText ?? "";
  // หัวข้อที่พับได้ต่อท้ายด้วยค่าที่ใช้อยู่ เอาเฉพาะชื่อหัวข้อ
  const text = label ?? (e.hasAttribute("aria-expanded") ? own.split("\n")[0]! : own);
  return `${box}|${(text || e.outerHTML.slice(0, 60)).trim().replace(/[\d,.]+/g, "#")}`;
}
/** กดไม่ได้อยู่ ซ่อนอยู่ หรือเป็นภาษาอังกฤษ (ปุ่มเดียวกันนับไปแล้วตอนเป็นไทย) ยังไม่นับ */
const out = (e: Element) =>
  !!e.closest("[hidden], #paper, [data-file]") ||
  (e as HTMLButtonElement).disabled ||
  document.documentElement.lang === "en";
function look() {
  for (const e of document.querySelectorAll(SPOTS)) if (!out(e)) seen.set(nameOf(e), e.tagName);
}
const touch = (ev: Event) => {
  const e = ev.target instanceof Element && ev.target.closest(SPOTS);
  if (e && !out(e)) tried.add(nameOf(e));
};

export function watch() {
  look();
  const o = new MutationObserver(look);
  o.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["hidden", "disabled"],
  });
  for (const k of ["click", "input", "pointerdown", "wheel"])
    addEventListener(k, touch, { capture: true, passive: true });
}
export const untried = () => [...seen.keys()].filter((k) => !tried.has(k));
export const counted = () => seen.size;
