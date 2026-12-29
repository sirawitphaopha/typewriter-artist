// ตัวตรวจสไลด์ เปิด slides.html?check=1 ทุกสไลด์ต้องวาดได้ ขยับจริง ไม่ว่าง และข้อความไม่ล้นกรอบ
import { engine } from "../engine/client";
import { draw, tools } from "../slides/kit";
import { GROUPS, SLIDES } from "../slides/list";
import { all, button, links, must, titleOf, until, wait } from "./tools";

const [W, H] = [760, 560];
type Out = { name: string; ok: boolean; why?: string }[];
async function test(out: Out, name: string, f: () => Promise<void>) {
  const why = await f().then(
    () => undefined,
    (e: unknown) => (e instanceof Error ? e.message : String(e)),
  );
  out.push({ name, ok: !why, why });
}
/** ผืนสามมิติที่สไลด์ตั้งไว้นอกจอ */
const hidden = () => all("body > div:not(#root) canvas").length;
const show = async (id: string) => {
  location.hash = id;
  await until(() => document.querySelector(`[data-slide="${id}"] canvas`), `สไลด์ ${id}`, 30_000);
};

/** ของที่พลาดได้ ลองให้พลาดแล้วต้องกลับมาใช้ได้ และของที่ตั้งไว้ต้องเก็บ */
async function mend(out: Out) {
  await test(out, "ตัววาดพลาดครั้งหนึ่ง ครั้งต่อไปวาดได้ ไม่จำว่าพลาด", async () => {
    const was = { glyphs: engine.glyphs, draw: engine.draw };
    const fail = () => Promise.reject(new Error("แกล้งล้ม"));
    const told = (job: Promise<unknown>) =>
      job.then(
        () => "",
        (e: Error) => e.message,
      );
    engine.glyphs = fail;
    must((await told(tools("muekmod"))) === "แกล้งล้ม", "ต้องล้มก่อน");
    engine.glyphs = was.glyphs;
    engine.draw = fail;
    must((await told(draw({ seed: 4321 }))) === "แกล้งล้ม", "ต้องล้มก่อน");
    engine.draw = was.draw;
    must((await draw({ seed: 4321 })).raw.length > 400, "ลองใหม่แล้วต้องวาดได้");
    must(!(await told(tools("muekmod"))), "ชุดตัวอักษรที่เพิ่งพลาดต้องโหลดใหม่ได้");
  });
  await test(out, "สไลด์ที่โหลดพลาดบอกว่าแสดงไม่ได้ กดลองใหม่แล้วขึ้น", async () => {
    const s = SLIDES.at(-1)!;
    const make = s.make;
    s.make = () => Promise.reject(new Error("แกล้งล้ม"));
    location.hash = s.id;
    await until(() => document.querySelector(".deck .bad"), "ข้อความแสดงไม่ได้", 5000);
    s.make = make;
    button("ลองใหม่")!.click();
    await until(() => document.querySelector(`[data-slide="${s.id}"] canvas`), "ภาพหลังกดลองใหม่", 30_000);
  });
  await test(out, "เวทีสามมิติมีทีละชุด ออกจากสไลด์แล้วคืนหมด กลับมาแล้วเล่นต่อได้", async () => {
    for (const id of ["gear", "near", "type", "gear"]) {
      await show(id);
      must(hidden() === 1, `สไลด์ ${id} มีเวที ${hidden()} ชุด`);
    }
    // ออกก่อนเตรียมเสร็จแล้ววกกลับ งานเดิมที่เพิ่งเสร็จต้องไม่ถูกคืนทิ้ง
    const near = SLIDES.find((s) => s.id === "near")!;
    const { make } = near;
    near.make = async () => (await wait(600), make());
    location.hash = "near";
    await wait(150);
    location.hash = "sound";
    await wait(150);
    await show("near");
    near.make = make;
    await wait(300);
    must(hidden() === 1, `วกกลับมามีเวที ${hidden()} ชุด`);
    await show("ink");
    await until(() => hidden() === 0, "เวทีต้องคืน", 5000);
  });
  await test(out, "พิมพ์เอง ช่วงท้ายที่เครื่องนิ่งแล้วยังเห็นเครื่อง แม้เบราว์เซอร์ล้างผืนสามมิติไปแล้ว", async () => {
    const film = await SLIDES.find((s) => s.id === "type")!.make();
    const c = document.createElement("canvas");
    [c.width, c.height] = [W, H];
    const x = c.getContext("2d", { willReadFrequently: true })!;
    const ink = () => {
      const d = x.getImageData(0, 0, W, H - 90).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3]! > 0 && d[i]! < 120) n++;
      return n;
    };
    const card = all<HTMLCanvasElement>("body > div:not(#root) canvas").at(-1)!.getContext("webgl2")!;
    let [mid, least] = [0, Infinity];
    try {
      for (let t = 0; t < film.long; t += 0.05) {
        x.clearRect(0, 0, W, H);
        if (t > 9) card.clearBufferfv(card.COLOR, 0, [1, 1, 1, 1]); // เบราว์เซอร์ล้างให้หลังจบเฟรมได้ทุกเมื่อ
        film.draw(x, W, H, t);
        if (Math.abs(t - 4) < 0.03) mid = ink();
        if (t > 9) least = Math.min(least, ink());
        await new Promise(requestAnimationFrame);
      }
    } finally {
      film.free?.();
    }
    must(mid > 5000 && least > mid * 0.7, `กลางเรื่องเห็น ${mid} จุด ท้ายเรื่องเห็น ${least} จุด`);
  });
  await test(out, "ลิงก์ไปหน้าวาดกับหน้าวิธีทำงานพาไปถูก และหน้าวิธีทำงานพากลับได้", async () => {
    const [home, how] = links(document.querySelector(".deck .ways")!) as [HTMLAnchorElement, HTMLAnchorElement];
    const [main, steps] = [await titleOf(home), await titleOf(how)];
    must(main && steps && main !== steps, `หน้าวาด ${main} หน้าวิธีทำงาน ${steps}`);
    const f = document.createElement("iframe");
    f.style.cssText = "position:fixed;left:-3000px;width:900px;height:700px";
    f.src = how.href;
    document.body.append(f);
    try {
      const back = await until(
        () => {
          const list = all<HTMLAnchorElement>("header a[href]", f.contentDocument ?? document);
          return f.contentDocument?.querySelector("header") && list.length > 1 ? list : null;
        },
        "ลิงก์ในหน้าวิธีทำงาน",
        15_000,
      );
      const names = await Promise.all(back.map(titleOf));
      must(names.includes(main) && names.some((n) => n.includes("ฟังก์ชัน")), `พาไป ${names.join(" กับ ")}`);
    } finally {
      f.remove();
    }
  });
}
export async function runSlides() {
  const out: Out = [];
  Object.assign(window, { __check: { out, done: false } });
  await document.fonts.load("600 16px Sarabun", "ก");
  await mend(out);
  if (location.search.includes("mend=1")) return void Object.assign(window, { __check: { out, done: true } });
  for (const g of GROUPS) {
    const board = document.createElement("canvas");
    [board.width, board.height] = [W * 3, (H + 34) * g.slides.length];
    const page = board.getContext("2d")!;
    page.fillStyle = "#fff";
    page.fillRect(0, 0, board.width, board.height);
    for (const [row, s] of g.slides.entries()) {
      try {
        const first = await s.make();
        const film = (await first.more) ?? first; // บางสไลด์มีฉบับเต็มตามมาทีหลัง ตรวจฉบับเต็ม
        const seen = new Set<string>();
        for (const [k, share] of [0.05, 0.3, 0.45, 0.62, 0.93].entries()) {
          const c = document.createElement("canvas");
          [c.width, c.height] = [W, H];
          const x = c.getContext("2d", { willReadFrequently: true })!;
          // ข้อความที่ยาวเกินกรอบอ่านไม่ครบ
          const write = x.fillText.bind(x);
          let long = "";
          x.fillText = (t: string, px: number, py: number) => {
            const size = x.measureText(t).width;
            const from = x.textAlign === "center" ? px - size / 2 : x.textAlign === "right" ? px - size : px;
            if (t.length > 3 && x.getTransform().a === 1 && (from < -1 || from + size > W + 1)) long = t;
            write(t, px, py);
          };
          film.draw(x, W, H, film.long * share);
          if (long) throw new Error(`ข้อความล้นกรอบ ${long}`);
          const d = x.getImageData(0, 0, W, H).data;
          let [ink, sum] = [0, 0];
          for (let i = 0; i < d.length; i += 4) {
            if (d[i + 3]! > 0 && d[i]! < 200) ink++;
            sum = (Math.imul(sum, 31) + d[i]! + d[i + 1]! + d[i + 3]!) | 0;
          }
          if (ink < 300) throw new Error(`ภาพว่างที่ ${Math.round(share * 100)}%`);
          seen.add(String(sum));
          if (k % 2 === 1 || k === 4) page.drawImage(c, k === 1 ? 0 : k === 3 ? W : W * 2, row * (H + 34) + 30);
        }
        film.free?.();
        if (seen.size < 3) throw new Error(`ภาพขยับแค่ ${seen.size} แบบ`);
        page.fillStyle = "#c3222b";
        page.font = "600 22px Sarabun";
        page.fillText(s.title, 10, row * (H + 34) + 23);
        out.push({ name: s.title, ok: true });
      } catch (e) {
        out.push({ name: s.title, ok: false, why: e instanceof Error ? e.message : String(e) });
      }
    }
    const png = await new Promise<Blob | null>((ok) => board.toBlob(ok));
    await fetch(`/api/devshot?name=slides-${GROUPS.indexOf(g)}.png`, { method: "POST", body: png });
  }
  // เปิดหน้าจริงทีละสไลด์ ภาพต้องขึ้นและขยับเอง ไม่ใช่แค่เรียกฟังก์ชันวาดแล้วได้
  for (const s of SLIDES) {
    location.hash = s.id;
    const look = () => {
      const c = document.querySelector<HTMLCanvasElement>(`[data-slide="${s.id}"] canvas`);
      const d = c?.width ? c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data : [];
      let [ink, sum] = [0, 0];
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3]! > 0 && d[i]! < 200) ink++;
        sum = (Math.imul(sum, 31) + d[i]!) | 0;
      }
      return { ink, sum };
    };
    const seen = new Set<number>();
    const from = performance.now();
    while (seen.size < 2 && performance.now() - from < 6000) {
      await new Promise((r) => setTimeout(r, 120));
      const { ink, sum } = look();
      if (ink > 150) seen.add(sum);
    }
    out.push({ name: `หน้าจริง ${s.title}`, ok: seen.size > 1, why: seen.size > 1 ? undefined : "ภาพไม่ขึ้นหรือไม่ขยับ" });
  }
  // แป้นลัดของหน้าต้องไม่แย่งจากปุ่มที่เลือกอยู่ และไม่แย่งคีย์ลัดของเบราว์เซอร์
  const at = () => document.querySelector<HTMLElement>("[data-slide]")!.dataset.slide;
  const hit = async (from: Element, key: string, more: KeyboardEventInit = {}) => {
    const was = at();
    const e = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...more });
    from.dispatchEvent(e);
    await new Promise((r) => setTimeout(r, 120));
    return { moved: at() !== was, taken: e.defaultPrevented };
  };
  location.hash = SLIDES[2]!.id;
  await new Promise((r) => setTimeout(r, 200));
  const lang = document.querySelector(".langs button")!;
  const own = [await hit(lang, " "), await hit(document.body, "ArrowLeft", { altKey: true })];
  const page = [await hit(document.body, " "), await hit(document.body, "ArrowLeft"), await hit(lang, "ArrowRight")];
  const ok = own.every((x) => !x.moved && !x.taken) && page.every((x) => x.moved && x.taken);
  out.push({
    name: "เว้นวรรคบนปุ่มเป็นของปุ่ม Alt กับลูกศรเป็นของเบราว์เซอร์",
    ok,
    why: ok ? undefined : JSON.stringify([own, page]),
  });
  Object.assign(window, { __check: { out, done: true } });
  document.title = `ผ่าน ${out.filter((o) => o.ok).length} จาก ${out.length}`;
}
