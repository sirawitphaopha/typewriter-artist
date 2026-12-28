// บันทึกเสียงทุกจังหวะเป็นไฟล์ให้ตัวฟัง (ear/listen.mjs) ฟังว่าเป็นเสียงอะไร เปิด ?ear=1 เสียงไม่ออกลำโพง
import { press } from "../scene/keyclick";
import "../scene/sound";
import { TypewriterAudio } from "../vendor/platen/audio.js";

type Event = { t: number; name: string; args: unknown[] };
const at = (t: number, name: string, ...args: unknown[]): Event => ({ t, name, args });
const hit = (t: number, char: string, force = 0.85) => at(t, "key", { char, intensity: 0.35 + force * 0.75 });

/** พิมพ์ต่อเนื่องแบบคนจริง จังหวะไม่เท่ากันเป๊ะ หนักเบาตามน้ำหนักมือ */
const typing = (seconds: number, rate: number) =>
  Array.from({ length: Math.floor(seconds * rate) }, (_, i) => {
    const t = 0.1 + i / rate + ((i * 7919) % 13) / 13 / rate / 2;
    return i % 9 === 8 ? at(t, "space", {}) : hit(t, "etaoinshrMQ@"[i % 12]!, 0.35 + ((i * 31) % 10) / 15);
  });
const often = (name: string, gap: number, ...args: unknown[]) =>
  [0, 1, 2, 3].map((i) => at(0.1 + i * gap, name, ...args));

const CLIPS: Record<string, { seconds: number; events: Event[]; bed?: string }> = {
  typing: { seconds: 5, events: typing(4.8, 7) },
  slow: { seconds: 5, events: typing(4.8, 3) },
  line: {
    seconds: 6,
    events: [...typing(2.6, 7), at(2.9, "bell", {}), at(3.2, "carriageReturn", { cols: 60, lines: 1 }), hit(4.8, "M")],
  },
  bell: { seconds: 4, events: [at(0.1, "bell", {}), at(2, "bell", {})] },
  return: { seconds: 5, events: often("carriageReturn", 1.2, { cols: 60, lines: 1 }) },
  knob: { seconds: 4, events: often("knob", 0.9, { clicks: 5 }) },
  paper: { seconds: 4, events: [at(0.1, "paperIn", {}), at(2, "paperOut", {})] },
  shift: { seconds: 3, events: often("shift", 0.7, true, { intensity: 0.8 }) },
  space: { seconds: 3, events: often("space", 0.5, {}) },
  backspace: { seconds: 3, events: often("backspace", 0.5, {}) },
  rain: { seconds: 6, events: [], bed: "rain" },
  fire: { seconds: 6, events: [], bed: "fire" },
  clock: { seconds: 6, events: [], bed: "clock" },
  night: { seconds: 6, events: [], bed: "night" },
};

export async function record() {
  const a = new TypewriterAudio();
  const done: string[] = [];
  for (const [name, { seconds, events, bed }] of Object.entries(CLIPS)) {
    const b = await a.renderOffline(events, seconds, {
      ambience: bed ?? null,
      ambienceLevel: 1,
      machine: 1,
      master: 1,
    });
    await fetch(`/api/devshot?name=ear-${name}.wav`, { method: "POST", body: wav(b) });
    done.push(name);
  }
  await a.ctx.close();
  Object.assign(window, { __ear: done });
  return done;
}

/** พิมพ์แป้นแมคคานิคอลต่อเนื่อง ไว้ให้ตัวฟังบอกว่าเป็นเสียงคีย์บอร์ดไหม */
export async function recordClicks(seconds = 5, rate = 48_000) {
  const b = new AudioBuffer({ length: seconds * rate, sampleRate: rate });
  const out = b.getChannelData(0);
  const put = (d: Float32Array, at: number) => d.forEach((v, i) => (out[Math.floor(at * rate) + i]! += v * 0.8));
  for (let i = 0, t = 0.1; t < seconds - 0.4; i++, t += 0.12 + ((i * 7919) % 13) / 130) {
    const size = i % 9 === 8 ? "big" : "small";
    put(press(rate, (i % 6) * 613 + 7, "down", size), t);
    put(press(rate, (i % 6) * 613 + 7, "up", size), t + 0.075 + ((i * 31) % 10) / 400);
  }
  await fetch("/api/devshot?name=ear-buttons.wav", { method: "POST", body: wav(b) });
}

/** ไฟล์เสียงช่องเดียว เลขทศนิยม ไม่บีบ */
function wav(b: AudioBuffer) {
  const [l, r] = [b.getChannelData(0), b.getChannelData(Math.min(1, b.numberOfChannels - 1))];
  const v = new DataView(new ArrayBuffer(44 + l.length * 4));
  const word = (i: number, s: string) => [...s].forEach((c, k) => v.setUint8(i + k, c.charCodeAt(0)));
  word(0, "RIFF");
  v.setUint32(4, 36 + l.length * 4, true);
  word(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 3, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, b.sampleRate, true);
  v.setUint32(28, b.sampleRate * 4, true);
  v.setUint16(32, 4, true);
  v.setUint16(34, 32, true);
  word(36, "data");
  v.setUint32(40, l.length * 4, true);
  l.forEach((s, i) => v.setFloat32(44 + i * 4, (s + r[i]!) / 2, true));
  return v.buffer;
}

/** แปลงเสียงจริงใน ear/real เป็นไฟล์แบบเดียวกัน ไว้ลองว่าตัวฟังรู้จักของจริงไหม */
export async function real(names: string[], seconds = 12) {
  const ctx = new OfflineAudioContext(1, 1, 48_000);
  for (const name of names) {
    const b = await ctx.decodeAudioData(await (await fetch(`/ear/real/${name}`)).arrayBuffer());
    const cut = new OfflineAudioContext(1, Math.floor(Math.min(seconds, b.duration) * b.sampleRate), b.sampleRate);
    const s = cut.createBufferSource();
    s.buffer = b;
    s.connect(cut.destination);
    s.start(0, Math.max(0, Math.min(2, b.duration - seconds)));
    const file = `ear-real-${name.replace(/\..*$/, "")}.wav`;
    await fetch(`/api/devshot?name=${file}`, { method: "POST", body: wav(await cut.startRendering()) });
  }
}
