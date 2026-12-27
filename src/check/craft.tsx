// ตรวจของที่เพิ่มหลังรุ่นแรก ขาวดำจากสี น้ำหนักมือ ตัวอักษร ระดับความเหมือน หมึก และใบคำสั่งพิมพ์
import { INK_COLORS, INK_KINDS } from "../lib/ink";
import { charOf } from "../lib/letters";
import { LEVELS } from "../lib/level";
import { CELL } from "../lib/paper";
import { printer } from "../ui/GuidePaper";
import { close, crop, fresh, made, names, type Test } from "./steps";
import { all, button, dialog, drawn, give, must, press, slide, stage, strikes, text, until, wait } from "./tools";

const redraw = async () => {
  await press("วาดใหม่ตามค่าที่ปรับ");
  await drawn();
};
const forces = () => strikes().raw.filter((_, i) => i % 4 === 3);
const used = () => {
  const { raw, order } = strikes();
  const n = new Map<string, number>();
  for (const i of order) {
    const c = charOf(raw[i * 4 + 2]!);
    n.set(c, (n.get(c) ?? 0) + 1);
  }
  return n;
};
/** ซ้ายแดง ขวาเขียว ตาเห็นสว่างเท่ากัน */
async function twoColors() {
  const ctx = new OffscreenCanvas(300, 300).getContext("2d")!;
  ctx.fillStyle = "rgb(200 60 60)";
  ctx.fillRect(0, 0, 150, 300);
  ctx.fillStyle = "rgb(40 142 60)";
  ctx.fillRect(150, 0, 150, 300);
  return new File([await ctx.canvas.convertToBlob()], "สองสี.png", { type: "image/png" });
}
const greys = () => {
  const c = document.querySelector<HTMLCanvasElement>("[data-grey]")!;
  const x = c.getContext("2d")!;
  const at = (k: number) => x.getImageData(Math.floor(c.width * k), Math.floor(c.height / 2), 1, 1).data[0]!;
  return Math.abs(at(0.2) - at(0.8));
};

/** จำนวนจุดที่มีหมึกบนปุ่มตัวอย่าง */
function inked(c: HTMLCanvasElement) {
  const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) if (Math.min(d[i]!, d[i + 1]!, d[i + 2]!) < 128) n++;
  return n;
}

