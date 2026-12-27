// เสียงเคาะ เว้นวรรค ถอยหลัง และปัดแคร่ ค่าทุกตัวหามาโดยให้ตัวฟัง (ear/listen.mjs) เป็นคนตัดสิน จนฟังออกว่าเป็นพิมพ์ดีดจริง
// ของเดิมหนักไปทางเสียงกลางกับทุ้ม ของจริงดังที่สุดช่วง 4,000 ถึง 16,000 Hz

/** ที่ที่เสียงต้องไปออก รูปแบบเดียวกับใน vendor/platen/audio.js */
type Out = { ctx: BaseAudioContext; bus: AudioNode };
type Press = { char?: string; intensity?: number; pan?: number; seed?: number };
/** หนึ่งเสียงกระทบ ซ่าสั้น ๆ รอบความถี่หนึ่ง at เริ่มเมื่อไหร่ fade จางเร็วแค่ไหน (วินาที) sharp ยิ่งมากยิ่งเป็นเสียงโน้ต raw คือซ่าดิบที่ปน */
type Knock = { at: number; loud: number; fade: number; hz: number; sharp: number; raw: number };

export function dice(seed: number) {
  let s = seed | 0;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0;
    return ((s ^ (s >>> 13)) >>> 0) / 4294967296;
  };
}

export function knock(out: Float32Array, rate: number, r: () => number, k: Knock) {
  const turn = (2 * Math.PI * Math.min(k.hz, rate * 0.45)) / rate;
  const wide = Math.sin(turn) / 2 / k.sharp;
  const [gain, a1, a2] = [wide / (1 + wide), (-2 * Math.cos(turn)) / (1 + wide), (1 - wide) / (1 + wide)];
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  const from = Math.floor(k.at * rate);
  const soon = rate / 4000; // ไม่ให้เริ่มดังปุบจนเป็นเสียงแตก
  for (let i = 0; i < k.fade * rate * 7 && from + i < out.length; i++) {
    const x = (r() * 2 - 1) * Math.exp(-i / rate / k.fade);
    const y = gain * (x - x2) - a1 * y1 - a2 * y2;
    [x2, x1, y2, y1] = [x1, x, y1, y];
    out[from + i]! += k.loud * (y * 3 + k.raw * x) * Math.min(1, i / soon);
  }
}
/** เสียงสะท้อนใกล้ ๆ จากโต๊ะกับผนัง */
function room(out: Float32Array, rate: number) {
  for (const [late, loud] of [
    [0.011, 0.2],
    [0.019, 0.14],
    [0.031, 0.1],
  ] as const) {
    const n = Math.floor(late * rate);
    for (let i = out.length - 1; i >= n; i--) out[i]! += out[i - n]! * loud;
  }
}

type Kind = "key" | "space" | "back";
function strike(rate: number, seed: number, kind: Kind) {
  const r = dice(seed);
  const out = new Float32Array(Math.floor(rate * 0.42));
  const near = () => 0.75 + r() * 0.5;
  const add = (at: number, loud: number, fade: number, hz: number, sharp: number, raw: number) =>
    knock(out, rate, r, { at, loud: loud * near(), fade, hz: hz * (0.93 + r() * 0.14), sharp, raw });
  add(0.003, 0.51, 0.004, 1800, 1, 0.1); // นิ้วแตะแป้น
  if (kind === "key")
    add(0.018 + r() * 0.006, 1.5, 0.0065, 7180, 0.4, 0.654); // ก้านตีกระดาษ
  else add(0.014 + r() * 0.005, kind === "space" ? 0.8 : 0.7, 0.0075, kind === "space" ? 3400 : 4600, 0.5, 0.45);
  add(0.018 + r() * 0.006, kind === "space" ? 0.62 : 0.47, 0.059, kind === "space" ? 230 : 296, 2, 0); // ตัวเครื่องสะท้าน
  add(0.045 + r() * 0.02, 0.7, 0.005, 5250, 7.3, 0.2); // เฟืองเลื่อนช่อง
  add(0.09 + r() * 0.05, 0.5, 0.0144, 678, 1.2, 0.1); // แป้นเด้งกลับ
  for (let i = 0; i < 5; i++) add(0.02 + r() * 0.12, 0.27 * r(), 0.004, 2500 + r() * 5000, 3, 0.1); // ชิ้นส่วนกระทบกัน
  room(out, rate);
  return out;
}

