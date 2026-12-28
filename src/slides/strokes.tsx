// สไลด์เรื่องตัววาด เลือกตัวอักษร น้ำหนักมือ และรู้ได้ยังไงว่าเหมือนแล้ว
import { t as tr } from "../lib/lang";
import { char, load, search, type World } from "../explain/data";
import { setupFilm, stampFilm, tryFilm, tryLong } from "../explain/scenes";
import { stamp } from "../lib/ink";
import { countFor, LEVELS, likeAt } from "../lib/level";
import { LATIN, THAI } from "../lib/letters";
import {
  bars,
  dial,
  draw,
  type Drawn,
  fit,
  INK,
  type Made,
  PALE,
  part,
  print,
  RED,
  say,
  sheet,
  SOFT,
  tools,
  W,
  want,
  wipe,
} from "./kit";
import type { Slide } from "./list";

let world: Promise<World> | undefined;
const old = () => (world ??= load());

const knob = async (id: "tone" | "variety", name: string) =>
  dial(
    name,
    await Promise.all(
      [0, 0.5, 1].map(async (v) => ({ pic: (await draw({ knobs: { [id]: v } })).picture, label: `${v * 100}%` })),
    ),
    2.2,
  );

/** หมึกทับกันแล้วเข้มขึ้นแต่ไม่เกินดำสนิท */
async function layerFilm(): Promise<Made> {
  const { glyphs } = await tools();
  const paths = ["M", "Q", "W", "@", "#"].map((c) => new Path2D(glyphs.paths[c.charCodeAt(0) - 33]));
  return {
    long: 8,
    draw: (x, w, h, t) => {
      const n = Math.min(5, Math.floor(t / 1.2) + 1);
      const k = Math.min(w / 26, (h - 110) / 16);
      const [px, py] = [w / 2 - 5 * k, 10];
      const c = sheet(60, 90);
      c.scale(6, 6);
      c.fillStyle = INK;
      c.globalAlpha = 0.7;
      for (const p of paths.slice(0, n)) c.fill(p);
      x.save();
      x.translate(px, py);
      x.scale(k, k);
      x.fillStyle = INK;
      for (const [i, p] of paths.slice(0, n).entries()) {
        x.globalAlpha = 0.7 * (i === n - 1 && n < 5 ? part(t - i * 1.2, 0, 0.3) : 1);
        x.fill(p);
      }
      x.restore();
      const px2 = c.getImageData(0, 0, 60, 90).data;
      let sum = 0;
      for (let i = 0; i < px2.length; i += 4) sum += 1 - px2[i]! / 255;
      const v = sum / (px2.length / 4);
      x.fillStyle = PALE;
      x.fillRect(w * 0.15, h - 66, w * 0.7, 14);
      x.fillStyle = RED;
      x.fillRect(w * 0.15, h - 66, w * 0.7 * v, 14);
      say(x, tr("ทับ {n} ตัว ช่องนี้เข้ม {p}%", { n, p: Math.round(v * 100) }), w / 2, h - 28, 18, INK);
    },
  };
}

