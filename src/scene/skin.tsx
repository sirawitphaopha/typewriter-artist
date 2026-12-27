// ผิวของเครื่องพิมพ์ดีด โลหะขัด สีเคลือบ ยาง และหน้าแป้น ลายทุกแบบสร้างจากโค้ด
import * as T from "three";
import { alone } from "../lib/letters";
import { KEYS } from "./keys";

export const SKINS = [
  "enamel",
  "cast",
  "steel",
  "nickel",
  "brass",
  "rubber",
  "ribbon",
  "label",
  "gold",
  "felt",
] as const;
export type SkinId = (typeof SKINS)[number];
export type Skin = Record<SkinId, T.MeshStandardMaterial>;

const SIZE = 512;
function paint(draw: (x: CanvasRenderingContext2D) => void, repeat: number) {
  const c = document.createElement("canvas");
  c.width = c.height = SIZE;
  const ctx = c.getContext("2d");
  if (ctx) draw(ctx);
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.setScalar(1 / repeat); // ลายหนึ่งผืนกว้างกี่เซนติเมตร
  t.anisotropy = 8;
  return t;
}

/** ตัวสุ่มที่ได้ลายเดิมทุกครั้ง */
function dice(seed: number) {
  let s = seed;
  return () => {
    s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9;
    return ((s ^ (s >>> 13)) >>> 0) / 4294967296;
  };
}

/** ฝุ่นกับรอยนิ้วมือจาง ๆ บนสีเคลือบ */
const smudges = () =>
  paint((x) => {
    const r = dice(5);
    x.fillStyle = "#8c8c8c";
    x.fillRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < 90; i++) {
      const [px, py, big] = [r() * SIZE, r() * SIZE, 20 + r() * 90];
      const g = x.createRadialGradient(px, py, 0, px, py, big);
      g.addColorStop(0, r() < 0.5 ? "rgb(190 190 190 / .2)" : "rgb(90 90 90 / .2)");
      g.addColorStop(1, "rgb(128 128 128 / 0)");
      x.fillStyle = g;
      x.fillRect(0, 0, SIZE, SIZE);
    }
    for (let i = 0; i < 1400; i++) {
      x.fillStyle = `rgb(225 225 225 / ${r() * 0.35})`;
      x.fillRect(r() * SIZE, r() * SIZE, 1 + r() * 1.5, 1);
    }
  }, 9);

/** รอยขัดโลหะเส้นละเอียดกับรอยขีดข่วน */
const brushed = () =>
  paint((x) => {
    const r = dice(9);
    x.fillStyle = "#909090";
    x.fillRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < 2600; i++) {
      const v = 95 + r() * 110;
      x.fillStyle = `rgb(${v} ${v} ${v} / .28)`;
      x.fillRect(r() * SIZE - 60, r() * SIZE, 40 + r() * 300, 0.6 + r());
    }
    x.lineWidth = 0.7;
    for (let i = 0; i < 60; i++) {
      x.strokeStyle = `rgb(235 235 235 / ${0.15 + r() * 0.3})`;
      x.beginPath();
      const [px, py, a] = [r() * SIZE, r() * SIZE, r() * 6.28];
      x.moveTo(px, py);
      x.lineTo(px + Math.cos(a) * 70 * r(), py + Math.sin(a) * 70 * r());
      x.stroke();
    }
  }, 5);

