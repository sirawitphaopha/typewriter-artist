// สไลด์เรื่องพิมพ์ หมึก เครื่อง เสียง และส่งออก
import { FIRST_FACE } from "../lib/faces";
import { t as tr } from "../lib/lang";
import { engine } from "../engine/client";
import { FINE, type Glyphs, INK_COLORS, INK_KINDS, makeStamps, stamp, write } from "../lib/ink";
import { CELL } from "../lib/paper";
import { Desk } from "../lib/desk";
import { alone } from "../lib/letters";
import type { Act } from "../scene/hands";
import { loadModel, type Model } from "../scene/model";
import { Stage } from "../scene/stage";
import { cast } from "../ui/useMoulds";
import {
  draw,
  fit,
  H,
  INK,
  type Made,
  PALE,
  part,
  photo,
  print,
  RED,
  say,
  sheet,
  SHEET,
  SOFT,
  tools,
  W,
  wipe,
} from "./kit";
import type { Slide } from "./list";

async function orderFilm(): Promise<Made> {
  const d = await draw();
  const { stamps } = await tools();
  const orders = await Promise.all(
    (["main", "down"] as const).map((way) => engine.order(d.raw.slice(), CELL, SHEET.line, way)),
  );
  const pages = orders.map(() => ({ x: sheet(W * 2, H * 2), done: 0 }));
  const total = d.raw.length / 4;
  return {
    long: 8,
    draw: (x, w, h, t) => {
      const n = Math.round(total * Math.min(1, t / 6.6));
      pages.forEach((p, i) => {
        if (n < p.done) {
          p.x.globalAlpha = 1;
          p.x.fillStyle = "#fff";
          p.x.fillRect(0, 0, W * 2, H * 2);
          p.done = 0;
        }
        for (; p.done < n; p.done++) stamp(p.x, stamps, d.raw, orders[i]![p.done]!);
        const f = fit((w - 20) / 2, h, 44);
        x.drawImage(p.x.canvas, f.x + i * (w / 2 + 5), f.y, f.w, f.h);
        say(x, ["ส่วนหลักก่อน แล้วลงเข้ม", "บนลงล่าง"][i]!, w * (i ? 0.75 : 0.25), h - 18, 17, INK);
      });
    },
  };
}

const inkSheets = async (glyphs: Glyphs, scale: number, color: string) =>
  Promise.all(
    INK_KINDS.map(async (k) =>
      makeStamps(glyphs, scale, color, k.id === "digital" ? null : await cast(glyphs, k.id, FINE)),
    ),
  );

async function inkFilm(): Promise<Made> {
  const { glyphs } = await tools();
  const stamps = await inkSheets(glyphs, 12, INK);
  const pics = stamps.map((s) => {
    const c = sheet(660, 200);
    write(c, s, "Rag&M", [2, 1]);
    return c.canvas;
  });
  return {
    long: 10,
    draw: (x, w, h, t) => {
      const i = Math.floor(t / 2.5);
      const u = part(t - i * 2.5, 0, 0.5);
      const k = w / 660;
      const y = (h - 90) / 2 - 100 * k;
      if (i) {
        x.globalAlpha = 1 - u;
        x.drawImage(pics[i - 1]!, 0, y, w, 200 * k);
      }
      x.globalAlpha = i ? u : 1;
      x.drawImage(pics[i]!, 0, y, w, 200 * k);
      x.globalAlpha = 1;
      say(x, `หมึก${INK_KINDS[i]!.name}`, w / 2, h - 54, 21, INK);
      say(x, INK_KINDS[i]!.hint, w / 2, h - 22, 15, SOFT, 400);
    },
  };
}

