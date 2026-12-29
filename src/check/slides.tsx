// ตัวตรวจสไลด์ เปิด slides.html?check=1 ทุกสไลด์ต้องวาดได้ ขยับจริง ไม่ว่าง และข้อความไม่ล้นกรอบ
import { GROUPS, SLIDES } from "../slides/list";

const [W, H] = [760, 560];
export async function runSlides() {
  const out: { name: string; ok: boolean; why?: string }[] = [];
  Object.assign(window, { __check: { out, done: false } });
  await document.fonts.load("600 16px Sarabun", "ก");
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
