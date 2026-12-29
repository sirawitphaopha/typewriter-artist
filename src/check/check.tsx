// ตัวตรวจหน้าเว็บ เปิด ?check=1 แล้วรอผล กดจริงทุกปุ่ม ที่เก็บแยกจากของจริง (lib/keep.tsx)
import { craft } from "./craft";
import { free } from "./free";
import { output } from "./output";
import { paper } from "./paper";
import { fresh, made, names, openAll, picks, type Test } from "./steps";
import { button, dialog, wait } from "./tools";
import { setLang } from "../lib/lang";
import { trust } from "./trust";
import { typing } from "./typing";
import { view } from "./view";
import { counted, untried, watch } from "./cover";
import { care } from "./care";
import { clicks } from "./clicks";
import { colors } from "./colors";
import { faces } from "./faces";
import { NAME } from "../lib/keep";
import { fresh as freshest } from "./fresh";
import { reach } from "./reach";
import { rest } from "./rest";
import { sheets } from "./sheets";
import { solid } from "./solid";
import { safe } from "./safe";
import { tidy } from "./tidy";
import { tone } from "./tone";
import { words } from "./words";

/** ใส่ ?check=1&only=คำ|คำ เลือกเฉพาะข้อที่ชื่อมีคำนั้น */
function picked() {
  const only = new URLSearchParams(location.search).get("only");
  const every = [
    ...typing,
    ...paper,
    ...craft,
    ...free,
    ...view,
    ...safe,
    ...care,
    ...trust,
    ...sheets,
    ...solid,
    ...reach,
    ...tidy,
    ...freshest,
    ...faces,
    ...clicks,
    ...tone,
    ...output,
    ...rest,
    ...colors,
    ...words,
    last,
  ];
  if (!only) return every;
  // ข้ออื่นต้องมีภาพที่วาดแล้วอยู่ก่อน
  const ready: Test = ["เตรียมภาพ", () => fresh()];
  return [every[0]!, ready, ...every.slice(1).filter(([name]) => only.split("|").some((w) => name.includes(w)))];
}

/** ข้อสุดท้ายเสมอ รู้ได้ว่าตัวตรวจครบทุกปุ่มไหมโดยไม่ต้องนับเอง */
const last: Test = [
  "ปุ่ม แถบ และช่องทุกอันที่โผล่บนจอ ถูกลองแล้วอย่างน้อยหนึ่งครั้ง",
  async () => {
    const left = untried();
    if (left.length) throw new Error(`ยังไม่ได้ลอง ${left.length} จาก ${counted()} อัน ${left.join(" · ")}`);
  },
];

/** ทุกอย่างที่เก็บไว้ ยกเว้นของตัวตรวจเอง */
const real = () =>
  JSON.stringify(
    Object.entries(localStorage)
      .filter(([k]) => !k.startsWith(NAME))
      .sort(),
  );

export async function runChecks() {
  const before = real();
  setLang("th");
  await openAll(); // หัวข้อที่คนใช้พับไว้ ปุ่มข้างในจะไม่ถูกนับว่าลองแล้ว
  if (button("โหมดมืด")?.ariaPressed === "true") button("โหมดมืด")!.click(); // ทุกข้อเริ่มจากโหมดสว่าง
  await wait(100);
  watch();
  const [url, click] = [URL.createObjectURL, HTMLAnchorElement.prototype.click];
  URL.createObjectURL = (b: Blob) => {
    if (!(b instanceof File)) made.push(b);
    return url.call(URL, b);
  };
  const pick = HTMLInputElement.prototype.click;
  HTMLInputElement.prototype.click = function () {
    if (this.type === "file") picks.push(this.accept);
    else pick.call(this);
  };
  HTMLAnchorElement.prototype.click = function () {
    if (this.download) names.push(this.download);
    else click.call(this);
  };
  const out: { name: string; ok: boolean; why?: string; ms: number }[] = [];
  Object.assign(window, { __check: { out, done: false } });
  for (const [name, f] of picked()) {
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
  const kept = real() === before;
  out.push({ name: "ของจริงของคนใช้ในเครื่องไม่ถูกแตะ", ok: kept, why: kept ? undefined : "ที่เก็บจริงเปลี่ยนระหว่างตรวจ", ms: 0 });
  HTMLAnchorElement.prototype.click = click;
  HTMLInputElement.prototype.click = pick;
  URL.createObjectURL = url;
  Object.assign(window, { __check: { out, done: true } });
  document.title = `ผ่าน ${out.filter((o) => o.ok).length} จาก ${out.length}`;
}