/** คราบบนโลหะที่ใช้มานาน `stains` คือสีของคราบ จางไปหาเข้ม เป็นตัวคูณกับสีโลหะ */
const aged = (seed: number, stains: string[], wide: number, specks = 420) =>
  paint((x) => {
    const r = dice(seed);
    x.fillStyle = "#e9e9e9";
    x.fillRect(0, 0, SIZE, SIZE);
    /** วาดซ้ำรอบขอบ ลายจะได้ต่อกันสนิทตอนปูซ้ำ */
    const everywhere = (px: number, py: number, f: (x: number, y: number) => void) => {
      for (const dx of [-SIZE, 0, SIZE]) for (const dy of [-SIZE, 0, SIZE]) f(px + dx, py + dy);
    };
    const spot = (px: number, py: number, big: number, color: string, a: number) =>
      everywhere(px, py, (cx, cy) => {
        if (cx + big < 0 || cy + big < 0 || cx - big > SIZE || cy - big > SIZE) return;
        const g = x.createRadialGradient(cx, cy, big * 0.15, cx, cy, big);
        g.addColorStop(0, `rgb(${color} / ${a})`);
        g.addColorStop(0.7, `rgb(${color} / ${a * 0.55})`);
        g.addColorStop(1, `rgb(${color} / 0)`);
        x.fillStyle = g;
        x.fillRect(cx - big, cy - big, big * 2, big * 2);
      });
    // ผิวหมองเป็นหย่อมใหญ่ แล้วคราบเล็กลงเข้มขึ้น
    for (let i = 0; i < 70; i++) spot(r() * SIZE, r() * SIZE, 30 + r() * 95, stains[0]!, 0.1 + r() * 0.16);
    for (let i = 0; i < 110; i++) spot(r() * SIZE, r() * SIZE, 6 + r() * 26, stains[1]!, 0.12 + r() * 0.25);
    for (let i = 0; i < specks; i++) spot(r() * SIZE, r() * SIZE, 1 + r() * 4, stains[2]!, 0.25 + r() * 0.5);
    // รอยที่ถูกเสียดสีจนเงา
    for (let i = 0; i < 26; i++) spot(r() * SIZE, r() * SIZE, 12 + r() * 40, "255 255 255", 0.25 + r() * 0.3);
    // รอยกลึงเส้นละเอียด
    for (let i = 0; i < 1500; i++) {
      const v = r() < 0.5 ? 255 : 60;
      x.fillStyle = `rgb(${v} ${v} ${v} / ${0.03 + r() * 0.09})`;
      x.fillRect(r() * SIZE - 90, r() * SIZE, 60 + r() * 420, 0.7 + r() * 0.9);
    }
  }, wide);

/** ความเงาไม่เท่ากันทั้งชิ้น รอยขัดกับคราบน้ำมันที่ลื่นเป็นมัน */
const oily = () =>
  paint((x) => {
    x.drawImage(brushed().image as HTMLCanvasElement, 0, 0);
    const r = dice(31);
    for (let i = 0; i < 60; i++) {
      const [px, py, big] = [r() * SIZE, r() * SIZE, 14 + r() * 70];
      const g = x.createRadialGradient(px, py, big * 0.3, px, py, big);
      g.addColorStop(0, r() < 0.45 ? "rgb(50 50 50 / .5)" : "rgb(220 220 220 / .38)");
      g.addColorStop(1, "rgb(128 128 128 / 0)");
      x.fillStyle = g;
      x.fillRect(px - big, py - big, big * 2, big * 2);
    }
  }, 5);

/** ผ้าหมึกทอ เส้นด้ายตั้งสลับนอน */
const weave = () =>
  paint((x) => {
    const r = dice(17);
    const n = SIZE / 64;
    for (let j = 0; j < 64; j++)
      for (let i = 0; i < 64; i++) {
        const v = ((i + j) % 2 ? 150 : 90) + r() * 50;
        x.fillStyle = `rgb(${v} ${v} ${v})`;
        x.fillRect(i * n, j * n, n, n);
      }
  }, 1.1);

/** เม็ดหยาบของเหล็กหล่อ ยาง และผ้า */
const grain = () =>
  paint((x) => {
    const r = dice(3);
    const d = x.createImageData(SIZE, SIZE);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = 110 + r() * 90;
      d.data.set([v, v, v, 255], i);
    }
    x.putImageData(d, 0, 0);
  }, 2.2);

