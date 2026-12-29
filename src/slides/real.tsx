// สไลด์เรื่องพิมพ์ตามกับเครื่องจริง สี่รอบกับใบคำสั่ง
import { t as tr } from "../lib/lang";
import { engine } from "../engine/client";
import { hours, makeGuide, passName, spaces, footOf } from "../lib/guide";
import { stamp } from "../lib/ink";
import { CELL } from "../lib/paper";
import { loadGlyphs } from "../ui/glyphs";
import { draw, fit, H, INK, type Made, PALE, part, RED, say, sheet, SHEET, SOFT, tools, W } from "./kit";
import type { Slide } from "./list";

const real = () => draw({ real: true, hand: { mode: "fit", light: 0.3 } });

/** สี่รอบซ้อนกันจนเป็นภาพ */
async function passFilm(): Promise<Made> {
  const d = await real();
  const { stamps } = await tools();
  const page = sheet(W * 2, H * 2);
  const steps = [0, 1, 2, 3].map((p) => {
    for (let i = 0; i < d.raw.length / 4; i++) {
      const hx = Math.round((d.raw[i * 4]! * 2) / CELL) % 2;
      const hy = Math.round((d.raw[i * 4 + 1]! * 2) / SHEET.lineExact) % 2;
      if (hy * 2 + hx === p) stamp(page, stamps, d.raw, i);
    }
    page.globalAlpha = 1;
    const c = sheet(W * 2, H * 2);
    c.drawImage(page.canvas, 0, 0);
    return c.canvas;
  });
  return {
    long: 10,
    draw: (x, w, h, t) => {
      const i = Math.floor(t / 2.5);
      const u = part(t - i * 2.5, 0.3, 1.4);
      const f = fit(w * 0.6, h, 44);
      if (i) x.drawImage(steps[i - 1]!, f.x, f.y, f.w, f.h);
      x.globalAlpha = u;
      x.drawImage(steps[i]!, f.x, f.y, f.w, f.h);
      x.globalAlpha = 1;
      // ตารางช่องพิมพ์ จุดคือที่ลงได้ของรอบนี้
      const k = (w * 0.34) / 40;
      const [gx, gy] = [w * 0.63, h * 0.2];
      x.strokeStyle = PALE;
      for (let c = 0; c <= 4; c++) x.strokeRect(gx + c * 10 * k - 0.5, gy, 0.5, 50 * k);
      for (let r = 0; r <= 3; r++) x.strokeRect(gx, gy + r * SHEET.lineExact * k, 40 * k, 0.5);
      for (let p = 0; p <= i; p++) {
        x.fillStyle = p === i ? RED : "#b9b9c0";
        for (let c = 0; c < 4; c++)
          for (let r = 0; r < 3; r++) {
            x.beginPath();
            const now = p === i ? u : 1;
            x.arc(
              gx + (c * 10 + 2 + (p % 2) * 5 * now) * k,
              gy + (r * SHEET.lineExact + 3 + (p > 1 ? 8.3 : 0) * now) * k,
              k * 1.1,
              0,
              7,
            );
            x.fill();
          }
      }
      say(x, `${tr("รอบที่ {n}", { n: i + 1 })} ${passName(i)}`, w / 2, h - 18, 18, INK);
    },
  };
}

/** สองภาพวางคู่ ซูมพร้อมกันให้เห็นว่าหยาบลงแค่ไหน */
async function besideFilm(): Promise<Made> {
  const [free, typed] = await Promise.all([draw(), real()]);
  const pics = [
    { d: free, name: "ภาพตอนนี้" },
    { d: typed, name: "ภาพที่จะได้จากการพิมพ์ตาม" },
  ];
  return {
    long: 9,
    draw: (x, w, h, t) => {
      const u = part(t, 1.4, 3.4) * (1 - part(t, 6.8, 8.4));
      const zoom = 1 + u * 1.8;
      pics.forEach(({ d, name }, i) => {
        const f = fit(w / 2 - 14, h, 92);
        const [left, top] = [f.x + 4 + i * (w / 2 + 6), f.y + 34];
        x.save();
        x.beginPath();
        x.rect(left, top, f.w, f.h);
        x.clip();
        const k = f.k * zoom;
        const [cx, cy] = [W / 2 + (W * 0.36 - W / 2) * u, H / 2 + (H * 0.5 - H / 2) * u];
        x.imageSmoothingQuality = "high";
        x.drawImage(d.picture, left + f.w / 2 - cx * k, top + f.h / 2 - cy * k, W * k, H * k);
        x.restore();
        x.strokeStyle = i ? RED : PALE;
        x.lineWidth = i ? 2 : 1;
        x.strokeRect(left, top, f.w, f.h);
        const mid = left + f.w / 2;
        x.font = "600 16px Sarabun, sans-serif";
        x.fillStyle = INK;
        x.textAlign = "center";
        x.textBaseline = "middle";
        x.fillText(tr(name), mid, 15, w / 2 - 16);
        say(x, tr("พิมพ์ {n} ครั้ง", { n: (d.raw.length / 4).toLocaleString() }), mid, h - 44, 14, SOFT, 400);
      });
      say(x, "ซูมข้างหนึ่ง อีกข้างซูมตาม", w / 2, h - 16, 16, INK);
    },
  };
}

