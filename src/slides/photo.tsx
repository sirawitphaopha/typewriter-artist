// สไลด์เรื่องรูปกับกระดาษ ตั้งแต่เปิดรูปจนได้แผนที่ความเข้ม
import { t as tr } from "../lib/lang";
import { engine } from "../engine/client";
import { paperMm, PAPERS, place, sheetOf, WHOLE } from "../lib/paper";
import { blank, dab } from "../lib/brush";
import { seen } from "../lib/eye";
import { type Recipe, START } from "../lib/recipe";
import {
  dial,
  fit,
  H,
  INK,
  type Made,
  painted,
  PALE,
  part,
  photo,
  RED,
  say,
  sheet,
  sheetData,
  sized,
  SOFT,
  W,
  want,
  wipe,
} from "./kit";
import type { Slide } from "./list";

const SIZE = [
  { fine: 0.25, label: "ใหญ่มาก" },
  { fine: 0.5, label: "ใหญ่" },
  { fine: 1, label: "ปกติ" },
  { fine: 2, label: "เล็กมาก" },
];
/** ตัวเล็กสุดวาดนานหลายวินาที เริ่มเล่นจากขนาดที่เสร็จแล้วก่อน */
const sizeFilm = async (): Promise<Made> => {
  const pics = SIZE.map(async ({ fine, label }) => ({ pic: await sized(fine), label }));
  const film = (list: typeof pics) => Promise.all(list).then((frames) => dial("ขนาดตัวอักษร", frames, 2.2));
  return { ...(await film(pics.slice(0, -1))), more: film(pics) };
};

const toneFilm = async () => {
  const at = async (label: string, tone: Partial<Recipe["tone"]>) => ({
    label,
    pic: await want({ tone: { ...START.tone, ...tone } }),
  });
  return dial(
    "",
    await Promise.all([
      at("ยังไม่ปรับ", {}),
      at("ส่วนมืดและเงาจางลง", { dark: 1 }),
      at("ส่วนมืดและเงาเข้มขึ้น", { dark: 0 }),
      at("ส่วนกลางเข้มขึ้น", { mid: 0.1 }),
      at("ส่วนสว่างเข้มขึ้น", { light: 0 }),
    ]),
    1.9,
  );
};

/** ลากแปรงจริงบนท้องฟ้าทีละแถว ฟ้าจางลง ประภาคารไม่โดน */
async function spotFilm(): Promise<Made> {
  const rgba = sheetData(photo);
  const p = { rgba, see: seen(rgba), w: W, h: H, part: WHOLE };
  const paint = blank(p);
  const frames = [{ pic: await painted(new Uint8Array(paint)), label: "ก่อนระบาย" }];
  const r = W * 0.09;
  for (const y of [0.08, 0.22, 0.36, 0.5]) {
    const from = Math.floor(H * y) * W + 4;
    for (let turn = 0; turn < 3; turn++)
      dab(p, paint, [0, H * y], [W, H * y], from, { way: "up", r, force: 0.6, edge: true });
    frames.push({ pic: await painted(new Uint8Array(paint)), label: "ลากแปรงให้สว่างขึ้น" });
  }
  return dial("", frames, 1.5);
}

const knob = async (id: keyof typeof START.knobs, name: string, values = [0, 0.25, 0.5, 0.75, 1]): Promise<Made> =>
  dial(
    name,
    await Promise.all(values.map(async (v) => ({ pic: await want({ knobs: { [id]: v } }), label: `${v * 100}%` }))),
  );

/** สี่ทางที่รูปเข้ามาได้ */
const openPhoto = (): Made => ({
  long: 8,
  draw: (x, w, h, t) => {
    const ways = ["กดเลือกรูป", "ลากมาวาง", "Ctrl V วางรูปที่คัดลอก", "ไฟล์ที่เปิดไม่ได้ บอกเหตุผล"];
    const i = Math.floor(t / 2);
    const u = part(t - i * 2, 0.1, 1.1);
    const [pw, ph] = [w * 0.62, h * 0.62];
    const [px, py] = [(w - pw) / 2, 24];
    x.strokeStyle = i === 3 ? RED : INK;
    x.lineWidth = 2;
    x.setLineDash(i === 1 ? [10, 8] : []);
    x.strokeRect(px, py, pw, ph);
    x.setLineDash([]);
    const k = (ph * 0.8) / H;
    const from = [
      [w / 2, h + 40],
      [w + 80, py],
      [w / 2, py - 120],
      [w / 2, h + 40],
    ][i]!;
    const [cx, cy] = [w / 2 - (W * k) / 2, py + ph * 0.1];
    x.save();
    x.translate(from[0]! + (cx - from[0]!) * u, from[1]! + (cy - from[1]!) * u);
    if (i === 3) {
      x.fillStyle = PALE;
      x.fillRect(0, 0, W * k, H * k);
      say(x, "note.txt", (W * k) / 2, (H * k) / 2, 18, SOFT);
      if (u > 0.95) say(x, "ไม่ใช่ไฟล์รูป", (W * k) / 2, (H * k) / 2 + 28, 16, RED);
    } else x.drawImage(photo, 0, 0, W * k, H * k);
    x.restore();
    say(x, ways[i]!, w / 2, h - 40, 19, INK);
  },
});