/** ตัวเดียวกันหกแบบ ตำหนิของแป้นอยู่ที่เดิม */
async function variantFilm(): Promise<Made> {
  const { glyphs } = await tools();
  const [ribbon] = await inkSheets(glyphs, 10, INK);
  const color = sheet(700, 170);
  const moulds = await cast(glyphs, "typewriter", FINE);
  INK_COLORS.forEach((c, i) => write(color, makeStamps(glyphs, 7, c.hex, moulds), "M", [2 + i * 14, 3]));
  return {
    long: 6,
    draw: (x, w, h, t) => {
      const k = Math.min(w / 400, (h - 190) / 170);
      x.save();
      x.translate((w - 360 * k) / 2, 6);
      x.scale(k, k);
      const raw = Uint16Array.from([0, 1, 2].flatMap((c) => [1 + c * 12, 1, 36 + c * 3, 250]));
      const n = Math.floor(t * 2.5);
      for (let c = 0; c < 3; c++) {
        // ลำดับที่ต่างกันได้ลายคนละแบบ
        const one = new Uint16Array((n * 3 + c + 1) * 4);
        one.set(raw.subarray(c * 4, c * 4 + 4), (n * 3 + c) * 4);
        stamp(x, ribbon!, one, n * 3 + c);
      }
      x.restore();
      x.globalAlpha = 1;
      const cw = Math.min(w, 700 * 0.8);
      x.drawImage(color.canvas, (w - cw) / 2, h - 178, cw, (cw / 700) * 170);
      say(x, "เคาะแต่ละครั้งลายไม่ซ้ำ แต่รอยบิ่นของแป้นอยู่ที่เดิม", w / 2, h - 18, 17, INK);
    },
  };
}

/** เวทีที่ไม่เห็นบนจอ ไว้ลอกภาพมาลงสไลด์ */
function backstage(model: Model, glyphs: Glyphs) {
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-3000px;top:0;width:1040px;height:760px";
  document.body.append(host);
  const s = new Stage(host, model, glyphs, { ink: INK, paper: "#ffffff", body: "#17181b", screen: "#ffffff" });
  s.manual = true;
  return { s, gl: host.querySelector("canvas")! };
}

/** เครื่องจริงจาก Blender พิมพ์ช้า ๆ ให้เห็นกลไก */
async function gearFilm(shot: "gear" | "near", words: string): Promise<Made> {
  const [{ glyphs }, model, d] = await Promise.all([tools(), loadModel(), draw()]);
  const { s, gl } = backstage(model, glyphs);
  const order = await engine.order(d.raw.slice(), CELL, SHEET.line, "main");
  s.load({ raw: d.raw, order, sheet: SHEET });
  s.seek(900);
  s.playing = true;
  s.speed = 5;
  s.look(shot);
  let last = -1;
  return {
    long: 12,
    draw: (x, w, h, t) => {
      if (t < last) {
        s.seek(900);
        s.playing = true;
      }
      s.advance(Math.min(0.05, Math.max(0, t - last)));
      last = t;
      const f = fit(w, h, 40, gl.width || 1040, gl.height || 760);
      x.drawImage(gl, f.x, f.y, f.w, f.h);
      say(x, words, w / 2, h - 16, 17, INK);
    },
  };
}

/** พิมพ์เอง เคาะทีละแป้นด้วยเครื่องจริง */
async function handFilm(): Promise<Made> {
  const [{ glyphs }, model] = await Promise.all([tools(FIRST_FACE), loadModel()]);
  const { s, gl } = backstage(model, glyphs);
  const keys: Act[] = [..."Hello!"].map((c) => ({ do: "type", c }));
  keys.push({ do: "enter" }, ...[..."สวัสดี"].map((c): Act => ({ do: "type", c })));
  const start = () => {
    s.sit(new Desk(SHEET, glyphs.tileH));
    s.look("near");
    return 0;
  };
  let done = start();
  let last = 0;
  return {
    long: 10,
    draw: (x, w, h, t) => {
      if (t < last) done = start();
      const to = Math.min(keys.length, Math.floor((t / 8) * keys.length) + 1);
      for (; done < to; done++) s.act(keys[done]!);
      s.advance(Math.min(0.05, Math.max(0.001, t - last)));
      last = t;
      const f = fit(w, h, 70, gl.width || 1040, gl.height || 760);
      x.drawImage(gl, f.x, f.y, f.w, f.h);
      const a = keys[done - 1]!;
      say(x, a.do === "type" ? alone(a.c) : "Enter", w / 2, h - 46, 24, RED);
      say(x, "กดแป้นคอมพิวเตอร์ เครื่องพิมพ์ตาม", w / 2, h - 16, 17, INK);
    },
  };
}

