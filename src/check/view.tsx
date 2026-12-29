// ตรวจ ลากดูภาพใหญ่ลื่น ฉากระหว่างวาด หน้าส่งออกสูงเท่ากัน และปุ่มล้างทั้งหมด
import { NAME } from "../lib/keep";
import { stored } from "./safe";
import { engine } from "../engine/client";
import { loadGlyphs } from "../ui/glyphs";
import { sheetOf } from "../lib/paper";
import { knobsOf, openKeys, START } from "../lib/recipe";
import { FIRST_TONES } from "../lib/keep";
import { makeStamps, stamp } from "../lib/ink";
import { film } from "../ui/Making";
import { Tiles } from "../ui/tiles";
import { apart, pixels } from "./care";
import { close, crop, open, type Test } from "./steps";
import { all, button, dialog, drawn, give, must, photo, press, stage, strikes, text, until, wait } from "./tools";
import { none } from "./words";

const kinds = ["PNG", "JPEG", "WebP", "SVG", "HTML"];
/** ภาพสมมติตัวจิ๋วเต็ม A4 หนึ่งแสนห้าหมื่นครั้ง */
export async function crowd(count = 150_000) {
  const glyphs = await loadGlyphs(null);
  const sheet = sheetOf({ ...START.paper, cpi: 30 });
  const raw = new Uint16Array(count * 4);
  for (let i = 0; i < count; i++)
    raw.set([(i * 7919) % (sheet.w - 12), (i * 104_729) % (sheet.h - 20), i % 94, 120 + (i % 130)], i * 4);
  return { raw, count, sheet, glyphs, color: "#17171a", moulds: null };
}