/** โค้งคะแนนของน้ำหนักมือ ยอดโค้งคือน้ำหนักที่ดีที่สุด */
const handFilm = (): Made => {
  const cases = [
    { name: "ตรงนี้ควรมืด", push: 2.3, cost: 1.05 },
    { name: "ตรงนี้ควรเทากลาง", push: 1.2, cost: 1 },
    { name: "ตรงนี้ควรเกือบขาว", push: 0.36, cost: 0.95 },
  ];
  const low = 0.3;
  return {
    long: 12,
    draw: (x, w, h, t) => {
      const i = Math.floor(t / 4);
      const u = t - i * 4;
      const { name, push, cost } = cases[i]!;
      const f = (v: number) => v * push - v * v * cost;
      const raw = push / (2 * cost);
      const best = Math.min(1, Math.max(low, raw));
      const [x0, wide, y0, tall] = [w * 0.12, w * 0.76, h * 0.62, h * 0.44];
      const at = (v: number) => [x0 + wide * v, y0 - (f(v) / 1.3) * tall] as const;
      x.strokeStyle = PALE;
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(x0, y0);
      x.lineTo(x0 + wide, y0);
      x.stroke();
      x.fillStyle = "rgb(0 0 0 / .05)";
      x.fillRect(x0, y0 - tall, wide * low, tall * 1.3);
      x.strokeStyle = INK;
      x.lineWidth = 3;
      x.beginPath();
      const upto = part(u, 0, 1.4);
      for (let v = 0; v <= upto; v += 0.02) x.lineTo(...at(v));
      x.stroke();
      if (u > 1.4) {
        const [bx, by] = at(best);
        x.strokeStyle = x.fillStyle = RED;
        x.setLineDash([5, 5]);
        x.beginPath();
        x.moveTo(bx, by);
        x.lineTo(bx, y0);
        x.stroke();
        x.setLineDash([]);
        x.beginPath();
        x.arc(bx, by, 8, 0, 7);
        x.fill();
        x.globalAlpha = best;
        x.fillStyle = INK;
        x.font = `700 ${h * 0.13}px "Courier Prime", monospace`;
        x.textAlign = "center";
        x.fillText("M", w * 0.86, h * 0.16);
        x.globalAlpha = 1;
        say(
          x,
          tr(raw < low ? "หนัก {p}% ติดเบาสุดที่ตั้งไว้" : raw > 1 ? "หนัก {p}% เต็มแรง" : "หนัก {p}%", {
            p: Math.round(best * 100),
          }),
          bx,
          y0 + 46,
          17,
          RED,
        );
      }
      say(x, "เบาสุด", x0 + wide * low, y0 + 18, 13, SOFT, 400);
      say(x, "เต็มแรง", x0 + wide, y0 + 18, 13, SOFT, 400);
      say(x, name, w / 2, h - 42, 19, INK);
      say(x, "ความสูงของเส้นคือภาพใกล้รูปขึ้นเท่าไหร่", w / 2, h - 16, 15, SOFT, 400);
    },
  };
};

const counted = (d: Drawn) => {
  const n = new Uint32Array(94);
  for (let i = 2; i < d.raw.length; i += 4) n[d.raw[i]!]!++;
  const total = d.raw.length / 4;
  return [...n].map((v, g) => ({ g, part: v / total })).sort((a, b) => b.part - a.part);
};

/** ตัวที่ใช้บ่อยที่สุดแปดตัว เทียบไม่จำกัดกับมีเพดาน */
async function capFilm(): Promise<Made> {
  const caps = [100, 10, 3];
  const all = await Promise.all(caps.map((cap) => draw({ letters: { off: "", cap, script: "en" } })));
  const list = all.map(counted);
  return {
    long: 12,
    draw: (x, w, h, t) => {
      const i = Math.floor(t / 4);
      const u = t - i * 4;
      const top = list[i]!.slice(0, 8).map(({ g, part: v }, k) => ({
        name: char(g),
        v,
        show: `${(v * 100).toFixed(1)}%`,
        hot: k < 2,
      }));
      bars(x, [w * 0.04, 10, w * 0.52, h - 70], top, u / 1.6);
      const f = fit(w * 0.4, h - 60);
      x.drawImage(all[i]!.picture, w * 0.58 + f.x, 6 + f.y, f.w, f.h);
      say(
        x,
        caps[i] === 100 ? "ไม่จำกัด สองตัวแรกกินไปเยอะ" : tr("หนึ่งตัวไม่เกิน {p}%", { p: caps[i]! }),
        w / 2,
        h - 22,
        19,
        INK,
      );
    },
  };
}

async function letterFilm(): Promise<Made> {
  const only = (has: RegExp) => ({ off: LATIN.filter((c) => !has.test(c)).join(""), cap: 100, script: "en" as const });
  const sets = [
    ["ใช้ทั้ง 94 ตัว", { off: "", cap: 100, script: "en" as const }],
    ["เฉพาะตัวเลข", only(/\d/)],
    ["เฉพาะ . - / |", only(/[.\-/|]/)],
    ["ใช้ตัว X ตัวเดียวทั้งภาพ", only(/X/)],
  ] as const;
  const frames = await Promise.all(
    sets.map(async ([label, letters]) => ({ label, pic: (await draw({ letters })).picture })),
  );
  return dial("", frames, 2.2);
}