/** คลื่นเสียงจริงของแต่ละจังหวะ */
async function soundFilm(): Promise<Made> {
  const { TypewriterAudio } = await import("../vendor/platen/audio.js");
  const a = new TypewriterAudio();
  const list: [string, string, unknown[], number][] = [
    ["เคาะแป้น ก้านตี แล้วแคร่เลื่อนหนึ่งช่อง", "key", [{ char: "M", intensity: 1 }], 0.3],
    ["เว้นวรรค", "space", [{}], 0.3],
    ["ปัดแคร่ขึ้นบรรทัดใหม่", "carriageReturn", [{ cols: 60 }], 0.7],
    ["กระดิ่งใกล้สุดบรรทัด", "bell", [{}], 1],
    ["หมุนลูกบิด", "knob", [{ clicks: 5 }], 0.7],
    ["ใส่กระดาษ", "paperIn", [{}], 1.6],
  ];
  const waves: number[][] = [];
  for (const [, name, args, long] of list) {
    const b = await a.renderOffline([{ t: 0, name, args }], long, { ambience: null });
    const px = b.getChannelData(0);
    const n = 300;
    const size = Math.floor(px.length / n);
    waves.push(
      Array.from({ length: n }, (_, i) =>
        px.subarray(i * size, (i + 1) * size).reduce((m, v) => Math.max(m, Math.abs(v)), 0),
      ),
    );
  }
  void a.ctx.close();
  return {
    long: list.length * 1.8,
    draw: (x, w, h, t) => {
      const i = Math.floor(t / 1.8);
      const u = Math.min(1, (t - i * 1.8) / 1.3);
      const wave = waves[i]!;
      const most = Math.max(...wave);
      const [x0, wide, mid] = [w * 0.08, w * 0.84, (h - 50) / 2];
      wave.forEach((v, k) => {
        const tall = (v / most) ** 0.6 * mid * 0.9;
        x.fillStyle = k / wave.length < u ? RED : PALE;
        x.fillRect(x0 + (k / wave.length) * wide, mid - tall, Math.max(1, wide / wave.length - 1), tall * 2);
      });
      say(x, list[i]![0], w / 2, h - 22, 19, INK);
    },
  };
}

async function outFilm(): Promise<Made> {
  const d = await draw();
  const { glyphs } = await tools();
  const big = print(d.raw, makeStamps(glyphs, 8, INK), undefined, 8);
  const rows = [
    ["PNG", "คมที่สุด ไม่เสียรายละเอียด พื้นโล่งได้"],
    ["JPEG", "ไฟล์เล็ก เปิดได้ทุกที่ พื้นโล่งไม่ได้"],
    ["WebP", "เล็กกว่า JPEG พื้นโล่งได้ ด้านยาวไม่เกิน 16,383 พิกเซล"],
    ["SVG", "เส้นตัวอักษรจริง ขยายแค่ไหนก็คม"],
    ["HTML", "ข้อความจริง ลากคลุมตัวอักษรได้"],
  ] as const;
  return {
    long: 12,
    draw: (x, w, h, t) => {
      const zoom = 1 + part(t, 0.8, 5) * 9 * (1 - part(t, 10.6, 11.8));
      const f = fit(w * 0.5, h, 20);
      const [cx, cy] = [W * 0.3, H * 0.52];
      const k = f.k * zoom;
      x.save();
      x.beginPath();
      x.rect(f.x, f.y, f.w, f.h);
      x.clip();
      const u = (zoom - 1) / 9;
      const ox = f.x + f.w / 2 - (W / 2 + (cx - W / 2) * Math.min(1, u * 4)) * k;
      const oy = f.y + f.h / 2 - (H / 2 + (cy - H / 2) * Math.min(1, u * 4)) * k;
      x.imageSmoothingQuality = "high";
      x.drawImage(big, ox, oy, W * k, H * k);
      x.restore();
      x.strokeStyle = PALE;
      x.strokeRect(f.x, f.y, f.w, f.h);
      rows.forEach(([name, text], i) => {
        const y = 40 + (i * (h - 70)) / rows.length;
        x.globalAlpha = part(t, 0.4 + i * 0.5, 1 + i * 0.5);
        x.textAlign = "left";
        x.fillStyle = RED;
        x.font = '700 20px "Courier Prime", monospace';
        x.fillText(name, w * 0.55, y);
        x.fillStyle = INK;
        x.font = "400 14px Sarabun, sans-serif";
        // แบ่งสองบรรทัดเมื่อยาวเกินที่ว่าง
        const words = text.split(" ");
        let [line, at] = ["", y + 24];
        for (const q of words) {
          if (x.measureText(`${line} ${q}`).width > w * 0.43) {
            x.fillText(line, w * 0.55, at);
            [line, at] = ["", at + 20];
          }
          line = line ? `${line} ${q}` : q;
        }
        x.fillText(line, w * 0.55, at);
      });
      x.globalAlpha = 1;
    },
  };
}

