// ตรวจเรื่องที่ทำให้งานของคนใช้หายหรือผิดโดยไม่รู้ตัว กดล้างซ้ำ เปิดสองแท็บ และใบคำสั่งไทย
import { engine } from "../engine/client";
import { BACK, GAP, type Hit, makeGuide, type Marks, spell, stacked } from "../lib/guide";
import { lettersOf, LETTERS, still } from "../lib/letters";
import { CELL, sheetOf } from "../lib/paper";
import { noteDrawing, takeCut } from "../lib/cut";
import { NAME } from "../lib/keep";
import { knobsOf, openKeys, START } from "../lib/recipe";
import { isHuge } from "../lib/room";
import type { Guided } from "../lib/vault";
import { blankPage, desk, tap, typed } from "./free";
import { close, type Test } from "./steps";
import { all, button, must, press, stage, until, wait } from "./tools";

const seeds = () => all("[aria-label='seed ที่เคยวาด'] li").length;
const TASTE = /:(lang|tones|day|night|noise|folds|thai-marks)$/;
/** ทุกงานที่เก็บในเครื่อง ไม่รวมสีกับภาษา ดูจากที่เก็บจริง ไม่ใช่จากจอ */
export async function stored() {
  const small = Object.keys(localStorage)
    .filter((k) => k.startsWith(NAME) && !TASTE.test(k))
    .sort()
    .map((k) => [k, localStorage.getItem(k)]);
  const big = (await works()).map(([k, w]) => [k, typeof w === "string" ? w.length : w.raw.length]);
  return JSON.stringify([small, big]);
}
/** ของทุกชิ้นในที่เก็บงาน */
export function works() {
  return new Promise<[string, string | Guided][]>((ok, fail) => {
    const ask = indexedDB.open("typewriter-art-check");
    ask.onerror = () => fail(new Error("เปิดที่เก็บงานไม่ได้"));
    ask.onsuccess = () => {
      const s = ask.result.transaction("work").objectStore("work");
      const [keys, all] = [s.getAllKeys(), s.getAll()];
      s.transaction.oncomplete = () => {
        ask.result.close();
        ok(keys.result.map((k, i) => [String(k), all.result[i] as string | Guided]));
      };
    };
  });
}

/** อีกแท็บของเว็บเดียวกัน เขียนลงที่เก็บแล้วหน้านี้ได้ยินเหมือนเปิดสองแท็บจริง */
async function otherTab<T>(f: (s: { get: (k: string) => unknown; set: (k: string, v: unknown) => void }) => T) {
  const frame = document.createElement("iframe");
  document.body.append(frame);
  try {
    const box = frame.contentWindow!.localStorage;
    const got = f({
      get: (k) => JSON.parse(box.getItem(NAME + k) ?? "null"),
      set: (k, v) => box.setItem(NAME + k, JSON.stringify(v)),
    });
    await wait(150);
    return got;
  } finally {
    frame.remove();
  }
}
const mine = <T,>(k: string) => JSON.parse(localStorage.getItem(NAME + k) ?? "null") as T;

/** คนพิมพ์ที่ทำตามใบทุกตัวอักษร คืนว่าตัวไหนลงช่องไหน */
function follow(steps: string[], margin: number, machine: Marks) {
  const hits: string[] = [];
  let at = margin;
  for (const c of steps.join("").replaceAll(/[\u25cc\u00a0]/g, "")) {
    if (c === "→" || c === GAP) at++;
    else if (c === BACK) at--;
    else if (still(c)) hits.push(`${machine === "back" ? at - 1 : at} ${c}`);
    else hits.push(`${at++} ${c}`);
  }
  return hits.sort().join("|");
}