async function thaiFilm(): Promise<Made> {
  const only = (off: string) => ({ off, cap: 100, script: "th" as const });
  const sets = [
    ["ไทยล้วน พยัญชนะ สระ วรรณยุกต์", only("")],
    ["เฉพาะพยัญชนะ", only(THAI.filter((c) => !/[ก-ฮ]/.test(c)).join(""))],
    ["ไทยปนอังกฤษ", { off: "", cap: 100, script: "mix" as const }],
  ] as const;
  const frames = await Promise.all(
    sets.map(async ([label, letters]) => ({ label, pic: (await draw({ letters })).picture })),
  );
  return dial("", frames, 2.6);
}

/** เส้นความเหมือนจริงของภาพนี้ กับระดับที่เลือกได้ */
async function levelFilm(): Promise<Made> {
  const d = await draw();
  const { stamps } = await tools();
  const at = LEVELS.map((l) => countFor(d.curve, l.id));
  const pics = at.map((n) => print(d.raw, stamps, n));
  const total = d.raw.length / 4;
  return {
    long: LEVELS.length * 2.6,
    draw: (x, w, h, t) => {
      const i = Math.floor(t / 2.6);
      const u = part(t - i * 2.6, 0, 0.8);
      const f = fit(w * 0.46, h - 40);
      x.drawImage(pics[i]!, f.x, f.y, f.w, f.h);
      const [x0, y0, wide, tall] = [w * 0.54, h - 90, w * 0.42, h * 0.55];
      x.strokeStyle = PALE;
      x.lineWidth = 2;
      x.strokeRect(x0, y0 - tall, wide, tall);
      x.strokeStyle = INK;
      x.lineWidth = 3;
      x.beginPath();
      d.curve.at.forEach((n, k) => x.lineTo(x0 + (wide * n) / total, y0 - tall * d.curve.like[k]!));
      x.stroke();
      const from = i ? at[i - 1]! : 0;
      const n = from + (at[i]! - from) * u;
      const like = likeAt(d.curve, n);
      x.fillStyle = RED;
      x.beginPath();
      x.arc(x0 + (wide * n) / total, y0 - tall * like, 9, 0, 7);
      x.fill();
      say(
        x,
        `${tr(LEVELS[i]!.name)} ${tr("เหมือน {n}%", { n: Math.round(like * 100) })}`,
        x0 + wide / 2,
        y0 - tall - 24,
        18,
        INK,
      );
      say(x, tr("พิมพ์ {n} ครั้ง", { n: Math.round(n).toLocaleString() }), x0 + wide / 2, y0 + 26, 16, SOFT);
      say(x, "แนวนอนคือจำนวนครั้ง แนวตั้งคือความเหมือน", x0 + wide / 2, y0 + 54, 13, SOFT, 400);
    },
  };
}

/** ย่อก่อนเทียบ ลายของตัวอักษรจะได้ไม่นับเป็นความผิด */
async function ssimFilm(): Promise<Made> {
  const [goal, d] = [await want(), await draw()];
  const tiny = (c: HTMLCanvasElement) => {
    const s = sheet(W / 5, c.height / (c.width / W) / 5);
    s.imageSmoothingQuality = "high";
    s.drawImage(c, 0, 0, s.canvas.width, s.canvas.height);
    return s.canvas;
  };
  const [a, b] = [tiny(goal), tiny(d.picture)];
  return {
    long: 9,
    draw: (x, w, h, t) => {
      const u = part(t, 1.2, 2.4);
      const f = fit((w - 24) / 2, h, 56);
      [
        [goal, a],
        [d.picture, b],
      ].forEach(([big, small], i) => {
        const px = i * (w / 2 + 6) + f.x;
        x.imageSmoothingEnabled = true;
        x.drawImage(big!, px, f.y, f.w, f.h);
        x.globalAlpha = u;
        x.imageSmoothingEnabled = false;
        x.drawImage(small!, px, f.y, f.w, f.h);
        x.globalAlpha = 1;
        if (t > 3) {
          const n = Math.floor((t - 3) * 12);
          const [cols, rows] = [Math.floor(a.width / 4) - 1, Math.floor(a.height / 4) - 1];
          const [cx, cy] = [n % cols, Math.floor(n / cols) % rows];
          x.strokeStyle = RED;
          x.lineWidth = 3;
          x.strokeRect(
            px + (cx * 4 * f.w) / a.width,
            f.y + (cy * 4 * f.h) / a.height,
            (8 * f.w) / a.width,
            (8 * f.h) / a.height,
          );
        }
      });
      x.imageSmoothingEnabled = true;
      say(x, t < 3 ? "ย่อทั้งสองภาพจนหนึ่งตัวอักษรเหลือสองจุด" : "เลื่อนกรอบเทียบทีละบริเวณ แล้วเฉลี่ยคะแนน", w / 2, h - 22, 18, INK);
    },
  };
}

