// ภาพเคลื่อนไหวของแต่ละขั้น วาดจากข้อมูลจริงของตัววาด
import { t as tr } from "../lib/lang";
import { stamp } from "../lib/ink";
import { type Draw, ease, part, say } from "./anim";
import { char, H, INK, RED, type Search, sheet, W, type World, ZOOM } from "./data";

const fit = (w: number, h: number, iw = W, ih = H) => {
  const k = Math.min(w / iw, h / ih);
  return { k, x: (w - iw * k) / 2, y: (h - ih * k) / 2, w: iw * k, h: ih * k };
};

/** ขั้น 1 ม่านกวาดจากรูปสีไปเป็นแผนที่ความเข้ม */
export const mapFilm =
  (a: World): Draw =>
  (x, w, h, t) => {
    const f = fit(w, h);
    const p = t < 4 ? part(t, 0.8, 3.4) : 1 - part(t, 6.4, 7.8);
    const cut = f.w * p;
    x.imageSmoothingQuality = "high";
    x.drawImage(a.photo, f.x, f.y, f.w, f.h);
    if (cut > 1) x.drawImage(a.want, 0, 0, W * p, H, f.x, f.y, cut, f.h);
    if (p > 0 && p < 1) {
      x.fillStyle = RED;
      x.fillRect(f.x + cut - 1.5, f.y, 3, f.h);
    }
  };

/** ขั้น 2 ตัวอักษร 94 ตัว เรียงใหม่จากหมึกน้อยไปมาก */
export function stampFilm(a: World): Draw {
  const rank = a.mass
    .map((m, g) => [m, g] as const)
    .sort((p, q) => p[0] - q[0])
    .map(([, g]) => g);
  const place = new Map(rank.map((g, i) => [g, i]));
  return (x, w, h, t) => {
    const cols = w < 520 ? 12 : 19;
    const rows = Math.ceil(94 / cols);
    const [cw, ch] = [w / cols, (h - 34) / rows];
    const p = t < 5 ? part(t, 1, 3) : 1 - part(t, 7.6, 8.8);
    const size = Math.min(cw * 1.3, ch * 0.9);
    for (let g = 0; g < 94; g++) {
      const i = place.get(g)!;
      const late = ease(p * 1.6 - (i / 94) * 0.6);
      const at = (n: number) => [(n % cols) * cw + cw / 2, Math.floor(n / cols) * ch + ch / 2] as const;
      const [[x0, y0], [x1, y1]] = [at(g), at(i)];
      const [px, py] = [x0 + (x1 - x0) * late, y0 + (y1 - y0) * late - Math.sin(late * Math.PI) * 14];
      x.fillStyle = `rgba(23,23,26,${0.02 + 0.3 * (a.mass[g]! / a.mass[rank.at(-1)!]!) * late})`;
      x.fillRect(px - cw / 2 + 1, py - ch / 2 + 1, cw - 2, ch - 2);
      x.font = `400 ${size}px "Courier Prime", monospace`;
      x.textAlign = "center";
      x.textBaseline = "middle";
      x.fillStyle = INK;
      x.fillText(char(g), px, py + size * 0.05);
    }
    x.globalAlpha = p;
    x.font = "600 15px Sarabun, sans-serif";
    x.fillStyle = INK;
    x.textAlign = "left";
    x.fillText(tr("หมึกน้อย"), 4, h - 12);
    x.textAlign = "right";
    x.fillText(tr("หมึกมาก"), w - 4, h - 12);
    x.fillStyle = RED;
    x.fillRect(76, h - 14, Math.max(0, w - 152) * p, 3);
  };
}