const cropFilm = (): Made => ({
  long: 9,
  draw: (x, w, h, t) => {
    const s = sheetOf({ ...START.paper, id: "a5" }, { width: W, height: H });
    const full = t > 3;
    const crop = full
      ? {
          mode: "fill" as const,
          margin: 10 * (1 - part(t, 6.4, 7.6)),
          zoom: 1 + part(t, 3.6, 5.2) * 0.8,
          x: 0.5,
          y: 0.3,
        }
      : { mode: "fit" as const, margin: 10 + part(t, 0.6, 2.4) * 14, zoom: 1, x: 0.5, y: 0.5 };
    const at = place(s, crop, { width: W, height: H * 0.8 });
    const f = fit(w, h, 48, s.w, s.h);
    x.save();
    x.translate(f.x, f.y);
    x.scale(f.k, f.k);
    x.shadowColor = "rgb(0 0 0 / .25)";
    x.shadowBlur = 16;
    x.fillStyle = "#fff";
    x.fillRect(0, 0, s.w, s.h);
    x.shadowBlur = 0;
    x.beginPath();
    x.rect(...at.box);
    x.clip();
    x.drawImage(photo, 0, 0, W, H * 0.8, ...at.img);
    x.restore();
    const words = !full
      ? tr("เห็นรูปครบ เว้นขอบขาว {n} mm", { n: Math.round(crop.margin) })
      : t < 6.2
        ? tr("ครอปให้เต็มกรอบ ขยาย {n} เท่า", { n: crop.zoom.toFixed(1) })
        : tr("ขอบขาว {n} mm", { n: Math.round(crop.margin) });
    say(x, words, w / 2, h - 18, 18, INK);
  },
});

const paperFilm = (): Made => {
  const show = [
    ...PAPERS.filter((p) => p.id !== "custom" && p.id !== "photo").map((p) => ({
      id: p.id,
      name: p.name,
      turn: "tall" as const,
      cpi: 10 as const,
    })),
    { id: "a4" as const, name: "A4 แนวนอน", turn: "wide" as const, cpi: 10 as const },
    { id: "a4" as const, name: "A4 ตัวเล็ก 12 ตัวต่อนิ้ว", turn: "tall" as const, cpi: 12 as const },
  ];
  return {
    long: show.length * 1.6,
    draw: (x, w, h, t) => {
      const i = Math.floor(t / 1.6);
      const size = (n: number) => {
        const p = { ...START.paper, ...show[(n + show.length) % show.length]! };
        return { mm: paperMm(p), s: sheetOf(p), name: show[(n + show.length) % show.length]!.name };
      };
      const [a, b] = [size(i - 1), size(i)];
      const u = part(t - i * 1.6, 0, 0.5);
      const mm = [0, 1].map((k) => a.mm[k]! + (b.mm[k]! - a.mm[k]!) * u) as [number, number];
      const k = Math.min((w - 40) / 430, (h - 90) / 430);
      const [pw, ph] = [mm[0] * k, mm[1] * k];
      const [px, py] = [(w - pw) / 2, (h - 60 - ph) / 2];
      x.fillStyle = "#fff";
      x.strokeStyle = INK;
      x.lineWidth = 1.5;
      x.fillRect(px, py, pw, ph);
      x.strokeRect(px, py, pw, ph);
      // เส้นช่องพิมพ์จริง ทุกห้าช่อง
      x.strokeStyle = "rgb(195 34 43 / .25)";
      x.beginPath();
      const step = (25.4 / (b.name.includes("12") ? 12 : 10)) * 5 * k;
      for (let q = px + step; q < px + pw; q += step) {
        x.moveTo(q, py);
        x.lineTo(q, py + ph);
      }
      for (let q = py + (25.4 / 6) * 5 * k; q < py + ph; q += (25.4 / 6) * 5 * k) {
        x.moveTo(px, q);
        x.lineTo(px + pw, q);
      }
      x.stroke();
      const cols = Math.floor(b.s.w / 10);
      say(x, `${tr(b.name)} ${b.mm.map(Math.round).join(" × ")} mm`, w / 2, h - 42, 18, INK);
      say(
        x,
        tr("เรียงได้ {n} ตัว {lines} บรรทัด", { n: cols, lines: Math.floor(b.s.h / b.s.lineExact) }),
        w / 2,
        h - 16,
        15,
        SOFT,
        400,
      );
    },
  };
};