async function lookFilm(): Promise<Made> {
  const d = await draw();
  return wipe({ pic: photo, label: "รูปต้นฉบับ" }, { pic: d.picture, label: "ภาพที่พิมพ์" });
}

const speedFilm = (): Made => ({
  long: 8,
  draw: (x, w, h, t) => {
    const speed = Math.round(4 * 1500 ** Math.min(1, t / 6.5));
    const slow = speed <= 60;
    const n = Math.min(400, Math.floor(speed / 15) + 1);
    const cols = 25;
    const k = Math.min(w / (cols * 1.2), (h - 110) / 20);
    for (let i = 0; i < n; i++) {
      x.fillStyle = i === n - 1 ? RED : INK;
      x.font = `700 ${k}px "Courier Prime", monospace`;
      x.textAlign = "center";
      x.fillText(
        String.fromCharCode(33 + ((i * 37 + Math.floor(t * 9)) % 94)),
        w * 0.1 + (i % cols) * ((w * 0.8) / cols),
        26 + Math.floor(i / cols) * k * 1.15,
      );
    }
    say(x, tr("{n} ครั้งต่อวินาที", { n: speed.toLocaleString() }), w / 2, h - 52, 20, INK);
    say(x, slow ? "เห็นและได้ยินทุกจังหวะ" : "พิมพ์ทีละหลายตัว เห็นขยับเท่าที่ตาทัน", w / 2, h - 20, 15, SOFT, 400);
  },
});

