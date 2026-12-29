// ตรวจภาษาอังกฤษ เปิดทุกหน้าทุกหน้าต่างแล้วต้องไม่มีภาษาไทยค้าง และไม่มีข้อความล้นปุ่ม
import { EN } from "../lib/en";
import { NAME } from "../lib/keep";
import { setLang, t } from "../lib/lang";
import { fresh, type Test } from "./steps";
import { all, drawn, button, dialog, must, press, until, wait } from "./tools";

const THAI = /[\u0e00-\u0e7f]/;
/** ข้อความไทยที่ยังเห็นหรืออ่านได้บนหน้านี้ ไม่นับแป้นตัวอักษรไทยกับปุ่มเลือกภาษา */
function left(root: Document = document, part: Element = root.body) {
  const out = new Set<string>();
  const skip = (e: Element | null) =>
    !e || !!e.closest(".key, script, style, [data-keep]") || e.textContent?.trim() === "ไทย";
  const walk = root.createTreeWalker(part, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const s = walk.currentNode.textContent ?? "";
    if (THAI.test(s) && !skip(walk.currentNode.parentElement)) out.add(s.trim());
  }
  for (const e of part.querySelectorAll("[title], [aria-label], [alt], [data-l]"))
    for (const a of ["title", "aria-label", "alt", "data-l"]) {
      const s = e.getAttribute(a) ?? "";
      if (THAI.test(s) && !skip(e)) out.add(`${a}: ${s}`);
    }
  if (THAI.test(root.title)) out.add(`ชื่อแท็บ ${root.title}`);
  return [...out];
}
export const none = (where: string, root?: Document, part?: Element) => {
  const got = left(root, part);
  must(got.length === 0, `${where} ยังมีภาษาไทย ${got.slice(0, 6).join(" · ")}`);
};
/** ปุ่มที่ข้อความยาวเกินตัวปุ่ม */
const spilled = () =>
  all<HTMLElement>("button, h2").filter(
    (b) => b.clientWidth > 0 && b.scrollWidth > b.clientWidth + 2 && !b.closest("li"),
  );

