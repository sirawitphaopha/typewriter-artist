// เสียงปุ่มบนเว็บแบบแป้นแมคคานิคอล กดลงมีเสียงคลิกแล้วกระแทกฐาน ปล่อยแล้วเด้งกลับ ปั้นเองทั้งหมด ไม่มีไฟล์เสียง
import { dice, knock } from "./clack";

type Part = "down" | "up";
/** big คือปุ่มใหญ่ เสียงทุ้มกว่าเหมือนคานเว้นวรรค */
type Size = "small" | "big";
const TAKES = 6;
/** at loud fade hz sharp raw ของแต่ละเสียงกระทบ หามาโดยให้ตัวฟังตัดสิน (ear/tune-keys.mjs) จนฟังออกว่าเป็นคีย์บอร์ดคอม */
type Hit = [at: number, loud: number, fade: number, hz: number, sharp: number, raw: number];
const HITS_OF: Record<Part, Hit[]> = {
  down: [
    [0.00115, 0.627, 0.0029, 9000, 0.35, 0.301], // แผ่นคลิกในสวิตช์
    [0.0129, 1.8, 0.00272, 3960, 0.524, 0.728], // ก้านกระแทกฐาน
    [0.026, 0.661, 0.03, 251, 1.87, 0.114], // ตัวถังรับแรง
    [0.03, 0.357, 0.00105, 2680, 5.04, 0.332], // สปริง
  ],
  up: [
    [0.00157, 0.111, 0.00254, 9000, 3.5, 0.552],
    [0.00763, 0.2, 0.00794, 1810, 0.727, 0.459], // ก้านเด้งชนฝาบน
    [0.00377, 0.141, 0.0149, 993, 1.77, 0.07],
  ],
};

export function press(rate: number, seed: number, part: Part, size: Size) {
  const r = dice(seed);
  const out = new Float32Array(Math.floor(rate * 0.16));
  const low = size === "big" ? 0.72 : 1;
  const add = (...[at, loud, fade, hz, sharp, raw]: Hit) =>
    knock(out, rate, r, {
      at: at * (0.9 + r() * 0.2),
      loud: loud * (0.8 + r() * 0.4),
      fade,
      hz: hz * low * (0.95 + r() * 0.1),
      sharp,
      raw,
    });
  for (const k of HITS_OF[part]) add(...k);
  const top = out.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6);
  const peak = part === "down" ? 1 : 0.5;
  return out.map((v) => (v / top) * peak);
}

let ctx: AudioContext | null = null;
let level = 0;
let turn = 0;
const made = new Map<string, AudioBuffer>();
/** เล่นไปแล้วกี่ครั้ง ไว้ให้ตัวตรวจดู */
export const played = { down: 0, up: 0 };

function play(part: Part, size: Size, x: number) {
  if (level <= 0) return;
  played[part]++;
  ctx ??= new AudioContext({ latencyHint: "interactive" });
  if (ctx.state === "suspended") void ctx.resume();
  const take = (turn = (turn * 5 + 1) % 64) % TAKES;
  const key = `${part}${size}${take}`;
  let b = made.get(key);
  if (!b) {
    const data = press(ctx.sampleRate, take * 613 + 7, part, size);
    b = new AudioBuffer({ length: data.length, sampleRate: ctx.sampleRate });
    b.copyToChannel(data, 0);
    made.set(key, b);
  }
  const [s, gain, side] = [ctx.createBufferSource(), ctx.createGain(), ctx.createStereoPanner()];
  s.buffer = b;
  gain.gain.value = level * 0.6;
  side.pan.value = (x / innerWidth - 0.5) * 0.5;
  s.connect(gain).connect(side).connect(ctx.destination);
  s.onended = () => side.disconnect();
  s.start();
}

const HITS = "button, a[href], summary, select, input[type=color], input[type=checkbox]";
const hitOf = (e: Event) => {
  const el = e.target instanceof Element ? e.target.closest<HTMLElement>(HITS) : null;
  return el?.matches(":disabled") ? null : el;
};
const sizeOf = (el: HTMLElement): Size => (el.matches(".btn-main") || el.offsetWidth > 240 ? "big" : "small");
const middle = (el: HTMLElement) => {
  const b = el.getBoundingClientRect();
  return (b.left + b.right) / 2;
};

/** ความดังของเสียงปุ่ม 0 คือปิด */
export const setClicks = (v: number) => {
  level = v;
};
/** ฟังการกดปุ่มทั้งหน้า ทั้งเมาส์ นิ้ว และแป้นพิมพ์ ปล่อยนอกปุ่มก็ยังมีเสียงเด้งกลับ */
export function listenClicks() {
  let held: HTMLElement | null = null;
  const down = (e: PointerEvent) => {
    held = e.button === 0 ? hitOf(e) : null;
    if (held) play("down", sizeOf(held), middle(held));
  };
  const up = () => {
    if (held) play("up", sizeOf(held), middle(held));
    held = null;
  };
  const key = (e: KeyboardEvent) => {
    const el = hitOf(e);
    if (el && !e.repeat && (e.key === "Enter" || e.key === " "))
      play(e.type === "keydown" ? "down" : "up", sizeOf(el), middle(el));
  };
  document.addEventListener("pointerdown", down, true);
  document.addEventListener("pointerup", up, true);
  document.addEventListener("pointercancel", up, true);
  document.addEventListener("keydown", key, true);
  document.addEventListener("keyup", key, true);
  return () => {
    document.removeEventListener("pointerdown", down, true);
    document.removeEventListener("pointerup", up, true);
    document.removeEventListener("pointercancel", up, true);
    document.removeEventListener("keydown", key, true);
    document.removeEventListener("keyup", key, true);
  };
}