export const safe: Test[] = [
  [
    "กดล้างทั้งหมดสองทีติดกันแล้วเอากลับคืน ของในเครื่องกลับมาครบ ไม่ใช่แค่บนจอ",
    async () => {
      const [n, before] = [seeds(), await stored()];
      must(n > 0, "ต้องมี seed ก่อน");
      // ที่เก็บช้าเหมือนดิสก์ไม่ว่าง
      const open = indexedDB.open;
      IDBFactory.prototype.open = function (...a: Parameters<typeof open>) {
        return new Proxy(open.apply(this, a), {
          get: (o, k) => Reflect.get(o, k, o) as unknown,
          set: (o, k, v) => Reflect.set(o, k, k === "onsuccess" ? () => setTimeout(v as () => void, 250) : v, o),
        });
      };
      try {
        const b = button("ล้างทั้งหมด")!;
        b.click();
        await wait(80);
        if (b.isConnected) b.click();
        await until(() => seeds() === 0 && button("เอากลับคืน"), "ล้างแล้ว", 5000);
        await wait(900); // ให้การกดครั้งที่สองทำจนจบก่อน ค่อยเอากลับ
        await press("เอากลับคืน");
        await until(() => seeds() === n, "กลับมาบนจอ", 8000);
        await wait(900);
      } finally {
        IDBFactory.prototype.open = open;
      }
      const after = await stored();
      must(after === before, `ในเครื่องไม่ครบ ${after.length} จาก ${before.length} ตัวอักษร`);
    },
  ],
  [
    "เปิดสองแท็บ seed ที่ติ๊กใบคำสั่ง และแผ่นที่พิมพ์เอง ของอีกแท็บไม่หาย",
    async () => {
      type Row = { id: string; seed: number };
      const n = seeds();
      await otherTab(({ get, set }) => {
        const list = get("seeds") as Row[];
        set("seeds", [{ ...list[0]!, seed: 424_242 }, ...list]);
      });
      await until(() => seeds() === n + 1, `รายการจากอีกแท็บ ได้ ${seeds()} จาก ${n + 1}`, 5000);
      await press("สุ่มใหม่");
      await until(() => seeds() === n + 2, "วาดเพิ่มในแท็บนี้", 20_000);
      must(
        mine<Row[]>("seeds").some((s) => s.seed === 424_242),
        "seed ของอีกแท็บโดนทับ",
      );

      await press("พิมพ์ตามได้จริง");
      await press("วาดใหม่ตามค่าที่ปรับ");
      await until(() => button("ภาพนี้วาดตามค่าปัจจุบันแล้ว"), "ภาพที่พิมพ์ตามได้", 30_000);
      await press("ใบคำสั่งพิมพ์");
      const rows = () => all<HTMLElement>("button[data-line]");
      const on = () => rows().filter((r) => r.ariaChecked === "true").length;
      await until(() => rows().length > 8, "ใบคำสั่ง", 8000);
      const were = on();
      must(were === 0, "ใบใหม่ต้องยังไม่ติ๊ก");
      const old = new Set(Object.keys(localStorage));
      rows()[0]!.click();
      await wait(80);
      const key = Object.keys(localStorage).find((k) => k.startsWith(`${NAME}guide:`) && !old.has(k))!;
      must(key, "ติ๊กแล้วต้องเก็บ");
      await otherTab(({ set }) => set(key.slice(NAME.length), [0, 3, 4]));
      must(on() === 3, `ติ๊กของอีกแท็บต้องขึ้นตาม ได้ ${on()}`);
      rows()[6]!.click();
      await wait(80);
      must(mine<number[]>(key.slice(NAME.length)).sort().join() === "0,3,4,6", `ติ๊กโดนทับ ${localStorage.getItem(key)}`);
      await close();

      tap("a");
      await until(() => stage().hands, "พิมพ์เอง", 8000);
      await blankPage(); // แผ่นของข้อก่อนอาจค้างอยู่สุดขอบ เคาะแล้วไม่ลง
      tap("a");
      must(typed() === "a", `พิมพ์ได้ ${typed()}`);
      await wait(600);
      const from = typed();
      await otherTab(({ get, set }) => {
        const p = get("desk") as { raw: number[]; x: number };
        const [x, y] = p.raw.slice(-4) as [number, number];
        set("desk", { ...p, raw: [...p.raw, x + CELL, y, 57, 255], x: p.x + CELL });
      });
      await until(() => typed() === `${from}Z`, "แผ่นของอีกแท็บ", 3000);
      tap("b");
      await wait(700);
      must(typed() === `${from}Zb`, `แผ่นที่พิมพ์เองโดนทับ ได้ ${typed()}`);
      must(mine<{ raw: number[] }>("desk").raw.length === desk().count * 4, "แผ่นในเครื่องต้องตรงกับบนจอ");
      await press("เลิกพิมพ์เอง");
      await press("วางอิสระ");
      await press("วาดใหม่ตามค่าที่ปรับ");
      await until(() => button("ภาพนี้วาดตามค่าปัจจุบันแล้ว"), "กลับไปภาพแบบเดิม", 30_000);
    },
  ],
  [
    "ทำตามใบคำสั่งไทยทุกตัวอักษรแล้วได้ภาพเดิม ทั้งเครื่องสองแบบ",
    async () => {
      const paper = { ...START.paper, id: "a5" as const };
      const sheet = sheetOf(paper);
      // ช่องละหนึ่งหรือสองครั้ง คละพยัญชนะ สระ วรรณยุกต์ และตัวอังกฤษ
      const list: number[] = [];
      const letters = lettersOf("mix").filter((c) => c !== "ำ");
      for (let i = 0; i < 900; i++) {
        const [col, row] = [(i * 7) % 100, (i * 13) % 60];
        const y = Math.round((row * sheet.lineExact) / 2);
        const pick = (k: number) => {
          const marks = letters.filter(still);
          return LETTERS.indexOf(
            i % 3 === k ? marks[(i * 5 + k) % marks.length]! : letters[(i * 11 + k) % letters.length]!,
          );
        };
        list.push((col * CELL) / 2, y, pick(0), 255);
        if (i % 4 === 0) list.push((col * CELL) / 2, y, pick(1), 255);
      }
      const raw = Uint16Array.from(list);
      const order = await engine.order(raw.slice(), CELL, sheet.lineExact, "real");
      const wrong = (marks: Marks, machine: Marks) => {
        const guide = makeGuide({ raw, order, sheet, paper, title: "", marks, foot: 12 });
        let [bad, all] = [0, 0];
        guide.passes.forEach((p, pass) => {
          const want = new Map<number, string[]>();
          for (const i of order) {
            const [x, y, g] = raw.subarray(i * 4, i * 4 + 3) as unknown as [number, number, number];
            const [hx, hy] = [Math.round((x * 2) / CELL), Math.round((y * 2) / sheet.lineExact)];
            if ((hy % 2) * 2 + (hx % 2) !== pass) continue;
            want.set(hy >> 1, [...(want.get(hy >> 1) ?? []), `${hx >> 1} ${LETTERS[g]!}`]);
          }
          for (const l of p.lines) {
            const steps = l.tokens.map((k) => {
              if (k.t === "space") return GAP.repeat(k.n);
              const one = (hits: Hit[]) =>
                stacked(hits, marks)
                  .map((h) => h.before + h.c + h.after)
                  .join("");
              return (k.t === "stack" ? one(k.hits) : spell(k.s, marks)).repeat(k.times);
            });
            if (follow(steps, guide.margin, machine) !== want.get(l.row)!.sort().join("|")) bad++;
            all++;
          }
          must(p.lines.length === want.size, "บรรทัดในใบไม่ครบ");
        });
        return bad / all;
      };
      for (const m of ["back", "here"] as const) must(wrong(m, m) === 0, `แบบ ${m} ผิด ${wrong(m, m) * 100}% ของบรรทัด`);
      must(wrong("here", "back") > 0.5 && wrong("back", "here") > 0.5, "ใบผิดแบบต้องผิด ไม่งั้นตัวจำลองดูไม่ออก");
    },
  ],
  [
    "ภาพใหญ่วาดในเธรดของมันเอง สั่งใหม่แล้วงานเก่าหยุดทันที",
    async () => {
      const [w, h] = [4200, 3000];
      must(isHuge(w, h), "ขนาดที่ใช้ตรวจต้องนับเป็นภาพใหญ่");
      const job = (w: number, h: number) => ({
        rgba: new Uint8ClampedArray(w * h * 4).fill(90),
        sheet: [w, h, 0, 0, w, h],
        knobs: knobsOf(START, sheetOf(START.paper)),
        paint: new Uint8Array(),
        keys: openKeys(START.letters),
        seed: 1,
        thai: null,
      });
      const big = job(w, h);
      let seen = 0;
      const old = engine.draw(big, () => seen++);
      must(big.rgba.length === 0, "ต้องยกรูปให้เธรดไปเลย ไม่ใช่ลอกอีกแผ่น");
      await until(() => seen > 2, "ภาพใหญ่เริ่มวาด", 90_000);
      const t = performance.now();
      const small = engine.draw(job(300, 300), () => undefined);
      must((await old) === null && performance.now() - t < 200, "สั่งวาดใหม่แล้วภาพใหญ่ต้องหยุดทันที");
      must(((await small)?.raw.length ?? 0) > 400, "ภาพถัดไปต้องวาดได้ตามปกติ");
      const again = engine.draw(job(w, h), () => undefined);
      await wait(60);
      engine.halt();
      must((await again) === null, "สั่งหยุดแล้วต้องหยุด");
    },
  ],
  [
    "หน้าถูกปิดกลางการวาดภาพใหญ่ เปิดใหม่รู้ว่าเกิดอะไรและค่าที่ตั้งยังอยู่ ปิดเองไม่นับ",
    async () => {
      const mine = { key: "รูป", recipe: { ...START, seed: 77 } };
      noteDrawing(mine);
      must(takeCut()?.recipe.seed === 77 && takeCut() === null, "ต้องได้ค่าที่ตั้งไว้คืน และถามได้ครั้งเดียว");
      noteDrawing(mine);
      dispatchEvent(new PageTransitionEvent("pagehide"));
      must(takeCut() === null, "ปิดหรือรีเฟรชเองต้องไม่บอกว่าแรมหมด");
    },
  ],
];