async function worthFilm(): Promise<Made> {
  const d = await draw();
  const { stamps } = await tools();
  const total = d.raw.length / 4;
  const page = sheet(W * 2, 1080);
  let done = 0;
  return {
    long: 9,
    draw: (x, w, h, t) => {
      const n = Math.round(total * Math.min(1, t / 7.5) ** 2);
      if (n < done) {
        page.globalAlpha = 1;
        page.fillStyle = "#fff";
        page.fillRect(0, 0, page.canvas.width, page.canvas.height);
        done = 0;
      }
      for (; done < n; done++) stamp(page, stamps, d.raw, done);
      const f = fit(w, h, 70);
      x.drawImage(page.canvas, 0, 0, W * 2, page.canvas.height, f.x, f.y, f.w, f.h);
      // เกณฑ์ลดทีละ 18% จากครั้งที่ดีที่สุด
      const bar = 0.82 ** Math.floor((n / total) * 22);
      x.fillStyle = PALE;
      x.fillRect(w * 0.2, h - 58, w * 0.6, 10);
      x.fillStyle = RED;
      x.fillRect(w * 0.2, h - 58, w * 0.6 * bar, 10);
      say(
        x,
        tr("เกณฑ์ตอนนี้ {p}% ของครั้งที่ดีที่สุด พิมพ์แล้ว {n} ครั้ง", { p: Math.round(bar * 100), n: n.toLocaleString() }),
        w / 2,
        h - 24,
        17,
        INK,
      );
    },
  };
}

async function blankFilm(): Promise<Made> {
  const d = await draw();
  const goal = await want();
  return {
    long: 7,
    draw: (x, w, h, t) => {
      const f = fit(w, h, 44);
      const u = part(t, 1, 2.2) * (1 - part(t, 5.6, 6.6));
      x.drawImage(goal, f.x, f.y, f.w, f.h);
      x.globalAlpha = u;
      x.drawImage(d.picture, f.x, f.y, f.w, f.h);
      x.globalAlpha = 1;
      say(x, u > 0.5 ? "ที่ขาวจริงไม่มีหมึกสักจุด" : "บริเวณที่ไม่ขาดหมึกแล้ว ข้ามไปเลย", w / 2, h - 18, 18, INK);
    },
  };
}

