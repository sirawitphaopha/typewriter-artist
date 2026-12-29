// ตรวจฟอนต์ไทยที่เลือกได้ ตัวอย่างครบทุกแบบ ภาพใช้ฟอนต์ที่เลือกจริง และไฟล์ HTML วางตรงกับภาพ
import { CREDITS, FACES } from "../lib/faces";
import { FINE, type Glyphs } from "../lib/ink";
import { charOf, still } from "../lib/letters";
import { CELL } from "../lib/paper";
import { loadGlyphs } from "../ui/glyphs";
import { cast } from "../ui/useMoulds";
import { close, made, open, openAll, type Test } from "./steps";
import { all, button, dialog, drawn, links as walk, must, press, stage, strikes, text, until, wait } from "./tools";

const box = () => document.querySelector<HTMLElement>("[data-pop]");
/** ขอบซ้ายขวาของตัวอย่างต้องไม่มีหมึก */
const inside = (c: HTMLCanvasElement) =>
  [0, c.width - 2].every((x) =>
    c
      .getContext("2d")!
      .getImageData(x, 0, 2, c.height)
      .data.every((v) => v > 250),
  );
const redraw = async () => {
  await press("วาดใหม่ตามค่าที่ปรับ");
  await drawn();
};
const glyphs = () => (stage() as unknown as { glyphs: Glyphs }).glyphs;

export const faces: Test[] = [
  [
    "ฟอนต์ไทยทุกแบบมีตัวอย่าง เลือกแล้วภาพกับหมึกใช้ฟอนต์นั้น ไฟล์ HTML วางตรงช่อง มีเครดิตครบ",
    async () => {
      await openAll();
      const scripts = document.querySelector("[aria-label='ภาษาของตัวอักษร']")!;
      await press("อังกฤษ", scripts);
      must(!button("ฟอนต์ไทย"), "ภาพอังกฤษล้วนต้องไม่มีปุ่มฟอนต์ไทย");
      await press("ไทย", scripts);
      await press("ฟอนต์ไทย");
      const looks = () => all<HTMLCanvasElement>("[role=group] canvas", box()!);
      await until(() => looks().length === FACES.length, "ตัวอย่างครบทุกฟอนต์", 20_000);
      await wait(200);
      // Tlwg Mono หนากับ Typewriter หนาเป็นเส้นเดียวกันเกือบทุกตัว ต่างแค่บางเครื่องหมาย คำตัวอย่างจึงเหมือนกันได้หนึ่งคู่
      const seen = new Set(looks().map((c) => c.toDataURL()));
      must(seen.size >= FACES.length - 1, `ตัวอย่างต่างกัน ${seen.size} จาก ${FACES.length} แบบ`);
      must(looks().every(inside), "คำตัวอย่างโดนตัดขอบ");
      const lines = await Promise.all(FACES.map(async (f) => (await loadGlyphs(f.id)).paths.join()));
      must(new Set(lines).size === FACES.length, "มีฟอนต์ที่เส้นเหมือนกันทุกตัว");
      const r = box()!.getBoundingClientRect();
      must(r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth, "กล่องฟอนต์ล้นจอ");
      const links = all<HTMLAnchorElement>("[data-credits] a", box()!).map((a) => a.getAttribute("href"));
      must(
        CREDITS.every((c) => links.includes(c.url) && links.includes(`licenses/${c.file}`)),
        "เครดิตไม่ครบ",
      );
      walk(document.querySelector("[data-credits]")!);
      const first = await loadGlyphs("typist");
      for (const [name, id] of [
        ["PS Pimpdeed II ใหม่", "pimpdeed-2-new"],
        ["Tlwg Mono", "mono"],
        ["Tlwg Typo", "typo"],
      ] as const) {
        if (!box()) await press("ฟอนต์ไทย");
        await press(name, box()!);
        await press("ปิดหน้าต่างนี้", box()!);
        await redraw();
        must(glyphs() === (await loadGlyphs(id)), `เลือก ${name} แล้วเครื่องยังใช้เส้นของฟอนต์อื่น`);
        must(cast(glyphs(), "typewriter", FINE) !== cast(first, "typewriter", FINE), `${name} ใช้ตราหมึกของฟอนต์เดิม`);
        await open();
        await press("HTML", dialog()!);
        const n = made.length;
        await press("ส่งออก", dialog()!.querySelector("[data-go]")!);
        await until(() => made.length > n, `ไฟล์ HTML ${name}`, 20_000);
        await close();
        await onSpot(await made[n]!.text(), name);
      }
      await press("ฟอนต์ไทย");
      await press("Tlwg Typist", box()!);
      await press("ปิดหน้าต่างนี้", box()!);
      await press("อังกฤษ", scripts);
      await redraw();
      must(!text().includes("เลือกฟอนต์"), "กลับมาอังกฤษแล้วต้องไม่มีปุ่มค้าง");
    },
  ],
];