export const words: Test[] = [
  [
    "ภาษาอังกฤษ ทุกหน้าทุกหน้าต่างไม่มีภาษาไทยค้าง ข้อความไม่ล้นปุ่ม สลับกลับได้",
    async () => {
      await fresh(300, 420, "test.png");
      // seed เก่ามีชื่อรูปภาษาไทยที่ตัวตรวจตั้งเอง ลบก่อน
      for (const b of all<HTMLButtonElement>("[aria-label='seed ที่เคยวาด'] li")) {
        if (!THAI.test(b.innerText.replace(/ใช้กับรูป|ยืนยันลบ/g, ""))) continue;
        const del = b.querySelectorAll("button")[1]!;
        del.click();
        await wait(30);
        del.click();
        await wait(30);
      }
      await press("พิมพ์ตามได้จริง");
      await press("วาดใหม่ตามค่าที่ปรับ");
      await drawn();
      await press("English");
      must(document.documentElement.lang === "en", "ภาษาของเอกสารต้องเป็นอังกฤษ");
      for (const f of all<HTMLButtonElement>("aside section > button[aria-expanded=false]")) f.click();
      await wait(200);
      none("หน้าหลัก");
      must(
        spilled().length === 0,
        `ข้อความล้นปุ่ม ${spilled()
          .map((b) => b.innerText)
          .join(" · ")}`,
      );
      for (const [open, inside] of [
        ["Crop", ["Fill the frame", "Whole photo, white margin"]],
        ["Adjust colors and light", ["Lighten", "Brush off"]],
        ["Export", ["JPEG", "SVG", "HTML", "WebP", "PNG"]],
        ["Typing sheet", []],
        ["How to use", []],
      ] as const) {
        await press(open);
        await until(dialog, open, 4000);
        await wait(open === "Typing sheet" ? 900 : 200);
        none(open);
        for (const b of inside) {
          await press(b, dialog()!);
          none(`${open} ${b}`);
        }
        must(
          spilled().length === 0,
          `${open} ข้อความล้นปุ่ม ${spilled()
            .map((b) => b.innerText)
            .join(" · ")}`,
        );
        await press("Close", dialog()!);
      }
      await press("Type it yourself");
      await until(() => button("Stop typing"), "Stop typing", 8000);
      none("Type it yourself");
      must(spilled().length === 0, "แถบพิมพ์เอง ข้อความล้นปุ่ม");
      await press("Stop typing");
      await wait(1500);
      for (const tab of ["Typed picture", "Side by side", "Wipe", "Typewriter"]) {
        await press(tab);
        none(tab);
      }
      await press("ไทย", document.querySelector("[aria-label='Site language']")!);
      must(button("วาดภาพ") || button("ภาพนี้วาดตามค่าปัจจุบันแล้ว"), "สลับกลับเป็นไทยไม่ได้");
      await press("วางอิสระ");
    },
  ],
  [
    "สไลด์กับหน้าอธิบาย ภาษาอังกฤษไม่มีภาษาไทยค้าง และคำแปลมีช่องแทนค่าครบ",
    async () => {
      for (const [th, en] of Object.entries(EN)) {
        const slots = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
        must(slots(th) === slots(en), `ช่องแทนค่าไม่ตรง ${th}`);
        must(!THAI.test(en.replace("◌้", "")), `ฉบับอังกฤษมีภาษาไทยปน ${en}`);
      }
      localStorage.setItem(`${NAME}lang`, '"en"');
      const frame = document.createElement("iframe");
      frame.style.cssText = "position:fixed;inset:0;width:1400px;height:900px;opacity:0.01;pointer-events:none";
      document.body.append(frame);
      try {
        for (const page of ["slides.html", "explain.html"]) {
          frame.src = `/${page}?check=view`;
          await until(
            () => frame.contentDocument?.URL.includes(page) && frame.contentDocument.querySelector("h2"),
            page,
            15_000,
          );
          await wait(800);
          const doc = frame.contentDocument!;
          const turns = page === "slides.html" ? [...doc.querySelectorAll<HTMLButtonElement>("nav ol button")] : [null];
          for (const b of turns) {
            b?.click();
            await wait(b ? 25 : 300);
            none(page, doc);
          }
        }
      } finally {
        frame.remove();
        localStorage.setItem(`${NAME}lang`, '"th"');
      }
    },
  ],
  [
    "ลิงก์ของทุกหน้ามีคำอธิบาย รูปตัวอย่าง และไอคอนแท็บ ไฟล์มีจริง",
    async () => {
      for (const page of ["", "slides.html", "explain.html"]) {
        const d = new DOMParser().parseFromString(await (await fetch(`/${page}`)).text(), "text/html");
        const of = (p: string) =>
          d.querySelector<HTMLMetaElement>(`meta[property="${p}"], meta[name="${p}"]`)?.content ?? "";
        for (const p of ["description", "og:title", "og:description"]) must(of(p).length > 15, `หน้า /${page} ไม่มี ${p}`);
        must(/^https:.*\/share\.jpg$/.test(of("og:image")), `รูปต้องเป็นที่อยู่เต็ม ได้ ${of("og:image")}`);
        for (const l of d.querySelectorAll('link[rel$="icon"]')) {
          const got = await fetch(l.getAttribute("href")!);
          must(got.headers.get("content-type")?.startsWith("image/"), `ไอคอน ${l.getAttribute("href")} ไม่มีจริง`);
        }
      }
      const pic = await createImageBitmap(await (await fetch("/share.jpg")).blob());
      must(pic.width === 1200 && pic.height === 630, `รูปตัวอย่างขนาด ${pic.width} × ${pic.height}`);
    },
  ],
  [
    "ข้อความผิดพลาดทุกแบบจากตัววาด (Rust) มีฉบับอังกฤษ รวมที่มีค่าอยู่ข้างใน",
    async () => {
      const files = import.meta.glob<string>("../../engine/src/*.rs", {
        query: "?raw",
        import: "default",
        eager: true,
      });
      const said = Object.entries(files)
        .filter(([name]) => !name.endsWith("tests.rs"))
        .flatMap(([, code]) => {
          const real = code.split("#[cfg(test)]")[0]!.replace(/^\s*\/\/.*$/gm, "");
          return [...real.matchAll(/"([^"\n]*[ก-๙][^"\n]*)"/g)].map((m) => m[1]!);
        });
      must(said.length > 20, `เจอข้อความในโค้ด Rust แค่ ${said.length} แบบ`);
      setLang("en");
      try {
        // ค่าที่แทรกเป็นตัวเลขหรือสี ภาษาอังกฤษต้องไม่มีไทยเหลือ และค่าต้องอยู่ครบ
        const left = said.filter((s) => {
          let n = 0;
          const full = s.replace(/\{[^}]*\}/g, () => String(700 + n++));
          const en = t(full);
          return /[ก-๙]/.test(en) || Array.from({ length: n }, (_, i) => i).some((i) => !en.includes(String(700 + i)));
        });
        must(left.length === 0, `ยังไม่มีคู่อังกฤษ ${left.join(" · ")}`);
      } finally {
        setLang("th");
      }
    },
  ],
];