export const MACHINE: Slide[] = [
  {
    id: "order",
    title: "ลำดับการพิมพ์",
    text: [
      "ส่วนหลักก่อน พิมพ์ 30% แรกที่มีผลที่สุดให้ครบทั้งแผ่น แล้ววนกลับมาลงเข้ม เหมือนคนร่างก่อนลงเงา",
      "บนลงล่าง ไล่ทีละบรรทัด ทั้งสองแบบได้ภาพเดียวกัน",
    ],
    make: orderFilm,
  },
  {
    id: "speed",
    title: "ความเร็ว",
    text: [
      "ปรับได้ 4 ถึง 6,000 ครั้งต่อวินาที ตั้งต้นให้จบในราวสองนาที กดหยุด เริ่มใหม่ ข้ามไปจบ หรือลากแถบไปครั้งไหนก็ได้",
      "เงื่อนไข ไม่เกิน 60 ครั้งต่อวินาที แคร่ต้องมาถึงก่อนถึงจะเคาะ และได้ยินเสียงครบ",
    ],
    make: speedFilm,
  },
  {
    id: "gear",
    title: "กดหนึ่งแป้น ขยับทั้งเครื่อง",
    text: [
      "แป้นกดคันโยก คันโยกดึงลวด ลวดกระชากส้นก้านพิมพ์ให้หัวพุ่งขึ้นตีกระดาษ สปริงดึงกลับ",
      "ปั้นจาก Blender แยกชิ้น A4 หนึ่งเครื่องมี 2,730 ชิ้น นับฟันเฟืองทีละซี่ ขบกันและหมุนตามกันจริง",
    ],
    make: () => gearFilm("gear", "แป้น คันโยก ลวด ก้านพิมพ์"),
  },
  {
    id: "near",
    title: "จังหวะที่ตีกระดาษ",
    text: [
      "ส้อมยกผ้าหมึกขึ้นมาคั่น ตัวใหญ่ยกแคร่ทั้งแคร่ขึ้นเพราะตัวใหญ่อยู่สูงกว่าบนหัวเดียวกัน แล้วเฟืองปล่อยแคร่เลื่อนหนึ่งช่อง",
      "เปลี่ยนตำแหน่งเยื้องเมื่อไหร่ กระดาษถูกดึงออกมาจัดใหม่",
    ],
    make: () => gearFilm("near", "ผ้าหมึกยก หัวตี แคร่เลื่อน"),
  },
  {
    id: "type",
    title: "พิมพ์เองด้วยแป้นหรือเมาส์",
    text: [
      "เคาะแป้นคอมพิวเตอร์ตัวไหน เครื่องพิมพ์ตัวนั้นทันที หรือกดแป้นบนเครื่องด้วยเมาส์ คลิกซ้ายได้ตัวล่าง คลิกขวาได้ตัวบน",
      "โยกคันปัดแคร่ หมุนลูกบิด ลากแคร่ และกดจุดบนกระดาษได้ เงื่อนไข ลบไม่ได้ สุดขอบแล้วแป้นล็อกจนกว่าจะขึ้นบรรทัดใหม่",
    ],
    make: handFilm,
  },
  {
    id: "ink",
    title: "หมึกสี่แบบ",
    text: [
      "ทุกแบบปั้นจากเส้นตัวอักษรเดียวกัน ตัวตั้งตรงเสมอ เปลี่ยนได้ทันทีไม่ต้องวาดใหม่",
      "ใช้เหมือนกันบนกระดาษสามมิติ หน้าดูภาพ และไฟล์รูป เงื่อนไข SVG กับ HTML ได้แค่สีกับน้ำหนักมือ",
    ],
    make: inkFilm,
  },
  {
    id: "flaw",
    title: "ลายหมึกกับสีหมึก",
    text: ["หมึกพิมพ์ดีดหนึ่งตัวมีหกแบบสลับกัน แป้นหนึ่งในสามมีรอยบิ่นประจำตัวอยู่ที่เดิมเสมอ", "ปุ่มเลือกสีวาดด้วยหมึกจริงสีนั้น มีเจ็ดสีกับช่องเลือกสีเอง"],
    make: variantFilm,
  },
  {
    id: "sound",
    title: "เสียงทุกจังหวะ",
    text: [
      "เสียงสร้างจากโค้ดทั้งหมด จำลองการกระทบของแต่ละชิ้น เคาะแรงเบาตามน้ำหนักมือ ตัวเดิมซ้ำก็ไม่เหมือนกันเป๊ะ",
      "มีเสียงคลอ ฝน เตาผิง นาฬิกา และกลางคืน ปิดไว้ตั้งแต่แรก ต่อยอดจากตัวสร้างเสียงของ Platen",
    ],
    make: soundFilm,
  },
  {
    id: "look",
    title: "ดูและเทียบ",
    text: ["ดูภาพที่พิมพ์ วางคู่กับรูปต้นฉบับ หรือซ้อนกันแล้วเลื่อนเส้นแบ่ง หมุนล้อเมาส์เพื่อขยาย ลากเพื่อเลื่อน"],
    make: lookFilm,
  },
  {
    id: "export",
    title: "ส่งออกห้าชนิด",
    text: [
      "รูปภาพเลือกความละเอียดได้ถึง 100 ล้านพิกเซล ซูมแล้วเห็นตัวอักษรชัด พื้นหลังโล่งมีแต่หมึกก็ได้",
      "ทุกไฟล์มีวันที่ seed และค่าที่ใช้วาดติดไปด้วย อยากให้เห็นใต้ภาพก็เลือกได้",
    ],
    make: outFilm,
  },
];
