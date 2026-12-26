// ตัวตรวจหน้าเว็บ เปิด ?check=1 แล้วรอผล กดจริงทุกปุ่ม เก็บของที่ผู้ใช้จำไว้แล้วคืนให้ตอนจบ
import { output } from "./output";
import { paper } from "./paper";
import { made, names } from "./steps";
import { button, dialog, wait } from "./tools";
import { typing } from "./typing";

export async function runChecks() {
  const kept = { ...localStorage };
  const [url, click] = [URL.createObjectURL, HTMLAnchorElement.prototype.click];
  URL.createObjectURL = (b: Blob) => {
    if (!(b instanceof File)) made.push(b);
    return url.call(URL, b);
  };
  HTMLAnchorElement.prototype.click = function () {
    if (this.download) names.push(this.download);
    else click.call(this);
  };
  const out: { name: string; ok: boolean; why?: string; ms: number }[] = [];
  Object.assign(window, { __check: { out, done: false } });
  for (const [name, f] of [...typing, ...paper, ...output]) {
    const t = performance.now();
    try {
      await f();
      out.push({ name, ok: true, ms: Math.round(performance.now() - t) });
    } catch (e) {
      out.push({
        name,
        ok: false,
        why: e instanceof Error ? e.message : String(e),
        ms: Math.round(performance.now() - t),
      });
      if (dialog()) button("ปิดหน้าต่างนี้")?.click();
      await wait(100);
    }
  }
  localStorage.clear();
  for (const [k, v] of Object.entries(kept)) localStorage.setItem(k, v);
  HTMLAnchorElement.prototype.click = click;
  URL.createObjectURL = url;
  Object.assign(window, { __check: { out, done: true } });
  document.title = `ผ่าน ${out.filter((o) => o.ok).length} จาก ${out.length}`;
}
