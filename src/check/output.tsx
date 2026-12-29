// ตรวจเรื่อง ดูภาพ ส่งออก และปุ่ม
import { close, made, names, open, type Test } from "./steps";
import { all, dialog, must, press, slide, strikes, until, wait } from "./tools";

async function save(kind: string, mega?: number, clear = false) {
  const d = dialog()!;
  await press(kind, d);
  if (mega) await slide("ความละเอียด", mega, d);
  const box = d.querySelector<HTMLInputElement>("input[type=checkbox]")!;
  if (!box.disabled && box.checked !== clear) box.click();
  await wait(40);
  const n = made.length;
  await press("ส่งออก", d.querySelector("[data-go]")!);
  await until(() => d.querySelector("[role=status],[role=alert]"), `ไฟล์ ${kind}`);
  must(made.length === n + 1, d.querySelector<HTMLElement>("[role=alert]")?.innerText ?? "ไม่มีไฟล์ออกมา");
  return made[n]!;
}
async function pixels(b: Blob) {
  const i = await createImageBitmap(b);
  const c = new OffscreenCanvas(i.width, i.height).getContext("2d")!;
  c.drawImage(i, 0, 0);
  return { w: i.width, h: i.height, at: (x: number, y: number) => [...c.getImageData(x, y, 1, 1).data] };
}

export const output: Test[] = [
  [
    "ดูภาพทุกแบบ ขยาย ย่อ เห็นทั้งแผ่น",
    async () => {
      for (const [tab, look] of [
        ["ภาพที่พิมพ์", "art"],
        ["เทียบคู่กัน", "pair"],
        ["เทียบแบบเลื่อน", "wipe"],
      ] as const) {
        await press(tab);
        const c = await until(() => document.querySelector<HTMLCanvasElement>(`[data-compare=${look}]`), tab, 2000);
        const small = new OffscreenCanvas(40, 30).getContext("2d", { willReadFrequently: true })!;
        small.imageSmoothingQuality = "high";
        const look2 = () => {
          small.drawImage(c, 0, 0, 40, 30);
          return small.getImageData(0, 0, 40, 30).data;
        };
        const far = (x: Uint8ClampedArray, y: Uint8ClampedArray) =>
          x.reduce((s, v, i) => s + Math.abs(v - y[i]!), 0) / x.length;
        await wait(1300); // จอดับ โครมวาดราววินาทีละครั้ง
        const a = look2();
        await press("ขยาย");
        await wait(1300);
        must(far(look2(), a) > 3, `${tab} ขยายแล้วภาพไม่เปลี่ยน`);
        await press("ย่อ");
        await press("เห็นทั้งแผ่น");
        await wait(1300);
        must(far(look2(), a) < 1, `${tab} กดเห็นทั้งแผ่นแล้วต้องกลับเหมือนเดิม ต่าง ${far(look2(), a)}`);
      }
      await press("เครื่องพิมพ์ดีด");
    },
  ],
  [
    "ส่งออก PNG JPEG WebP ขนาดตรง พื้นโล่งโล่งจริง",
    async () => {
      await open();
      names.length = 0;
      for (const [kind, clear] of [
        ["PNG", false],
        ["PNG", true],
        ["JPEG", false],
        ["WebP", true],
      ] as const) {
        const p = await pixels(await save(kind, 3, clear));
        must(Math.abs(p.w * p.h - 3e6) < 12_000, `${kind} ได้ ${p.w} × ${p.h}`);
        must(
          dialog()!.innerText.includes(`${p.w.toLocaleString()} × ${p.h.toLocaleString()}`),
          `${kind} ขนาดบนจอไม่ตรงไฟล์ ${p.w} × ${p.h}`,
        );
        must(p.at(3, 3)[3] === (clear ? 0 : 255), `${kind} มุมกระดาษ ${p.at(3, 3)}`);
      }
      must(names[3]!.endsWith(".webp") && names[2]!.endsWith(".jpg"), names.join());
      await press("JPEG", dialog()!);
      must(dialog()!.querySelector<HTMLInputElement>("input[type=checkbox]")!.disabled, "JPEG ต้องเลือกพื้นโล่งไม่ได้");
    },
  ],
  [
    "ส่งออก 100 ล้านพิกเซล",
    async () => {
      const b = await save("PNG", 100);
      const head = new DataView(await b.slice(0, 32).arrayBuffer());
      const [w, h] = [head.getUint32(16), head.getUint32(20)];
      must(w * h > 99.8e6 && w * h <= 100.02e6, `ได้ ${w} × ${h}`);
    },
  ],
  [
    "ส่งออก SVG กับ HTML มีตัวอักษรครบทุกครั้ง",
    async () => {
      const n = strikes().order.length;
      const svg = await (await save("SVG", undefined, true)).text();
      must(svg.split("<use ").length - 1 === n && !svg.includes("<rect"), "SVG ไม่ครบ หรือพื้นไม่โล่ง");
      must(!new DOMParser().parseFromString(svg, "image/svg+xml").querySelector("parsererror"), "SVG เสีย");
      const html = new DOMParser().parseFromString(await (await save("HTML")).text(), "text/html");
      const got = html.body.textContent!.replace(/\s/g, "").length;
      must(got === n, `HTML มี ${got} จาก ${n} ตัว`);
      await close();
    },
  ],
  [
    "ปุ่มทุกปุ่มมีสีตอนชี้ และไม่มีอะไรล้นจอด้านข้าง",
    async () => {
      const rules: string[] = [];
      const dig = (list: CSSRuleList) => {
        for (const r of list) {
          if (r instanceof CSSStyleRule && r.selectorText.includes(":hover")) rules.push(r.selectorText);
          if ("cssRules" in r) dig((r as CSSGroupingRule).cssRules);
        }
      };
      for (const s of document.styleSheets) dig(s.cssRules);
      const dead = all("#root button").filter(
        (b) => !rules.some((r) => b.matches(r.replaceAll(":hover", "").replace(/&/g, "*"))),
      );
      must(dead.length === 0, `ปุ่มไม่มีสีตอนชี้ ${dead.map((b) => (b as HTMLElement).innerText).join()}`);
      const wide = all<HTMLElement>("aside *, header *").filter(
        (e) =>
          e.scrollWidth > e.clientWidth + 4 && // ปุ่มที่เลือกอยู่จมเยื้องลงขวา ไม่ใช่ของล้น
          e.clientWidth > 0 &&
          getComputedStyle(e).overflowX === "visible" &&
          e.tagName !== "SPAN",
      );
      must(wide.length === 0, `ล้น ${wide.map((e) => e.className).slice(0, 3)}`);
    },
  ],
];