export const STROKES: Slide[] = [
  {
    id: "stamps",
    title: "ตัวอักษรคือตราปั๊ม 94 อัน",
    text: ["ทุกตัวขนาดเท่ากันและตั้งตรง ต่างกันที่ปริมาณหมึกกับรูปทรง จุดกับขีดเหมาะกับที่สว่าง M กับ @ เหมาะกับที่มืด"],
    make: async () => ({ long: 9.4, draw: stampFilm(await old()) }),
  },
  {
    id: "try",
    title: "ลองวาง ให้คะแนน แล้วพิมพ์",
    text: [
      "แต่ละช่องลองเจ็ดจุด จุดละ 32 ตัว คะแนนคือภาพใกล้รูปขึ้นเท่าไหร่ถ้าพิมพ์ลงไป",
      "สองจุดที่ดีที่สุดถูกขยับทีละพิกเซลจนไม่มีทางไหนดีกว่าเดิม แล้วลองครบทุกตัวที่เปิดไว้อีกครั้ง",
    ],
    make: async () => {
      const w = await old();
      const s = search(w, 1500, [226, 194, 42, 42]);
      return { long: tryLong(s), draw: tryFilm(w, s) };
    },
  },
  {
    id: "layer",
    title: "พิมพ์ทับกันได้",
    text: [
      "หมึกทับกันแล้วเข้มขึ้น แต่เพิ่มได้เฉพาะส่วนที่ยังขาว จึงไม่มีวันเกินดำสนิท",
      "ลำดับก่อนหลังไม่มีผล ภาพสุดท้ายเหมือนกัน โปรแกรมจึงสลับลำดับพิมพ์ให้เหมือนคนได้",
    ],
    make: layerFilm,
  },
  {
    id: "tone",
    title: "เน้นแสงเงามากกว่าเส้น",
    text: [
      "คะแนนมีสองส่วน มองใกล้ดูว่าเส้นตรงที่ไหม มองไกลดูว่าแสงเงาถูกไหม แถบนี้แบ่งน้ำหนักระหว่างสองส่วน",
      "เงื่อนไข ตรงขอบให้น้ำหนักกับมองใกล้มากกว่าพื้นเรียบเสมอ",
    ],
    make: () => knob("tone", "เน้นแสงเงา"),
  },
  {
    id: "variety",
    title: "ความหลากหลายของตัวอักษร",
    text: ["ศูนย์คือเลือกตัวที่ดีที่สุดเสมอ มากขึ้นแล้วตัวที่รองลงมามีโอกาสถูกเลือกบ้าง ภาพใช้ตัวอักษรหลายแบบขึ้น"],
    make: () => knob("variety", "ความหลากหลาย"),
  },
  {
    id: "hand",
    title: "น้ำหนักมือที่เข้ากับภาพ",
    text: [
      "พิมพ์หนักขึ้น ภาพใกล้รูปขึ้นจนถึงจุดหนึ่ง แล้วเริ่มเข้มเกิน เส้นคะแนนจึงเป็นรูปโค้ง ยอดโค้งคำนวณได้ตรง ๆ ไม่ต้องลองทีละค่า",
      "เงื่อนไข เบากว่าที่ตั้งไว้ไม่ได้ และหนักเกินเต็มแรงไม่ได้ เลือกน้ำหนักพร้อมกับเลือกตัวอักษรในจังหวะเดียว",
    ],
    make: handFilm,
  },
  {
    id: "hand-photo",
    title: "สุ่ม เทียบกับเข้ากับภาพ",
    text: [
      "แบบสุ่มหนักเบา 75% ถึง 100% ไม่เกี่ยวกับภาพ แบบเข้ากับภาพ ส่วนสว่างใช้มือเบา โทนกลางจึงไล่เนียน",
      "อยากได้แบบเดิมเลือกสุ่มแบบคนพิมพ์ได้",
    ],
    make: async () =>
      wipe(
        { pic: (await draw({ hand: { mode: "random", light: 0.3 } })).picture, label: "สุ่มแบบคนพิมพ์" },
        { pic: (await draw()).picture, label: "เข้ากับภาพ" },
      ),
  },
  {
    id: "cap",
    title: "หนึ่งตัวใช้ได้ไม่เกินกี่ %",
    text: [
      "ปล่อยไว้โปรแกรมจะชอบ M กับ Q เพราะหมึกเยอะ ตั้งเพดานแล้วตัวที่ครบถูกพักไว้ จนสัดส่วนลดลงค่อยใช้ได้อีก",
      "เงื่อนไข ตัดภาพที่ครั้งไหนก็ไม่เกินเพดาน และถ้าเปิดไว้สี่ตัว แต่ละตัวต้องได้อย่างน้อย 25% โปรแกรมปรับให้เองและบอกบนจอ",
    ],
    make: capFilm,
  },
  {
    id: "letters",
    title: "เปิดปิดตัวอักษร หรือใช้ตัวเดียว",
    text: [
      "กดแป้นบนจอเปิดปิดทีละตัว มีชุดสำเร็จ ตัวหนังสือ ตัวใหญ่ ตัวเลข เครื่องหมาย หรือเลือกใช้ตัวเดียวทั้งภาพ",
      "เงื่อนไข ปิดตัวสุดท้ายไม่ได้ และตอนใช้ตัวเดียวเพดาน % ไม่มีผล",
    ],
    make: letterFilm,
  },
  {
    id: "thai",
    title: "วาดด้วยอักษรไทย",
    text: [
      "ไทยล้วนหรือไทยปนอังกฤษก็ได้ ตัวไทย 83 ตัวครบทั้งแป้นเกษมณี สระบนล่างกับวรรณยุกต์ใช้ลงรายละเอียดเล็ก ๆ ได้ดี",
      "พิมพ์ดีดไทยเคาะสระบนล่างกับวรรณยุกต์แล้วแคร่ไม่เลื่อน ใบคำสั่งพิมพ์จึงบอกว่าต้องกดคานเว้นวรรคตอนไหน",
    ],
    make: thaiFilm,
  },
  {
    id: "worth",
    title: "ครั้งที่คุ้มที่สุดมาก่อน",
    text: ["ทุกช่องแข่งกันทั้งแผ่น ใครคะแนนถึงเกณฑ์ได้พิมพ์ก่อน หมดแล้วลดเกณฑ์ลงทีละ 18%", "หยุดเมื่อไม่มีครั้งไหนคุ้มแล้ว หรือครบหนึ่งล้านครั้ง"],
    make: worthFilm,
  },
  {
    id: "blank",
    title: "ที่ขาวปล่อยขาว",
    text: [
      "บริเวณที่ไม่ขาดหมึกไม่ถูกคิดเลย พื้นขาวจึงสะอาด และวาดเร็วขึ้น",
      "รูปที่สว่างจนไม่มีอะไรให้พิมพ์ โปรแกรมบอกให้ลดความสว่าง ภาพเดิมไม่หาย",
    ],
    make: blankFilm,
  },
  {
    id: "ssim",
    title: "วัดความเหมือนเป็นตัวเลข",
    text: [
      "ย่อทั้งสองภาพก่อนเทียบ เหมือนถอยออกมาดู ไม่งั้นลายของตัวอักษรเองจะนับเป็นความผิด",
      "คะแนนโครงภาพ (SSIM) ดูทั้งความสว่าง ความต่าง และรูปทรงในแต่ละบริเวณ ขอบขาวของกระดาษไม่นับ เพราะเหมือนอยู่แล้ว",
    ],
    make: ssimFilm,
  },
  {
    id: "level",
    title: "ระดับความเหมือน",
    text: [
      "เหมือนเกินไปไม่อาร์ต ค่าตั้งต้นจึงเป็นเกือบเหมือน คือ 93% ของความเหมือนที่ภาพนั้นทำได้",
      "ภาพร่าง 60% พอเห็น 80% เปลี่ยนระดับได้ทันทีไม่ต้องวาดใหม่ เพราะครั้งสำคัญอยู่ต้นรายการแล้ว หรือเลื่อนแถบเองก็ได้",
    ],
    make: levelFilm,
  },
  {
    id: "seed",
    title: "seed",
    text: [
      "เลขเดิมกับค่าเดิมได้ภาพเดิมทุกตัวอักษร สุ่มใหม่ได้ตัวอักษรอีกชุดจากรูปเดิม",
      "ทุกครั้งที่วาดเก็บให้เอง 80 อันล่าสุด กดกลับไปได้ seed ของรูปอื่นกดไม่ได้จนกว่าจะเปิดรูปนั้น",
    ],
    make: async () =>
      dial(
        "seed",
        await Promise.all(
          [7, 8, 9].map(async (seed) => ({ pic: (await draw({ seed })).picture, label: String(seed) })),
        ),
        2,
      ),
  },
  {
    id: "setup",
    title: "จัดกระดาษหนึ่งครั้ง พิมพ์หลายตัว",
    text: ["เครื่องพิมพ์ดีดพิมพ์ได้เฉพาะจุดที่ลงช่องพอดี ตัวที่เยื้องเท่ากันจึงถูกรวมไว้พิมพ์ต่อกันในการจัดกระดาษรอบเดียว"],
    make: async () => ({ long: 10.2, draw: setupFilm(await old()) }),
  },
];