/** สองสีที่สว่างเท่ากัน แปลงสองแบบด้วยตัวแปลงจริง */
async function colorFilm(): Promise<Made> {
  const pairs = [
    ["#c83c3c", "#288e3c"],
    ["#3c5adc", "#964d28"],
  ];
  const strips = await Promise.all(
    pairs.map(async ([a, b]) => {
      const one = sheet(240, 120);
      one.fillStyle = a!;
      one.fillRect(0, 0, 120, 120);
      one.fillStyle = b!;
      one.fillRect(120, 0, 120, 120);
      const turn = async (split: number) => {
        const out = await engine.grey(sheetData(one.canvas), 240, [split, 0.5, 0.5, 0.5]);
        const s = sheet(240, 120);
        s.putImageData(new ImageData(new Uint8ClampedArray(out), 240), 0, 0);
        return s.canvas;
      };
      return [one.canvas, await turn(0), await turn(1)];
    }),
  );
  return {
    long: 9,
    draw: (x, w, h, t) => {
      const words = ["รูปสี", "แปลงตรง ๆ สองสีกลืนกัน", "ดูความต่างสี แยกออกจากกัน"];
      const i = Math.floor(t / 3);
      const u = part(t - i * 3, 0, 0.7);
      const size = Math.min(w * 0.8, (h - 80) * 0.95);
      strips.forEach((s, r) => {
        const y = 14 + r * (size / 2 + 12);
        for (const [n, a] of [
          [(i + 2) % 3, 1],
          [i, u],
        ] as const) {
          x.globalAlpha = a;
          x.drawImage(s[n]!, (w - size) / 2, y, size, size / 2);
        }
        x.globalAlpha = 1;
      });
      say(x, words[i]!, w / 2, h - 22, 19, i === 1 ? RED : INK);
    },
  };
}

async function leanFilm(): Promise<Made> {
  const frames = await Promise.all(
    (
      [
        ["ทุกสีปกติ", {}],
        ["สีแดงสว่างขึ้น 100%", { red: 1 }],
        ["สีแดงเข้มขึ้น 100%", { red: 0 }],
        ["สีเขียวสว่างขึ้น 100%", { green: 1 }],
        ["สีน้ำเงินสว่างขึ้น 100%", { blue: 1 }],
        ["สีน้ำเงินเข้มขึ้น 100%", { blue: 0 }],
      ] as const
    ).map(async ([label, c]) => ({
      label,
      pic: await want({ color: { split: 0, red: 0.5, green: 0.5, blue: 0.5, ...c } }),
    })),
  );
  return dial("", frames, 1.8);
}

/** ยืดช่วงมืดสว่างให้เต็ม */
const stretchFilm = (): Made => {
  const px = sheetData(photo);
  const bins = new Float32Array(64);
  for (let i = 0; i < px.length; i += 4)
    bins[Math.floor((0.299 * px[i]! + 0.587 * px[i + 1]! + 0.114 * px[i + 2]!) / 4)]!++;
  const most = Math.max(...bins);
  const total = bins.reduce((a, b) => a + b);
  const edge = (list: number[]) => {
    let seen = 0;
    return list.find((i) => (seen += bins[i]!) > total / 100) ?? 0;
  };
  const ids = [...bins.keys()];
  const [lo, hi] = [edge(ids), edge(ids.toReversed())];
  return {
    long: 7,
    draw: (x, w, h, t) => {
      const u = t < 5 ? part(t, 1.4, 3) : 1 - part(t, 6, 6.8);
      const [x0, wide, y] = [w * 0.08, w * 0.84, h - 92];
      const at = (i: number) => x0 + (wide * (i + ((i - lo) / (hi - lo)) * 63 * u - i * u)) / 63;
      ids.forEach((i) => {
        const tall = (bins[i]! / most) ** 0.6 * (h - 150);
        x.fillStyle = i < lo || i > hi ? RED : INK;
        x.fillRect(Math.min(x0 + wide, Math.max(x0, at(i))), y - tall, (wide / 64) * 0.8 * (1 + u * 0.1), tall);
      });
      const g = x.createLinearGradient(x0, 0, x0 + wide, 0);
      g.addColorStop(0, "#000");
      g.addColorStop(1, "#fff");
      x.fillStyle = g;
      x.fillRect(x0, y + 8, wide, 16);
      x.strokeStyle = PALE;
      x.strokeRect(x0, y + 8, wide, 16);
      say(x, "ยืดช่วงที่ใช้จริงให้เต็มจากดำถึงขาว", w / 2, h - 40, 18, INK);
      say(x, "ปลายข้างละ 1% ตัดทิ้ง ไม่ให้จุดเดียวลากทั้งภาพ", w / 2, h - 15, 15, SOFT, 400);
    },
  };
};