export const craft: Test[] = [
  [
    "สีต่างกันแต่สว่างเท่ากัน เห็นเป็นเทาคนละระดับ ปิดได้ และเน้นสีเองได้",
    async () => {
      give(await twoColors());
      await crop();
      await drawn();
      await until(() => greys() > 50, "ขาวดำที่แยกสองสี", 4000);
      await slide("ดูความต่างสี", 0);
      await until(() => greys() < 12, "ปิดแล้วต้องกลืนกันแบบเดิม", 4000);
      await slide("สีแดง", 1);
      await until(() => greys() > 50, "เน้นสีแดงแล้วต้องแยกออก", 4000);
      must(document.body.textContent!.includes("สว่างขึ้น 100%"), "ต้องบอกว่าสว่างขึ้นเท่าไหร่");
      await press("คืนค่าการแปลงสี");
      must(!button("คืนค่าการแปลงสี"), "คืนค่าแล้วปุ่มต้องหาย");
      await fresh();
    },
  ],
  [
    "น้ำหนักมือเข้ากับภาพหลากหลาย ไม่เบากว่าที่ตั้ง แบบสุ่มอยู่ในช่วงเดิม",
    async () => {
      await slide("เบาสุดได้แค่ไหน", 0.5);
      await redraw();
      let f = forces();
      must(Math.min(...f) >= 127 && new Set(f).size > 30, `เบาสุด ${Math.min(...f)} มี ${new Set(f).size} ระดับ`);
      await press("สุ่มแบบคนพิมพ์");
      must(document.querySelector<HTMLInputElement>("[aria-label='เบาสุดได้แค่ไหน']")!.disabled, "แบบสุ่มปรับเบาสุดไม่ได้");
      await redraw();
      f = forces();
      must(Math.min(...f) >= 190, `แบบสุ่มเบาสุด ${Math.min(...f)}`);
      await press("เข้ากับภาพ");
      await slide("เบาสุดได้แค่ไหน", 0.3);
    },
  ],
  [
    "เพดานต่อหนึ่งตัว ปิดบางตัว ใช้ตัวเดียว และปิดตัวสุดท้ายไม่ได้",
    async () => {
      await slide("หนึ่งตัวใช้ได้มากสุด", 4);
      await press("ตัว M");
      await redraw();
      let n = used();
      const total = strikes().order.length;
      must(Math.max(...n.values()) <= Math.ceil(total * 0.04), `มากสุด ${Math.max(...n.values())} จาก ${total}`);
      must(!n.has("M"), "ปิด M แล้วยังมี M");
      await press("ใช้ตัวเดียว");
      await press("ตัว @");
      const note = () => document.querySelector<HTMLElement>("[data-letters-note]")!.innerText;
      must(note().includes("เพดานนี้จึงไม่มีผล"), note());
      await redraw();
      n = used();
      must(n.size === 1 && n.has("@"), `ได้ ${[...n.keys()].join("")}`);
      await press("กดเปิดปิด");
      must(button("ตัว @")!.disabled && button("ตัว @")!.title, "ตัวสุดท้ายต้องปิดไม่ได้และบอกเหตุผล");
      await press("ตัว #");
      must(note().includes("จึงใช้ 50%"), note());
      await press("ทั้งหมด");
      await slide("หนึ่งตัวใช้ได้มากสุด", 10);
      await redraw();
    },
  ],
  [
    "ระดับความเหมือนไล่จากน้อยไปมาก เลื่อนเองแล้วระดับไม่ถูกเลือก",
    async () => {
      let [last, like] = [0, 0];
      for (const l of LEVELS) {
        await press(l.name);
        await until(() => strikes().order.length > last, `${l.name} ต้องพิมพ์มากขึ้นจาก ${last}`, 4000);
        last = strikes().order.length;
        const now = Number(/(\d+)% พิมพ์/.exec(text())?.[1]);
        must(now >= like && now <= 100, `${l.name} เหมือน ${now}% ก่อนหน้า ${like}%`);
        like = now;
      }
      await slide("ความเหมือน", 0.2);
      must(
        LEVELS.every((l) => button(l.name)!.getAttribute("aria-pressed") === "false"),
        "เลื่อนเองแล้วต้องไม่มีระดับไหนถูกเลือก",
      );
      await press("เกือบเหมือน");
    },
  ],
  [
    "หมึกสี่แบบ ปุ่มมีภาพหมึกจริง และไฟล์ที่ส่งออกได้หมึกแบบนั้น",
    async () => {
      const seen = new Set<string>();
      for (const k of INK_KINDS) {
        const b = await press(`หมึก${k.name}`);
        const c = b.querySelector("canvas")!;
        await until(() => inked(c) > 200, `ภาพบนปุ่ม${k.name}`, 60_000);
        await press("ส่งออก");
        const d = dialog()!;
        await press("PNG", d);
        await slide("ความละเอียด", 8, d);
        const n = made.length;
        await press("ส่งออก", d.querySelector(".overflow-y-auto")!);
        await until(() => made.length > n, `ไฟล์หมึก${k.name}`, 90_000);
        const bytes = await crypto.subtle.digest("SHA-1", await made[n]!.arrayBuffer());
        seen.add(new Uint8Array(bytes).join());
        await close();
      }
      must(seen.size === INK_KINDS.length, `ได้ภาพต่างกัน ${seen.size} แบบ`);
      for (const { name } of INK_COLORS) {
        const c = button(`สีหมึก${name}`)!.querySelector("canvas")!;
        await until(() => inked(c) > 60, `หมึกบนปุ่มสี${name}`, 5000);
      }
      await press("สีหมึกน้ำเงิน");
      must(document.querySelector<HTMLInputElement>("[aria-label='หมึก']")!.value === "#1d4fa3", "สีหมึกไม่เปลี่ยน");
      await press("สีหมึกดำ");
      await press("หมึกพิมพ์ดีด");
    },
  ],
  [
    "พิมพ์ตามได้จริง ทุกตัวลงครึ่งช่อง ใบคำสั่งครบทุกครั้ง ติ๊กแล้วจำไว้",
    async () => {
      must(button("ใบคำสั่งพิมพ์")!.disabled && button("ใบคำสั่งพิมพ์")!.title, "วางอิสระต้องเปิดใบคำสั่งไม่ได้และบอกเหตุผล");
      await press("พิมพ์ตามได้จริง");
      await redraw();
      const { raw, order } = strikes();
      for (let i = 0; i < raw.length; i += 4) {
        must((raw[i]! * 2) % CELL === 0, `x ${raw[i]} ไม่ลงครึ่งช่อง`);
        must(raw[i + 3] === 255 || raw[i + 3] === 77, `น้ำหนัก ${raw[i + 3]} ไม่ใช่หนักหรือเบา`);
      }
      await press("ใบคำสั่งพิมพ์");
      const rows = () => all<HTMLElement>("[data-line]");
      await until(() => rows().length > 40, "รายการบรรทัด", 5000);
      const box = dialog()!.getBoundingClientRect();
      must(
        box.width >= Math.min(innerWidth * 0.95, 2590) && box.width > box.height,
        `หน้าต่างต้องเป็นแนวนอนเต็มที่ ได้ ${box.width} × ${box.height}`,
      );
      const n = made.length;
      await press("เก็บเป็นข้อความ");
      const file = await made[n]!.text();
      must(names.at(-1)!.endsWith("ใบคำสั่ง.txt") && file.includes("รอบที่ 4"), "ไฟล์ข้อความต้องมีครบสี่รอบ");
      // นับตัวอักษรในไฟล์ ต้องเท่าจำนวนครั้งที่พิมพ์
      const steps = file.split("\n").filter((l) => l.startsWith("      "));
      let count = 0;
      for (const t of steps.flatMap((l) => l.trim().split("  "))) {
        if (/^‹\d+›$/.test(t)) continue;
        const [, times = "1", body = ""] =
          /^(?:‹เบา›)?(?:(\d+)×)?(.+)$/su.exec(t.replace(/^(‹เบา›)(\d+×)/, "$2")) ?? [];
        count += Number(times) * body.replaceAll("‹เบา›", "").replace(/[␣⌫]/gu, "").length;
      }
      must(count === order.length, `ใบคำสั่งมี ${count} ครั้ง ภาพมี ${order.length} ครั้ง`);
      // ใบ A4 ต้องมีครบทุกบรรทัด มีช่องติ๊กทุกบรรทัด อยู่นอกหน้าต่างซ้อน และเก็บกวาดหลังพิมพ์
      const real = printer.go;
      for (const [b, name] of [
        ["พิมพ์ลงกระดาษ A4", ""],
        ["เก็บเป็น PDF", "ใบคำสั่ง"],
      ] as const) {
        let seen = "";
        printer.go = () => {
          const sheet = document.getElementById("paper")!;
          const n = all("tr[data-line]", sheet).length;
          if (sheet.parentElement !== document.body) seen = "ใบพิมพ์ต้องอยู่นอกหน้าต่างซ้อน";
          else if (n !== rows().length - n) seen = `ใบพิมพ์มี ${n} บรรทัด`;
          else if (all(".box", sheet).length !== n) seen = "ช่องติ๊กไม่ครบ";
          else if (
            all("table .cell", sheet).reduce(
              (sum, c) =>
                sum + all(".full, .soft", c).length * Number(c.querySelector(".times")?.textContent?.slice(1) ?? 1),
              0,
            ) !== order.length
          )
            seen = "ตัวอักษรในใบ A4 ไม่ครบทุกครั้ง";
          // บรรทัดที่ยาวเกินกระดาษต้องขึ้นต้นด้วย ต่อ ทุกแถว ไม่งั้นคนอ่านนึกว่าเป็นบรรทัดใหม่
          else if (all("table .row", sheet).some((r) => !!r.previousElementSibling !== !!r.querySelector(".more")))
            seen = "แถวที่ตัดลงมาต้องมีคำว่า ต่อ";
          else if (
            all("table .row", sheet).some(
              (r) =>
                [...r.querySelectorAll<HTMLElement>(":scope > [style]")].reduce(
                  (s, x) => s + parseFloat(x.style.width) + 1,
                  0,
                ) > 150,
            )
          )
            seen = "แถวในใบ A4 กว้างเกินกระดาษ";
          else if (!sheet.querySelector<HTMLImageElement>("img")?.naturalWidth) seen = "ใบพิมพ์ไม่มีภาพ";
          else if (!document.title.includes(name)) seen = `ชื่อไฟล์ PDF คือ ${document.title}`;
          else seen = "ครบ";
        };
        await press(b);
        await until(() => seen, `ใบ ${b}`, 8000);
        printer.go = real;
        must(seen === "ครบ", seen);
        await until(() => !document.getElementById("paper"), "พิมพ์เสร็จแล้วต้องเก็บใบสำเนา", 2000);
      }
      await press("เสร็จแล้ว บรรทัดถัดไป");
      await press("เสร็จแล้ว บรรทัดถัดไป");
      await press("ย้อนหนึ่งบรรทัด");
      const ticked = () => rows().filter((r) => r.getAttribute("aria-checked") === "true").length;
      must(ticked() === 1, `ติ๊ก ${ticked()} บรรทัด`);
      // กดที่แถวตรง ๆ ติ๊กข้ามบรรทัดได้ กดซ้ำเอาออก
      (rows()[5] as HTMLElement).click();
      await wait(40);
      must(ticked() === 2 && rows()[5]!.getAttribute("aria-checked") === "true", "กดที่แถวแล้วต้องติ๊กแถวนั้น");
      (rows()[5] as HTMLElement).click();
      await wait(40);
      await close();
      await press("ใบคำสั่งพิมพ์");
      await until(() => rows().length > 40, "เปิดใหม่", 5000);
      must(ticked() === 1, "เปิดใหม่แล้วต้องจำที่ติ๊กไว้");
      await press("ย้อนหนึ่งบรรทัด");
      await close();
      await press("วางอิสระ");
      await redraw();
    },
  ],
  [
    "เครื่องจาก Blender ครบชิ้น กดแป้นแล้วคันโยก ลวด และก้านขยับตามกัน",
    async () => {
      must(stage().pieces > 1700, `มี ${stage().pieces} ชิ้น`);
      const s = stage() as unknown as { machine: { pose: (i: number, d: number, w: number) => void; root: object } };
      const rig = () => {
        const out: number[] = [];
        (
          s.machine.root as {
            traverse: (
              f: (o: { isBatchedMesh?: boolean; _matricesTexture?: { image: { data: Float32Array } } }) => void,
            ) => void;
          }
        ).traverse((o) => o.isBatchedMesh && out.push(...o._matricesTexture!.image.data));
        return out;
      };
      const rest = rig();
      s.machine.pose(20, 1, 1);
      const moved = rig().filter((v, i) => Math.abs(v - rest[i]!) > 1e-4).length;
      s.machine.pose(20, 0, 0);
      must(moved > 12, `ขยับแค่ ${moved} ค่า`);
      must(
        rig().every((v, i) => Math.abs(v - rest[i]!) < 1e-5),
        "ปล่อยแป้นแล้วต้องกลับที่เดิม",
      );
    },
  ],
  [
    "เสียงทุกจังหวะดังจริง",
    async () => {
      const { TypewriterAudio } = await import("../vendor/platen/audio.js");
      const a = new TypewriterAudio();
      const events: [string, unknown[]][] = [
        ["key", [{ char: "M", intensity: 1 }]],
        ["space", [{}]],
        ["backspace", [{}]],
        ["shift", [true, {}]],
        ["bell", [{}]],
        ["carriageReturn", [{ cols: 40 }]],
        ["lineFeed", [{}]],
        ["carriageMove", [{ cols: 12 }]],
        ["knob", [{ clicks: 3 }]],
        ["paperIn", [{}]],
        ["paperOut", [{}]],
      ];
      for (const [name, args] of events) {
        const b = await a.renderOffline([{ t: 0, name, args }], 0.8, { ambience: null });
        const loud = b.getChannelData(0).reduce((m, v) => Math.max(m, Math.abs(v)), 0);
        must(loud > 0.01 && loud <= 1, `${name} ดัง ${loud.toFixed(4)}`);
      }
      await a.ctx.close();
      await wait(10);
    },
  ],
];