async function guideFilm(): Promise<Made> {
  const d = await real();
  const order = await engine.order(d.raw.slice(), CELL, SHEET.lineExact, "real");
  const guide = makeGuide({
    raw: d.raw,
    order,
    sheet: SHEET,
    paper: { id: "custom", custom: [107, 137], turn: "auto", cpi: 10, long: 297 },
    title: tr("ประภาคาร"),
    foot: footOf((await loadGlyphs(null)).paths),
  });
  const lines = guide.passes[0]!.lines.slice(8, 14);
  return {
    long: lines.length * 1.5 + 1,
    draw: (x, w, h, t) => {
      const row = (h - 60) / lines.length;
      const now = Math.floor(t / 1.5);
      lines.forEach((l, i) => {
        const y = 10 + i * row;
        const done = i < now;
        x.globalAlpha = done ? 0.4 : 1;
        if (i === now) {
          x.strokeStyle = RED;
          x.lineWidth = 2;
          x.strokeRect(6, y, w - 12, row - 8);
        }
        x.strokeStyle = SOFT;
        x.lineWidth = 1.5;
        x.strokeRect(20, y + row / 2 - 13, 18, 18);
        if (done) say(x, "✓", 29, y + row / 2 - 3, 18, RED);
        x.textAlign = "left";
        x.fillStyle = INK;
        x.font = "700 15px Sarabun, sans-serif";
        x.fillText(tr("บรรทัด {n}", { n: l.row }), 52, y + row / 2 - 14);
        x.font = "400 13px Sarabun, sans-serif";
        x.fillStyle = SOFT;
        x.fillText(`${tr("หมุนลง {n}", { n: l.roll })} ${tr("เริ่มช่อง {n}", { n: l.col })}`, 52, y + row / 2 + 8);
        let px = 190;
        for (const k of l.tokens) {
          const s =
            k.t === "space"
              ? `${k.n} ${spaces(k.n)}`
              : k.t === "type"
                ? `${k.times > 1 ? `${k.times}× ` : ""}${k.s}`
                : k.hits.map((c) => c.c).join("⌫");
          x.font = k.t === "space" ? "600 13px Sarabun, sans-serif" : '700 19px "Courier Prime", monospace';
          const wide = x.measureText(s).width;
          if (px + wide > w - 24) {
            x.fillStyle = SOFT;
            x.fillText("…", px, y + row / 2 - 4);
            break;
          }
          x.fillStyle = k.t === "space" ? SOFT : k.t === "stack" ? RED : k.light ? "#9a9aa2" : INK;
          x.fillText(s, px, y + row / 2 - 4);
          px += wide + 14;
        }
        x.globalAlpha = 1;
      });
      say(
        x,
        tr("แดงคือพิมพ์ทับ จางคือเคาะเบา ทั้งใบ {n} บรรทัด ราว {time}", { n: guide.lines, time: hours(guide.minutes) }),
        w / 2,
        h - 18,
        16,
        INK,
      );
    },
  };
}

export const REAL: Slide[] = [
  {
    id: "real",
    title: "พิมพ์ตามได้จริง",
    text: [
      "คนขยับกระดาษทีละจุดไม่ไหว โหมดนี้จึงวางได้แค่สี่แบบ ปกติ เยื้องครึ่งช่อง เยื้องครึ่งบรรทัด และเยื้องทั้งขวาและลง",
      "เงื่อนไข ทับจุดเดิมได้ไม่เกินสองครั้ง และมีแค่หนักกับเบา เพราะมือคนคุมได้แค่นั้น ภาพหยาบลงแลกกับพิมพ์ได้จริง",
    ],
    make: passFilm,
  },
  {
    id: "beside",
    title: "เทียบก่อนเปิดใบคำสั่ง",
    text: [
      "ภาพที่วาดแบบอิสระพิมพ์ตามไม่ได้ กดใบคำสั่งแล้วโปรแกรมวาดแบบที่พิมพ์ตามได้ให้ดูคู่กันก่อน เลือกขนาดตัวอักษรของเครื่องที่จะใช้ได้",
      "พอใจแล้วกดใช้ภาพทางขวา ไม่เอาก็ใช้ภาพเดิมต่อ เงื่อนไข ภาพเดิมไม่หาย กลับไปได้จากรายการ seed",
    ],
    make: besideFilm,
  },
  {
    id: "guide",
    title: "ใบคำสั่งพิมพ์",
    text: [
      "บอกวิธีตั้งกระดาษ ตั้งกั้นหน้า แล้วไล่ทีละบรรทัด ตัวเดิมติดกันสี่ตัวขึ้นไปยุบเป็นจำนวน ตัวที่ทับบอกให้กดถอยหลัง",
      "ติ๊กบรรทัดที่พิมพ์แล้ว ปิดเว็บไปหลายวันก็กลับมาต่อที่เดิม หรือพิมพ์เป็น A4 กับ PDF ไปติ๊กด้วยปากกา รูปแบบมาจาก Platen",
    ],
    make: guideFilm,
  },
];