/** ขั้น 3 ลองวาง ให้คะแนน ขยับ แล้วพิมพ์ */
export function tryFilm(a: World, s: Search): Draw {
  const [bx, by, bw, bh] = s.box;
  const Z = 12;
  const [goal, now] = [sheet(bw * Z, bh * Z), sheet(bw * Z, bh * Z)];
  goal.imageSmoothingEnabled = false;
  goal.drawImage(a.want, bx, by, bw, bh, 0, 0, bw * Z, bh * Z);
  now.scale(Z, Z);
  now.translate(-bx, -by);
  const paths = a.glyphs.paths.map((d) => new Path2D(d));
  now.fillStyle = INK;
  for (let i = 0; i < s.before; i++) {
    const [gx, gy] = [a.raw[i * 4]!, a.raw[i * 4 + 1]!];
    if (gx + 10 < bx || gy + 15 < by || gx > bx + bw || gy > by + bh) continue;
    now.save();
    now.translate(gx, gy);
    now.globalAlpha = a.raw[i * 4 + 3]! / 255;
    now.fill(paths[a.raw[i * 4 + 2]!]!);
    now.restore();
  }
  const each = 0.75;
  const probing = s.probes.length * each;
  const climbing = probing + s.climb.length * 0.55;
  const top = s.climb.at(-1)!.score;
  return (x, w, h, t) => {
    const gap = 16;
    const side = Math.min((w - gap) / 2, (h - 96) * (bw / bh));
    const k = side / bw;
    const [x0, x1] = [w / 2 - side - gap / 2, w / 2 + gap / 2];
    say(x, "ที่อยากได้", x0 + side / 2, 12, 15, INK);
    say(x, "บนกระดาษตอนนี้", x1 + side / 2, 12, 15, INK);
    const y0 = 28;
    x.drawImage(goal.canvas, x0, y0, side, bh * k);
    x.drawImage(now.canvas, x1, y0, side, bh * k);
    x.strokeStyle = INK;
    x.strokeRect(x0 + 0.5, y0 + 0.5, side - 1, bh * k - 1);
    x.strokeRect(x1 + 0.5, y0 + 0.5, side - 1, bh * k - 1);
    const probe = t < probing;
    const c = probe
      ? s.probes[Math.floor(t / each)]!
      : s.climb[Math.min(s.climb.length - 1, Math.floor((t - probing) / 0.55))]!;
    const hit = t >= climbing;
    for (const left of [x0, x1]) {
      x.save();
      x.translate(left + c.x * k, y0 + c.y * k);
      x.strokeStyle = RED;
      x.lineWidth = 2;
      if (!hit) x.strokeRect(0, 0, 10 * k, 15 * k);
      x.scale(k, k);
      x.fillStyle = hit ? INK : RED;
      x.globalAlpha = hit ? 0.92 : 0.85;
      if (left === x1 || !hit) x.fill(paths[c.g]!);
      x.restore();
    }
    const yb = y0 + bh * k + 26;
    const good = Math.max(0, c.score / top);
    const words = tr(hit ? "พิมพ์ {c} ลงตรงนี้" : probe ? "ลองวาง {c}" : "ขยับ {c} ทีละพิกเซล", { c: char(c.g) });
    say(x, words, w / 2, yb - 4, 18, hit ? RED : INK, 700);
    const [bar, left] = [side * 2 + gap, x0];
    x.fillStyle = "#e4e4e6";
    x.fillRect(left, yb + 14, bar, 12);
    x.fillStyle = c.score > 0 ? RED : "#8a8a90";
    x.fillRect(left, yb + 14, Math.max(4, bar * good), 12);
    say(
      x,
      tr(c.score > 0 ? "ภาพใกล้รูปจริงขึ้น {n} คะแนน" : "ภาพแย่ลง {n} คะแนน", { n: Math.abs(c.score).toFixed(1) }),
      w / 2,
      yb + 44,
      15,
      INK,
    );
  };
}
export const tryLong = (s: Search) => s.probes.length * 0.75 + s.climb.length * 0.55 + 2.2;

/** ขั้น 5 ช่องที่พิมพ์ได้ในการจัดกระดาษหนึ่งรอบ */
export function setupFilm(a: World): Draw {
  const groups = new Map<number, number[]>();
  const main = Math.floor(a.count * 0.3);
  for (let i = 0; i < a.count; i++) {
    const id = (i >= main ? 1000 : 0) + (a.raw[i * 4 + 1]! % 17) * 10 + (a.raw[i * 4]! % 10);
    (groups.get(id) ?? groups.set(id, []).get(id)!).push(i);
  }
  const list = [...groups.entries()].sort((p, q) => p[0] - q[0]).map(([, v]) => v);
  const show = [175, 235, 295].map(
    (i) =>
      list
        .map((v, n) => [n, v] as const)
        .slice(i, i + 40)
        .sort((p, q) => q[1].length - p[1].length)[0]!,
  );
  const backs = show.map(([n]) => {
    const s = sheet(W * ZOOM, H * ZOOM);
    for (const g of list.slice(0, n)) for (const i of g) stamp(s, a.stamps, a.raw, i);
    return s.canvas;
  });
  return (x, w, h, t) => {
    const f = fit(w, h - 34);
    const n = Math.min(2, Math.floor(t / 3.4));
    const u = t - n * 3.4;
    const [round, ids] = show[n]!;
    const first = ids[0]! * 4;
    const [ox, oy] = [a.raw[first]! % 10, a.raw[first + 1]! % 17];
    const slide = 1 - part(u, 0, 0.7);
    x.fillStyle = "#fff";
    x.fillRect(f.x, 0, f.w, f.h);
    x.globalAlpha = 0.3;
    x.drawImage(backs[n]!, f.x, 0, f.w, f.h);
    x.globalAlpha = 1;
    x.save();
    x.beginPath();
    x.rect(f.x, 0, f.w, f.h);
    x.clip();
    x.translate(f.x + (ox + slide * 7) * f.k, (oy + slide * 11) * f.k);
    x.strokeStyle = "rgba(195,34,43,.28)";
    x.lineWidth = 1;
    x.beginPath();
    for (let c = -2; c <= W / 10 + 1; c++) {
      x.moveTo(c * 10 * f.k, -40);
      x.lineTo(c * 10 * f.k, f.h + 40);
    }
    for (let r = -2; r <= H / 17 + 1; r++) {
      x.moveTo(-40, r * 17 * f.k);
      x.lineTo(f.w + 40, r * 17 * f.k);
    }
    x.stroke();
    x.restore();
    const upto = Math.floor(ids.length * Math.min(1, Math.max(0, (u - 0.8) / 1.9)));
    x.fillStyle = RED;
    x.font = `700 ${16.6 * f.k}px "Courier Prime", monospace`;
    x.textAlign = "left";
    x.textBaseline = "alphabetic";
    for (const i of ids.slice(0, upto))
      x.fillText(char(a.raw[i * 4 + 2]!), f.x + a.raw[i * 4]! * f.k, (a.raw[i * 4 + 1]! + 10.5) * f.k);
    say(x, tr("จัดกระดาษรอบที่ {n} พิมพ์ได้ {count} ตัว", { n: round + 1, count: ids.length }), w / 2, h - 12, 16, INK);
  };
}
