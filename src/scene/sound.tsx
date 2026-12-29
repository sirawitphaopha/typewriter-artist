// เสียงทุกจังหวะของเครื่อง ตัวสร้างเสียงเป็นของ Platen (MIT) ดู src/vendor/platen/LICENSE.txt
import { TypewriterAudio } from "../vendor/platen/audio.js";
import type { BedAsk } from "../engine/bedworker";
import { BED_MAKERS, type OwnBed } from "./beds";
import { CLACK } from "./clack";
import { setClicks } from "./keyclick";

TypewriterAudio.use(CLACK);
/** ปั้นเสียงคลอในเธรดแยก หน้าจึงไม่ค้าง เปิดเธรดไม่ได้ค่อยปั้นตรงนี้ */
function bed(id: OwnBed, rate: number) {
  const w = new Worker(new URL("../engine/bedworker.tsx", import.meta.url), { type: "module" });
  return new Promise<Float32Array<ArrayBuffer>>((ok, fail) => {
    w.onmessage = (e: MessageEvent<Float32Array<ArrayBuffer>>) => ok(e.data);
    w.onerror = fail;
    w.postMessage({ id, rate } satisfies BedAsk);
  })
    .catch(() => BED_MAKERS[id](rate))
    .then((wave) => {
      w.terminate();
      const b = new AudioBuffer({ length: wave.length, sampleRate: rate });
      b.copyToChannel(wave, 0);
      return b;
    });
}
export const BEDS_OWN = {
  fire: (rate: number) => bed("fire", rate),
  clock: (rate: number) => bed("clock", rate),
};
TypewriterAudio.beds = BEDS_OWN;

export const BEDS = [
  { id: "", name: "ไม่มี" },
  { id: "rain", name: "ฝนตก" },
  { id: "fire", name: "เตาผิง" },
  { id: "clock", name: "นาฬิกา" },
  { id: "night", name: "กลางคืน" },
] as const;
export type BedId = (typeof BEDS)[number]["id"];
/** machine กับ level คือความดังของเครื่องกับเสียงคลอ clicks คือเสียงปุ่มบนเว็บ 0 ถึง 1 เปิดแยกจากเสียงเครื่อง */
export type Noise = { on: boolean; bed: BedId; machine: number; level: number; clicks: number };
export const QUIET: Noise = { on: false, bed: "", machine: 0.9, level: 0.5, clicks: 0.5 };

let audio: TypewriterAudio | null = null;
let now = QUIET;
let last = 0;

/** ตั้งค่าเสียง ตัวสร้างเสียงเริ่มทำงานตอนเปิดเสียงครั้งแรกเท่านั้น */
export function tune(n: Noise) {
  now = n;
  setClicks(n.clicks);
  if (!n.on && !audio) return;
  audio ??= new TypewriterAudio();
  void audio.unlock();
  audio.setMaster(n.on ? 0.9 : 0);
  audio.setMachine(n.machine);
  audio.setAmbienceLevel(n.level);
  audio.setAmbience(n.on && n.bed ? n.bed : null);
}

/** เรียกได้เฉพาะตอนเปิดเสียง */
const play = (f: (a: TypewriterAudio) => void) => {
  if (now.on && audio) f(audio);
};

/** เคาะหนึ่งตัว force 0 ถึง 1 เร็วเกินหูแยกได้ก็เล่นเท่าที่แยกได้ */
export function strike(char: string, force: number, shift: boolean) {
  play((a) => {
    const t = performance.now();
    if (t - last < 38) return;
    const slow = t - last > 90;
    last = t;
    if (shift && slow) a.shift(true, { intensity: 0.8 });
    // จังหวะคนไม่เท่ากันเป๊ะ เลื่อนไปนิดหน่อยทุกครั้ง
    a.key({
      char,
      intensity: 0.35 + force * 0.75,
      at: (shift && slow ? 0.03 : 0) + (slow ? Math.random() * 0.035 : 0),
    });
    if (shift && slow) a.shift(false, { intensity: 0.8, at: 0.12 });
  });
}
/** เลื่อนแคร่ไปข้างหน้า ช่องเดียวคือคานเว้นวรรค หลายช่องคือกดปลดแล้วเลื่อน */
export const skip = (cols: number) => play((a) => (cols <= 3 ? a.space() : a.carriageMove({ cols: Math.round(cols) })));
export const newline = (cols: number, lines: number, ring: boolean) =>
  play((a) => {
    if (ring) a.bell();
    a.carriageReturn({ cols: Math.round(cols), lines: Math.max(1, Math.round(lines)), at: ring ? 0.22 : 0 });
  });
/** แคร่ยกขึ้นหรือตกกลับ */
export const shift = (on: boolean) => play((a) => a.shift(on, { intensity: 0.8 }));
/** ถอยหลังหนึ่งช่องเพื่อพิมพ์ทับ */
export const backspace = () => play((a) => a.backspace());
/** หมุนลูกบิดเลื่อนกระดาษทีละนิด */
export const roll = (lines: number) => play((a) => a.knob({ clicks: Math.max(1, Math.round(lines * 2)) }));
export const paperIn = () => play((a) => a.paperIn());
export const paperOut = () => play((a) => a.paperOut());
export const bell = () => play((a) => a.bell());