export const view: Test[] = [
  [
    "ภาพตัวจิ๋ว 150,000 ครั้ง ลากดูไม่ปั๊มซ้ำ เฟรมหนึ่งไม่เกิน 16 มิลลิวินาที ภาพตรงกับปั๊มตรง ๆ",
    async () => {
      const ink = await crowd();
      const tiles = new Tiles(ink);
      const c = document.createElement("canvas");
      [c.width, c.height] = [1600, 1000];
      const ctx = c.getContext("2d")!;
      const at = (x: number) => ({
        x,
        y: -900,
        scale: 3,
        clip: [0, 0, 1600, 1000] as [number, number, number, number],
      });
      let turns = 0;
      while (tiles.draw(ctx, at(-900), () => {})) must(++turns < 60, "ปั๊มไม่เสร็จสักที");
      const size = tiles.size;
      const from = performance.now();
      for (let i = 0; i < 60; i++) tiles.draw(ctx, at(-900 - (i % 8)), () => {});
      const each = (performance.now() - from) / 60;
      must(each < 16, `เฟรมละ ${each.toFixed(1)} มิลลิวินาที`);
      must(tiles.size <= size + 6, "ลากนิดเดียวต้องใช้แผ่นเดิม");
      let missing = 0;
      tiles.draw(ctx, { ...at(-900), scale: 3.4 }, () => missing++);
      must(missing === 0, "ระหว่างซูมต้องยืดแผ่นเดิมไปก่อน ไม่ใช่ว่าง");
      // แผ่นเล็กที่ต่อกันต้องได้ภาพเดียวกับปั๊มทุกตัวลงผืนเดียว ตัวที่คร่อมรอยต่อห้ามขาด
      const clean = () => {
        const p = document.createElement("canvas");
        [p.width, p.height] = [c.width, c.height];
        return p.getContext("2d")!;
      };
      const [joined, straight] = [clean(), clean()];
      while (tiles.draw(joined, at(-900), () => {})) {
        joined.clearRect(0, 0, c.width, c.height);
        must(++turns < 120, "ปั๊มไม่เสร็จสักที");
        await wait(20);
      }
      const s = makeStamps(ink.glyphs, 3, ink.color);
      straight.setTransform(1, 0, 0, 1, -900, -900);
      for (let i = 0; i < ink.count; i++) stamp(straight, s, ink.raw, i);
      const off = apart(pixels(joined.canvas), pixels(straight.canvas));
      must(off <= 6, `ภาพจากแผ่นเล็กต่างจากปั๊มตรง ๆ ${off}`);
    },
  ],
  [
    "กำลังวาดมีฉากตัวอักษรค่อย ๆ ผุดขึ้นบนหน้าจอแสดงผล มองไม่เห็นเครื่องข้างหลังและเครื่องหยุดพัก เสร็จแล้วหายไป",
    async () => {
      give(await photo(900, 1200, "ฉาก.png"));
      const old = await until(() => stage(), "เครื่องพิมพ์ดีด", 8000);
      [old.at, old.speed, old.playing] = [0, 200, true];
      await crop();
      const c = await until(() => document.querySelector<HTMLCanvasElement>("[data-making] canvas"), "ฉาก", 8000);
      const dark = () => {
        const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i]! < 140) n++;
        return n;
      };
      const say = () => document.querySelector("[data-making] p:nth-of-type(2)")?.textContent ?? "";
      must(/เตรียมรูป|\d+%|เลือกไปแล้ว [1-9]/.test(say()), `ใต้ฉากต้องบอกว่าถึงไหน ได้ ${say()}`);
      must(!text().includes("กำลังวาด 0"), "ปุ่มวาดห้ามขึ้นว่าวาดไป 0 ตัว");
      const back = getComputedStyle(document.querySelector("[data-making]")!);
      must(
        /^rgb\(|^#|^oklab\([^/]*\)$|^color\([^/]*\)$/.test(back.backgroundColor),
        `พื้นต้องทึบ ได้ ${back.backgroundColor}`,
      );
      const since = [document.querySelector("[data-making]")!, document.querySelector("aside")!];
      must(
        since.every((e) => /ผ่านไป \d+ วินาที/.test((e as HTMLElement).innerText)),
        "ต้องบอกเวลาที่ผ่านไปทั้งบนฉากและเหนือปุ่ม",
      );
      const typed = old.at;
      await until(() => dark() > 60, "ตัวอักษรแรก", 5000);
      must(c.isConnected, "ฉากหายก่อนได้ตรวจ");
      must(old.playing && old.at === typed, `เครื่องข้างหลังต้องหยุดพัก พิมพ์ไป ${old.at - typed} ครั้ง`);
      const n = dark();
      await wait(500);
      must(!c.isConnected || dark() > n, "ตัวอักษรต้องเพิ่มขึ้นเรื่อย ๆ");
      must(n > 60, "ต้องได้เห็นตัวอักษรก่อนวาดเสร็จ");
      await drawn();
      must(!document.querySelector("[data-making]"), "วาดเสร็จแล้วฉากต้องหาย");
    },
  ],
  [
    "ภาพที่วาดนาน ฉากระหว่างวาดไม่มีช่วงกระดาษว่าง ตัวอักษรยังตกลงมาเรื่อย ๆ",
    async () => {
      const box = document.createElement("div");
      box.style.cssText = "position:fixed;left:0;top:0;width:700px;height:700px;opacity:0;pointer-events:none";
      const c = box.appendChild(document.createElement("canvas"));
      document.body.append(box);
      const file = await photo(900, 1200);
      const bitmap = await createImageBitmap(file);
      const one = { bitmap, name: "", key: "", url: "", file };
      let now = 0;
      const stop = film(c, box, { photo: one, recipe: START, tones: FIRST_TONES }, await loadGlyphs(null), () => now);
      const dark = () => {
        const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
        return d.reduce((n, v, i) => n + (i % 4 === 0 && v < 140 ? 1 : 0), 0);
      };
      const shots: string[] = [];
      let last = 0;
      for (const s of [0.1, 1, 4, 8, 9.9, 10.2, 11, 20.1, 45]) {
        now = s * 1000;
        await wait(60);
        const n = dark();
        must(n > 60, `วินาทีที่ ${s} กระดาษว่าง`);
        must(n > last * 0.95, `วินาทีที่ ${s} รูปหายไป จาก ${last} เหลือ ${n}`);
        last = n;
        shots.push(c.toDataURL());
      }
      stop();
      box.remove();
      must(new Set(shots).size === shots.length, "ทุกจังหวะต้องยังขยับ");
    },
  ],
  [
    "ก่อนตัวอักษรตัวแรก บอกว่าดูแสงเงาไปแล้วกี่ส่วน และสั่งวาดซ้อนแล้วงานเก่าไม่ทำต่อ",
    async () => {
      const sheet = sheetOf({ ...START.paper, cpi: 20 });
      const rgba = Uint8ClampedArray.from({ length: sheet.w * sheet.h * 4 }, (_, i) =>
        i % 4 === 3 ? 255 : ((i >> 2) % sheet.w) / 8,
      );
      const job = (seed: number) => ({
        rgba,
        sheet: [sheet.w, sheet.h, 0, 0, sheet.w, sheet.h],
        knobs: knobsOf(START, sheet),
        paint: new Uint8Array(),
        keys: openKeys(START.letters),
        seed,
        thai: null,
      });
      const seen: number[] = [];
      const skipped: number[] = [];
      let first = 0;
      // งานแรกทำให้เธรดวาดยุ่งอยู่ สองงานหลังจึงต่อคิวพร้อมกัน เหมือนกดสุ่มใหม่รัว ๆ
      void engine.draw(job(9), () => undefined);
      await wait(120);
      const old = engine.draw(job(1), (n) => skipped.push(n));
      const done = engine.draw(job(2), (count, looked) => {
        if (!count) seen.push(looked);
        else first ||= looked;
      });
      await until(() => first, "ตัวอักษรตัวแรก", 20_000);
      void engine.draw({ ...job(3), rgba: new Uint8ClampedArray(rgba.length).fill(255) }, () => undefined);
      must((await old) === null && skipped.length === 0, "งานที่โดนแทนต้องไม่เตรียมรูปเลย");
      must((await done) === null, "งานที่โดนแทนกลางทางต้องหยุด");
      must(seen.length > 3 && seen.every((v, i) => v > (seen[i - 1] ?? 0)), `ส่วนที่ดูแล้วต้องเพิ่มขึ้น ${seen}`);
      must(first === 1, "เริ่มเลือกตัวอักษรเมื่อดูครบแล้ว");
    },
  ],
  [
    "หน้าส่งออกสูงเท่ากันทุกชนิด มีข้อดีข้อเสีย และข้อมูลที่ติดไฟล์เป็นบูลเล็ต",
    async () => {
      await open();
      const d = dialog()!;
      const highs = [];
      for (const k of kinds) {
        await press(k, d);
        highs.push(d.offsetHeight);
        const shown = all<HTMLElement>("[data-notes] > div", d).filter(
          (e) => getComputedStyle(e).visibility === "visible",
        );
        must(shown.length === 1 && shown[0]!.querySelectorAll("li").length === 5, `${k} ต้องมีข้อดีข้อเสีย`);
      }
      must(new Set(highs).size === 1, `ความสูง ${highs.join(" ")}`);
      must(all("[data-label] li", d).length >= 8, "ข้อมูลต้องแยกเป็นข้อ");
      await press("PNG", d);
      await close();
    },
  ],
  [
    "ใบคำสั่งกดได้กับภาพที่พิมพ์ตามไม่ได้ บอกว่าละเอียดลดลง เทียบสองภาพซูมพร้อมกัน แล้วใช้ภาพใหม่หรือกลับก็ได้",
    async () => {
      const paint = async (size: string) => {
        await press("วางอิสระ");
        await press(size);
        await press("วาดใหม่ตามค่าที่ปรับ");
        await drawn();
      };
      const level = () => document.querySelector<HTMLElement>("aside > div:last-child")!.innerText;
      await paint("เล็กมาก");
      const before = level();
      await press("ใบคำสั่งพิมพ์");
      const d = dialog()!;
      must(d.innerText.includes("ละเอียดน้อยกว่า") && d.innerText.includes("1.3 mm เป็น 2.1 mm"), "ต้องบอกว่าลดลงเท่าไหร่");
      must(button("กำลังวาด", d)?.disabled, "ภาพใหม่ยังไม่เสร็จ ต้องกดใช้ไม่ได้");
      await until(() => button("ใช้ภาพทางขวา", d), "ภาพที่พิมพ์ตามได้", 30_000);
      await wait(300);
      const eyes = () => all<HTMLCanvasElement>("canvas[data-compare]", d);
      must(eyes().length === 2, "ต้องมีสองภาพ");
      const shot = (c: HTMLCanvasElement) => c.toDataURL();
      const [a, b] = eyes().map(shot);
      eyes()[0]!.dispatchEvent(new WheelEvent("wheel", { deltaY: -900, bubbles: true, cancelable: true }));
      await wait(400);
      const [a2, b2] = eyes().map(shot);
      must(a !== a2 && b !== b2, "ซูมภาพหนึ่ง อีกภาพต้องซูมตาม");
      for (const name of ["ขยาย", "ย่อ"]) await press(name, d);
      await press("เห็นทั้งแผ่น", d);
      await wait(300);
      must(shot(eyes()[0]!) === a && shot(eyes()[1]!) === b, "เห็นทั้งแผ่นแล้วต้องกลับมาทั้งสองภาพ");
      // เปลี่ยนขนาดตัวแล้วต้องวาดใหม่ ห้ามใช้ภาพของขนาดเดิม
      await press("ปกติ 2.5 mm", d);
      must(!button("ใช้ภาพทางขวา", d), "เปลี่ยนขนาดแล้วต้องรอภาพใหม่");
      await press("English");
      none("หน้าเทียบก่อนเปิดใบคำสั่ง", document, d);
      await press("ไทย");
      await until(() => button("ใช้ภาพทางขวา", d), "ภาพขนาดปกติ", 30_000);
      await press("เล็ก 2.1 mm", d);
      await press("ใช้ภาพตอนนี้ต่อ", d);
      must(!dialog() && level() === before, "กลับแล้วภาพเดิมต้องไม่เปลี่ยน");
      await press("ใบคำสั่งพิมพ์");
      await close();
      await press("ใบคำสั่งพิมพ์");
      (await until(() => button("ใช้ภาพทางขวา"), "ภาพที่พิมพ์ตามได้", 30_000)).click();
      await until(() => all("[data-line]").length > 20, "ใบคำสั่ง", 8000);
      await close();
      must(button("พิมพ์ตามได้จริง")!.ariaPressed === "true", "ค่าที่ตั้งต้องเปลี่ยนตามภาพที่เลือก");
      must(button("ภาพนี้วาดตามค่าปัจจุบันแล้ว"), "ไม่ต้องวาดใหม่");
      must(
        strikes().raw.every((v, i) => i % 4 !== 0 || (v * 2) % 10 === 0),
        "ทุกตัวต้องลงครึ่งช่อง",
      );
      await paint("ปกติ");
    },
  ],
  [
    "ล้างทั้งหมดกดครั้งเดียว รูป ภาพ และ seed หาย เอากลับคืนได้ครบ แล้วเปิดรูปใหม่ได้",
    async () => {
      const seeds = () => all("[aria-label='seed ที่เคยวาด'] li").length;
      const [n, raw] = [seeds(), strikes().raw.join()];
      must(n > 0, "ต้องมี seed ก่อน");
      localStorage.setItem(`${NAME}guide:ลอง`, "[1,2]");
      const before = await stored();
      await press("ล้างทั้งหมด");
      await until(() => seeds() === 0 && !!button("เลือกรูปก่อนวาด"), "ล้างแล้ว", 5000);
      must(text().includes("ล้างแล้ว"), "ต้องบอกว่าล้างแล้ว");
      await press("เอากลับคืน");
      await until(() => seeds() === n && strikes()?.raw.join() === raw, "ของเดิมกลับมาครบ", 8000);
      await wait(300);
      must((await stored()) === before, "กลับมาแค่บนจอ ในเครื่องไม่ครบ");
      await press("ล้างทั้งหมด");
      await until(() => seeds() === 0, "ล้างอีกครั้ง", 5000);
      give(await photo(300, 420, "ใหม่.png"));
      await crop();
      await drawn();
      must(seeds() === 1 && !document.querySelector("[data-bin]"), "เปิดรูปใหม่แล้วแถบเอากลับคืนต้องหาย");
      await press("ล้างทั้งหมด");
      await until(() => document.querySelector("[data-bin]"), "แถบ", 3000);
      await press("ไม่เอากลับแล้ว");
      give(await photo(300, 420));
      await crop();
      await drawn();
    },
  ],
];