/** ทุกตัวในไฟล์ต้องอยู่ช่องเดียวกับตอนเคาะ */
async function onSpot(html: string, name: string) {
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;inset:0;width:1400px;height:900px;opacity:0.01;pointer-events:none";
  frame.srcdoc = html;
  document.body.append(frame);
  try {
    await new Promise((ok) => frame.addEventListener("load", ok, { once: true }));
    const page = frame.contentDocument!;
    await page.fonts.ready;
    const zoom = Number(page.body.style.zoom || frame.contentWindow!.getComputedStyle(page.body).zoom) || 1;
    const home = page.querySelector("#p")!.getBoundingClientRect();
    const { raw, order } = strikes();
    const want = new Map<string, number>();
    for (const i of order) {
      const c = charOf(raw[i * 4 + 2]!);
      const key = `${c}${raw[i * 4]}|${raw[i * 4 + 1]}`;
      want.set(key, (want.get(key) ?? 0) + 1);
    }
    const far: string[] = [];
    let count = 0;
    const walk = page.createTreeWalker(page.querySelector("#p")!, 4);
    const range = page.createRange();
    for (let node = walk.nextNode() as Text | null; node; node = walk.nextNode() as Text | null) {
      const line = node.parentElement!.closest("i")!;
      for (let k = 0; k < node.data.length; k++) {
        const c = node.data[k]!;
        if (c === " " || c === "\u200c" || still(c)) continue;
        // เบราว์เซอร์นับตัวหน้ากับ ำ เป็นก้อนเดียว วัดแยกตัวได้เฉพาะ ำ ที่อยู่ในกล่องของตัวเอง
        if (node.data[k + 1] === "ำ" || (c === "ำ" && node.parentElement!.tagName !== "S")) continue;
        range.setStart(node, k);
        range.setEnd(node, k + 1);
        const r = range.getBoundingClientRect();
        // กลางตัวอยู่กลางช่อง ถอยครึ่งช่องคือขอบซ้ายของช่องที่เคาะ
        const x = ((r.left + r.right) / 2 - home.left) / zoom - CELL / 2;
        if (!want.has(`${c}${Math.round(x)}|${Number.parseInt(line.style.top, 10)}`))
          far.push(
            `${c} ที่ ${x.toFixed(2)}, ${line.style.top} ควรอยู่ที่ ${[...want.keys()]
              .filter((q) => q.startsWith(c) && q.endsWith(`|${Number.parseInt(line.style.top, 10)}`))
              .map((q) => q.slice(1).split("|")[0])
              .join(" ")}`,
          );
        count++;
      }
    }
    must(
      count > 200 && far.length === 0,
      `${name} ในไฟล์ HTML อยู่ผิดช่อง ${far.length} จาก ${count} ตัว เช่น ${far.slice(0, 6).join(" · ")}`,
    );
  } finally {
    frame.remove();
  }
}