const CELLS = 8;
const EXTRA = ["SHIFT", "LOCK", "←", "TAB", "MR"];
/** หน้าแป้นทุกแป้นในภาพเดียว เปิดตัวไทยไว้ก็มีตัวไทยอยู่ขวามือแบบแป้นสองภาษา ลำดับช่องตรงกับ blender/keys.py */
function labels(thai: boolean) {
  const c = document.createElement("canvas");
  c.width = c.height = 1536;
  const s = c.width / CELLS;
  const x = c.getContext("2d");
  const draw = () => {
    if (!x) return;
    x.fillStyle = "#f1e8d0";
    x.fillRect(0, 0, c.width, c.width);
    x.textAlign = "center";
    x.textBaseline = "middle";
    const put = (i: number, lines: string[], size: number) => {
      const [cx, cy] = [((i % CELLS) + 0.5) * s, (Math.floor(i / CELLS) + 0.5) * s];
      x.strokeStyle = "#2a2620";
      x.lineWidth = s * 0.018;
      x.beginPath();
      x.arc(cx, cy, s * 0.4, 0, 7);
      x.stroke();
      x.fillStyle = "#1d1a16";
      x.font = `600 ${s * size}px Georgia, serif`;
      lines.forEach((t, k) =>
        x.fillText(t, cx, cy + (lines.length === 1 ? s * 0.03 : (k - 0.5) * s * 0.36 + s * 0.02)),
      );
    };
    KEYS.forEach((k, i) => {
      const lines = /[a-z]/.test(k.low) ? [k.high] : [k.high, k.low];
      if (!thai) return put(i, lines, lines.length === 1 ? 0.46 : 0.33);
      put(i, [], 0);
      const [cx, cy] = [((i % CELLS) + 0.5) * s, (Math.floor(i / CELLS) + 0.5) * s];
      const side = (dx: number, font: string, both: string[], bold = false) =>
        both.forEach((c, row) => {
          const at = [cx + dx * s, cy + (row - (both.length - 1) / 2) * s * 0.34 + s * 0.02] as const;
          x.font = font;
          x.fillText(c, ...at);
          if (bold) x.strokeText(c, ...at);
        });
      side(-0.17, `600 ${s * 0.27}px Georgia, serif`, lines);
      // ฟอนต์พิมพ์ดีดไทยมีวงกลมรองสระกับวรรณยุกต์ เส้นบางจึงลงขอบเพิ่มให้อ่านออกจากไกล
      x.strokeStyle = "#1d1a16";
      x.lineWidth = s * 0.012;
      side(0.16, `${s * 0.3}px "Typed Thai"`, [k.thai[1], k.thai[0]].map(alone), true);
    });
    EXTRA.forEach((t, k) => put(KEYS.length + k, [t], t.length > 2 ? 0.2 : 0.34));
  };
  draw();
  const t = new T.CanvasTexture(c);
  t.flipY = false;
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  // ฟอนต์ไทยอาจยังโหลดไม่เสร็จตอนประกอบเครื่อง ได้แล้ววาดหน้าแป้นใหม่
  if (thai)
    void document.fonts.load('40px "Typed Thai"', "ก").then(() => {
      draw();
      t.needsUpdate = true;
    });
  return t;
}

export function makeSkin(color: string, thai: boolean): Skin {
  const [dust, lines, rough, oil] = [smudges(), brushed(), grain(), oily()];
  const metal = (hex: number, roughness: number, bump = 0.25, map: T.Texture | null = null) =>
    new T.MeshStandardMaterial({
      color: hex,
      map,
      metalness: 1,
      roughness,
      roughnessMap: map ? oil : lines,
      bumpMap: lines,
      bumpScale: bump,
      vertexColors: true,
    });
  const dull = (hex: number, roughness: number, bump: number) =>
    new T.MeshStandardMaterial({ color: hex, roughness, bumpMap: rough, bumpScale: bump, vertexColors: true });
  return {
    enamel: new T.MeshPhysicalMaterial({
      color,
      roughness: 0.62,
      roughnessMap: dust,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.09,
      vertexColors: true,
    }),
    cast: dull(0x1a1b1e, 0.62, 0.8),
    steel: metal(0xc6c8cc, 0.72, 0.9, aged(41, ["112 104 96", "84 70 56", "96 52 26"], 3.6)),
    nickel: metal(0xe4e2dc, 0.42, 0.2, aged(43, ["176 170 158", "132 122 104", "92 78 58"], 4.4)),
    brass: metal(0xdba953, 0.6, 0.7, aged(47, ["176 150 104", "128 112 76", "70 78 58"], 3.2, 120)),
    rubber: dull(0x18181a, 0.86, 0.5),
    ribbon: new T.MeshStandardMaterial({
      color: 0x121216,
      roughness: 0.95,
      bumpMap: weave(),
      bumpScale: 1.6,
      vertexColors: true,
    }),
    label: new T.MeshPhysicalMaterial({
      map: labels(thai),
      roughness: 0.5,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      vertexColors: true,
    }),
    gold: metal(0xd3a04a, 0.45, 0),
    felt: dull(0x24262a, 1, 1.4),
  };
}

/** ไม้บรรทัดหน้าลูกกลิ้ง หนึ่งขีดคือหนึ่งช่องพิมพ์ */
export function ruler(width: number): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 4096;
  c.height = 72;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#c9c5b8";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "#1c1b18";
    ctx.font = "600 34px Georgia, serif";
    ctx.textAlign = "center";
    const n = Math.floor(width / 0.254);
    for (let i = 0; i <= n; i++) {
      const x = (i / n) * c.width;
      ctx.fillRect(x - 1.2, 0, 2.4, i % 10 === 0 ? 30 : i % 5 === 0 ? 21 : 12);
      if (i % 10 === 0 && i > 0 && i < n) ctx.fillText(String(i), x, 64);
    }
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