export const PHOTO: Slide[] = [
  {
    id: "open",
    title: "เปิดรูปได้สามทาง",
    text: [
      "กดเลือกรูป ลากไฟล์มาวาง หรือกด Ctrl V วางรูปที่คัดลอกไว้",
      "ไฟล์ที่ไม่ใช่รูปหรือไฟล์เสีย โปรแกรมบอกชื่อไฟล์กับเหตุผล ภาพที่ทำค้างไว้ไม่หาย",
    ],
    make: openPhoto,
  },
  {
    id: "crop",
    title: "ครอปรูป",
    text: [
      "เห็นรูปครบ รูปทั้งใบอยู่บนกระดาษและเว้นขอบขาว",
      "ครอปให้เต็มกรอบ รูปเต็มพื้นที่ ส่วนเกินถูกตัด ลากเลือกส่วนที่อยากได้ และขยายเข้าไปได้",
      "ขอบขาวตั้งได้ตั้งแต่ศูนย์ ศูนย์คือพิมพ์ถึงขอบกระดาษ",
    ],
    make: cropFilm,
  },
  {
    id: "paper",
    title: "กระดาษกับขนาดตัวอักษร",
    text: [
      "A5 A4 A3 จัตุรัส หรือกำหนดเองได้ 60 ถึง 600 mm แนวตั้งหรือนอนตามรูป ถ้าไม่อยากยึดกระดาษ เลือกตามสัดส่วนรูป ได้ภาพเต็มใบไม่มีขอบ",
      "ตัวอักษรขนาดเท่ากันทั้งแผ่น ปกติ 10 ตัวต่อนิ้ว เล็ก 12 ตัวต่อนิ้ว กระดาษใหญ่ขึ้นหรือตัวเล็กลง ภาพละเอียดขึ้น",
    ],
    make: paperFilm,
  },
  {
    id: "split",
    title: "แปลงเป็นขาวดำแบบดูความต่างสี",
    text: [
      "สูตรทั่วไปผสมแดง เขียว น้ำเงินด้วยเลขตายตัว สองสีที่สว่างเท่ากันจึงกลายเป็นเทาเดียวกัน",
      "ตรงนี้ดูคู่สีในรูปหลายพันคู่ วัดว่าตาเห็นต่างกันแค่ไหน แล้วลองส่วนผสม 231 แบบ เลือกแบบที่เทาต่างกันใกล้เคียงกับที่ตาเห็นที่สุด",
      "รูปที่เป็นขาวดำอยู่แล้วได้ผลเท่าเดิมทุกจุด และเลื่อนแถบไปซ้ายสุดเพื่อปิดได้",
    ],
    make: colorFilm,
  },
  {
    id: "split-photo",
    title: "ผลกับรูปจริง",
    text: ["รูปเดียวกัน แปลงตรง ๆ กับดูความต่างสี หน้าตั้งค่ามีภาพขาวดำให้เห็นทันทีที่เลื่อน ไม่ต้องวาดก่อน"],
    make: async () =>
      wipe(
        { pic: await want({ color: { split: 0, red: 0.5, green: 0.5, blue: 0.5 } }), label: "แปลงตรง ๆ" },
        { pic: await want(), label: "ดูความต่างสี" },
      ),
  },
  {
    id: "lean",
    title: "ปรับสีเอง",
    text: [
      "เลื่อนสีแดง เขียว หรือน้ำเงินไปทางขวา ส่วนที่เป็นสีนั้นสว่างขึ้น ไปทางซ้ายเข้มขึ้น",
      "ฉากหลังน้ำเงินเข้มดำเกินไป เลื่อนสีน้ำเงินไปทางขวาก็จางลง ผมดำกับสีเทาไม่เปลี่ยน และไม่มีขอบให้เห็น เพราะไม่ได้ตัดอะไรออก",
    ],
    make: leanFilm,
  },
  {
    id: "stretch",
    title: "ยืดความมืดสว่างให้เต็มช่วง",
    text: [
      "รูปหมอกหรือรูปซีดใช้แค่ช่วงกลาง โปรแกรมยืดให้เต็มก่อนวาด",
      "เงื่อนไข รูปที่แทบไม่มีความต่างยืดได้ไม่เกินสามเท่า ขาวล้วนต้องยังขาว ดำล้วนต้องยังดำ",
    ],
    make: stretchFilm,
  },
  {
    id: "tones",
    title: "ปรับโทนเอง ทีละช่วง",
    text: [
      "แยกปรับส่วนมืด ส่วนกลาง และส่วนสว่าง เงาดำเกินไปก็ทำให้จาง อยากได้เงามากขึ้นก็กดให้เข้ม",
      "เปิดจากหน้าครอปตอนเอารูปเข้า หรือปุ่มปรับสีและแสงเงาในแผงซ้าย ที่มืดกว่ายังมืดกว่าเสมอ ภาพจึงไม่กลับด้าน",
    ],
    make: toneFilm,
  },
  {
    id: "spot",
    title: "ระบายเองเฉพาะจุดด้วยแปรง",
    text: [
      "ลากแปรงบนรูปให้สว่างขึ้นหรือเข้มขึ้น ลากซ้ำแล้วแรงขึ้น เปิดระบายเฉพาะสีใกล้กันไว้ แปรงจะไม่เลยไปโดนของสีอื่น",
      "ย้อนได้ทีละขั้น รอยแปรงเก็บไปกับ seed กลับมาภาพเดิมได้",
    ],
    make: spotFilm,
  },
  {
    id: "size",
    title: "ตัวอักษรเล็กจิ๋วถึงใหญ่มาก",
    text: [
      "ตัวเล็กได้รายละเอียดเท่ารูปถ่าย ตัวใหญ่ได้ภาพที่เห็นตัวหนังสือก่อนเห็นรูป",
      "ขนาดปกติกับเล็กเท่านั้นที่มีในพิมพ์ดีดจริง ขนาดอื่นดูกับส่งออกได้ แต่ไม่ขึ้นบนเครื่องสามมิติ",
    ],
    make: sizeFilm,
  },
  {
    id: "bright",
    title: "ความสว่าง",
    text: ["มากขึ้นแล้วส่วนมืดน้อยลง ขาวสนิทกับดำสนิทอยู่ที่เดิม ขยับเฉพาะโทนกลาง"],
    make: () => knob("bright", "ความสว่าง"),
  },
  {
    id: "contrast",
    title: "ความต่างของมืดกับสว่าง",
    text: ["มากขึ้นแล้วโทนกลางหาย เหลือแต่ดำกับขาว น้อยลงแล้วทั้งภาพเป็นเทา"],
    make: () => knob("contrast", "ความต่าง"),
  },
  {
    id: "edges",
    title: "ความชัดของเส้น",
    text: ["เทียบแต่ละจุดกับรอบข้างสองระยะ ใกล้กับไกล จุดที่เข้มกว่ารอบข้างถูกเร่งให้เข้มขึ้นอีก เส้นจึงเด่นขึ้น"],
    make: () => knob("edges", "ความชัดของเส้น"),
  },
  {
    id: "local",
    title: "ดึงแสงเงาที่ซ่อนอยู่",
    text: ["ดึงแต่ละบริเวณเข้าหาค่ากลาง แล้วคืนความต่างเฉพาะที่ให้ชัดขึ้น เห็นรายละเอียดในเงามืดและในที่สว่างจัด"],
    make: () => knob("local", "ดึงแสงเงา"),
  },
  {
    id: "depth",
    title: "ความเข้มของส่วนมืด",
    text: ["กำหนดว่าที่มืดที่สุดเข้มได้แค่ไหน น้อยลงแล้วส่วนมืดยังเห็นเป็นตัวอักษร", "เงื่อนไข เลื่อนซ้ายสุดก็ยังเหลือ 35% ภาพจะได้ไม่หายไปทั้งใบ"],
    make: () => knob("depth", "ความเข้ม"),
  },
];