/** ปัดแคร่กลับ ฟันเฟืองครูดผ่านทีละซี่ เร่งขึ้นแล้วผ่อนลง จังหวะไม่เท่ากัน แล้วกระแทกกั้นหน้า */
function sweep(rate: number, seed: number, cols: number) {
  const r = dice(seed);
  const long = 0.2 + 0.007 * cols;
  const out = new Float32Array(Math.floor(rate * (long + 0.4)));
  knock(out, rate, r, { at: 0.004, loud: 0.7, fade: 0.009, hz: 1500, sharp: 0.8, raw: 0.2 });
  const teeth = Math.max(4, cols);
  for (let i = 0; i < teeth; i++) {
    const u = (i + 0.5 + (r() - 0.5) * 0.9) / teeth;
    const at = 0.03 + (long - 0.04) * (0.5 - Math.cos(Math.PI * u) / 2);
    const loud = (0.1 + 0.25 * r()) * (0.35 + Math.sin(Math.PI * u));
    knock(out, rate, r, { at, loud, fade: 0.003, hz: 3800 + r() * 3600, sharp: 2.5, raw: 0.25 });
  }
  knock(out, rate, r, { at: long, loud: 0.9, fade: 0.01, hz: 3200, sharp: 0.5, raw: 0.5 });
  knock(out, rate, r, { at: long + 0.002, loud: 1.1, fade: 0.05, hz: 210, sharp: 1.6, raw: 0 });
  knock(out, rate, r, { at: long + 0.035, loud: 0.4, fade: 0.006, hz: 5200, sharp: 4, raw: 0.2 });
  room(out, rate);
  return out;
}

const TAKES = 8;
const made = new Map<string, AudioBuffer>();
/** ปั้นครั้งแรกที่ใช้ แล้วเก็บไว้ ยอดเท่ากันทุกแบบ */
function buffer(g: Out, name: string, make: (rate: number) => Float32Array) {
  const rate = g.ctx.sampleRate;
  const key = `${name}|${rate}`;
  let b = made.get(key);
  if (!b) {
    const data = make(rate);
    const top = data.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6);
    b = new AudioBuffer({ length: data.length, sampleRate: rate });
    b.copyToChannel(
      data.map((v) => v / top),
      0,
    );
    made.set(key, b);
  }
  return b;
}
function sound(g: Out, b: AudioBuffer, when: number, loud: number, pan = 0) {
  const [s, gain, side] = [g.ctx.createBufferSource(), g.ctx.createGain(), g.ctx.createStereoPanner()];
  s.buffer = b;
  gain.gain.value = loud;
  side.pan.value = pan;
  s.connect(gain).connect(side).connect(g.bus);
  s.onended = () => side.disconnect();
  s.start(Math.max(when, g.ctx.currentTime));
}

let turn = 0;
/** สลับแบบไปเรื่อย ๆ ไม่ให้ตัวเดิมดังเหมือนกันสองครั้งติด */
const hit = (kind: Kind, loud: number) => (g: Out, when: number, o: Press) => {
  const take = (o.seed ?? (turn = (turn * 5 + 3) % 64)) % TAKES;
  const force = Math.min(1.2, o.intensity ?? 1);
  const b = buffer(g, `${kind}${take}`, (rate) => strike(rate, take * 977 + 13, kind));
  sound(g, b, when, loud * force ** 1.2, (o.pan ?? 0) * 0.2);
  return { strike: 0.02, escape: 0.05 };
};
export const CLACK = {
  key: hit("key", 0.52),
  space: hit("space", 0.4),
  backspace: hit("back", 0.36),
  carriageReturn(g: Out, when: number, o: { cols?: number; seed?: number }) {
    const cols = Math.min(160, Math.max(4, Math.round((o.cols ?? 40) / 8) * 8));
    const take = (o.seed ?? turn++) % 3;
    sound(
      g,
      buffer(g, `sweep${cols}|${take}`, (rate) => sweep(rate, cols * 31 + take, cols)),
      when,
      0.5,
      -0.1,
    );
    return { duration: 0.2 + 0.007 * cols };
  },
};
