// เสียงคลอเตาผิงกับนาฬิกา วนต่อกันไม่มีรอยต่อ ค่าหามาแบบเดียวกับเสียงเคาะใน clack.tsx
// ปั้นหนึ่งเสียงใช้เวลาหลายร้อยมิลลิวินาที จึงเรียกในเธรดแยก (engine/bedworker.tsx)
import { dice, knock } from "./clack";

/** เสียงที่เลยท้ายไปต่อที่ต้น จะได้วนแล้วไม่สะดุด */
function loop(rate: number, seconds: number, tail: number, fill: (out: Float32Array, r: () => number) => void) {
  const n = Math.floor(rate * seconds);
  const long = new Float32Array(n + Math.floor(rate * tail));
  fill(long, dice(seconds * 31));
  for (let i = n; i < long.length; i++) long[i - n]! += long[i]!;
  const data = long.subarray(0, n);
  const top = data.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6);
  return data.map((v) => (v * 0.6) / top);
}

/** ไฟคุอยู่ข้างล่าง ฟืนแตกเป๊าะแป๊ะถี่ ๆ หนักเบาไม่เท่ากัน นาน ๆ ทีแตกดัง */
const fire = (rate: number) =>
  loop(rate, 24, 0.2, (out, r) => {
    const low = 1 - Math.exp((-2 * Math.PI * 104) / rate);
    const high = Math.exp((-2 * Math.PI * 800) / rate);
    let [a, b, h, last] = [0, 0, 0, 0];
    for (let i = 0; i < out.length; i++) {
      const n = r() * 2 - 1;
      a += (n - a) * low;
      b += (a - b) * low;
      h = high * (h + n - last);
      last = n;
      // เปลวไฟวูบขึ้นลงช้า ๆ ครบรอบพอดีกับความยาวที่วน
      const t = (2 * Math.PI * i) / rate / 24;
      const sway = 1 + 0.2 * Math.sin(t * 7) + 0.12 * Math.sin(t * 19);
      out[i] = (b * 0.77 + h * 0.08) * sway;
    }
    const wait = (often: number) => -Math.log(1 - r()) / often;
    for (let at = wait(20); at < 24; at += wait(20)) {
      const loud = 0.556 * r() ** 2.18;
      knock(out, rate, r, {
        at,
        loud,
        fade: 0.0066 * (0.6 + r()),
        hz: 4270 * (0.6 + r() * 0.9),
        sharp: 1.46,
        raw: 0.709,
      });
    }
    for (let at = wait(0.7); at < 24; at += wait(0.7))
      knock(out, rate, r, {
        at,
        loud: 0.33 * (0.4 + r() * 0.6),
        fade: 0.0086,
        hz: 2000 * (0.8 + r() * 0.5),
        sharp: 1,
        raw: 0.3,
      });
  });

/** ติ๊กกับต็อกสลับกัน ต็อกต่ำกว่าเล็กน้อย */
const clock = (rate: number) =>
  loop(rate, 20, 0.4, (out, r) => {
    for (let i = 0; i < 40; i++) {
      const [at, low] = [0.05 + i / 2, i % 2 ? 0.953 : 1];
      knock(out, rate, r, { at, loud: 0.82, fade: 0.0087, hz: 3320 * low, sharp: 8.55, raw: 0 });
      knock(out, rate, r, { at: at + 0.001, loud: 0.045, fade: 0.0465, hz: 618 * low, sharp: 2, raw: 0 });
    }
    let hum = 0;
    for (let i = 0; i < out.length; i++) {
      hum += (r() * 2 - 1 - hum) * 0.1;
      out[i]! += hum * 0.008;
    }
  });

/** ค่าดิบของเสียงหนึ่งรอบ ลำโพงเดียว */
export const BED_MAKERS = { fire, clock };
export type OwnBed = keyof typeof BED_MAKERS;
