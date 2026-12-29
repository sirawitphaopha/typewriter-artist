// สไลด์เรื่องไฟล์ที่ส่งออก และการล้างเพื่อเริ่มใหม่
import { t as tr } from "../lib/lang";
import { makeStamps } from "../lib/ink";
import { KINDS, NOTES } from "../lib/kinds";
import { bars, draw, fit, H, INK, type Made, PALE, part, photo, print, RED, say, SOFT, tools, W } from "./kit";
import type { Slide } from "./list";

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

/** ข้อดีข้อเสียทีละชนิด ข้อความชุดเดียวกับหน้าส่งออก ขนาดไฟล์วัดจากภาพจริงภาพเดียว */
const prosFilm = (): Made => {
  const each = 3;
  const lines = (
    x: CanvasRenderingContext2D,
    list: string[],
    mark: string,
    color: string,
    at: [number, number],
    wide: number,
    show: number,
  ) =>
    list.forEach((line, i) => {
      x.globalAlpha = part(show, 0.2 + i * 0.2, 0.6 + i * 0.2);
      x.textAlign = "left";
      x.textBaseline = "middle";
      x.font = "600 16px Sarabun, sans-serif";
      x.fillStyle = color;
      x.fillText(mark, at[0], at[1] + i * 27);
      x.fillStyle = INK;
      x.fillText(tr(line), at[0] + 20, at[1] + i * 27, wide - 20);
      x.globalAlpha = 1;
    });
  return {
    long: KINDS.length * each,
    draw: (x, w, h, t) => {
      const i = Math.min(KINDS.length - 1, Math.floor(t / each));
      const now = KINDS[i]!;
      const step = (w - 24) / KINDS.length;
      KINDS.forEach((k, n) => {
        const left = 12 + n * step;
        x.fillStyle = n === i ? RED : PALE;
        x.fillRect(left + 3, 8, step - 6, 34);
        x.textAlign = "center";
        x.textBaseline = "middle";
        x.font = '700 17px "Courier Prime", monospace';
        x.fillStyle = n === i ? "#fff" : INK;
        x.fillText(k.name, left + step / 2, 26);
      });
      const u = t - i * each;
      const half = w / 2 - 20;
      const { good, bad } = NOTES[now.id];
      say(x, "ข้อดี", w * 0.25, 66, 17, SOFT);
      say(x, "ข้อเสีย", w * 0.75, 66, 17, SOFT);
      lines(x, good, "✓", "#1c7a3d", [14, 98], half, u);
      lines(x, bad, "–", RED, [w / 2 + 8, 98], half, u);
      const top = 190;
      bars(
        x,
        [8, top, w - 16, h - top - 44],
        KINDS.map((k) => ({ name: k.name, v: k.mb, show: `${k.mb} MB`, hot: k === now })),
        i ? 2 : Math.min(2, t),
      );
      say(x, "ขนาดไฟล์ของภาพเดียวกัน 109,630 ครั้ง 16 ล้านพิกเซล", w / 2, h - 18, 15, SOFT);
    },
  };
};

/** ล้างแล้วว่าง กดเอากลับคืนแล้วทุกอย่างมาครบ */
async function clearFilm(): Promise<Made> {
  const [a, ...rest] = await Promise.all(
    [7, 8, 9].map(async (seed) => ({ seed, pic: (await draw({ seed })).picture })),
  );
  const seeds = [a!, ...rest];
  const key = (x: CanvasRenderingContext2D, name: string, cx: number, y: number, hot: boolean) => {
    x.fillStyle = hot ? RED : "#fbeff0";
    x.strokeStyle = RED;
    x.lineWidth = 1.5;
    x.beginPath();
    x.roundRect(cx - 105, y - 18, 210, 36, 3);
    x.fill();
    x.stroke();
    say(x, name, cx, y + 1, 16, hot ? "#fff" : INK);
  };
  return {
    long: 9,
    draw: (x, w, h, t) => {
      const gone = part(t, 1.6, 2.2) * (1 - part(t, 5.6, 6.2));
      x.globalAlpha = 1 - gone;
      const f = fit(w * 0.36, h, 150);
      x.drawImage(photo, w * 0.04, f.y + 26, f.w, f.h);
      x.drawImage(a!.pic, w * 0.42, f.y + 26, f.w, f.h);
      const small = (f.h - 60) / 3;
      seeds.forEach((s, i) => {
        const y = f.y + 26 + i * (small + 30);
        x.drawImage(s.pic, w * 0.83, y, (small * W) / H, small);
        say(x, `seed ${s.seed}`, w * 0.83 + (small * W) / H / 2, y + small + 14, 13, SOFT, 400);
      });
      x.globalAlpha = 1;
      say(x, gone > 0.5 ? "ล้างแล้ว เริ่มใหม่ได้เลย" : t < 2 ? "ก่อนล้าง" : "กลับมาครบทุกอย่าง", w / 2, 16, 17, INK);
      key(x, "ล้างทั้งหมด เริ่มใหม่", w * 0.3, h - 66, t > 1.2 && t < 1.8);
      if (t > 2 && t < 6) key(x, "เอากลับคืน", w * 0.7, h - 66, t > 5.2);
      say(x, "เอากลับคืนได้จนกว่าจะเปิดรูปใหม่หรือปิดเว็บ", w / 2, h - 20, 15, SOFT);
    },
  };
}

export const FILES: Slide[] = [
  {
    id: "export",
    title: "ส่งออกห้าชนิด",
    text: [
      "รูปภาพเลือกความละเอียดได้ถึง 100 ล้านพิกเซล ซูมแล้วเห็นตัวอักษรชัด พื้นหลังโล่งมีแต่หมึกก็ได้",
      "ทุกไฟล์มีวันที่ seed และค่าที่ใช้วาดติดไปด้วย อยากให้เห็นใต้ภาพก็เลือกได้",
    ],
    make: outFilm,
  },
  {
    id: "pros",
    title: "ข้อดีข้อเสียของไฟล์แต่ละชนิด",
    text: [
      "หน้าส่งออกบอกข้อดีข้อเสียของชนิดที่เลือกให้เห็นก่อนกด อยากได้รูปไปใช้ทั่วไปเลือก PNG หรือ JPEG อยากขยายใหญ่เท่าป้ายเลือก SVG",
      "เงื่อนไข เนื้อหมึกพิมพ์ดีดมีเฉพาะไฟล์รูป PNG JPEG และ WebP ส่วน SVG กับ HTML ได้แค่สีกับน้ำหนักมือ",
    ],
    make: prosFilm,
  },
  {
    id: "clear",
    title: "ล้างทั้งหมด แล้วเอากลับคืน",
    text: [
      "ปุ่มล้างทั้งหมดในแผงซ้ายเอารูป ภาพที่วาด ค่าที่ตั้ง seed แผ่นที่พิมพ์เอง และที่ติ๊กไว้ในใบคำสั่งออก กดครั้งเดียวไม่ถามก่อน สีกับภาษาอยู่ที่เดิม",
      "กดผิดไม่เป็นไร มีปุ่มเอากลับคืนด้านบน เงื่อนไข เปิดรูปใหม่หรือปิดเว็บแล้วเอากลับไม่ได้",
    ],
    make: clearFilm,
  },
];
