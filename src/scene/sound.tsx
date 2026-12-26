// เสียงเคาะกับเสียงกระดิ่ง สร้างจากโค้ด ไม่ใช้ไฟล์เสียง
let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;
let last = 0;

function open() {
  ctx ??= new AudioContext();
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate / 10, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.012));
  }
  void ctx.resume();
  return { ctx, noise };
}

export function tick(force: number) {
  const { ctx, noise } = open();
  const now = ctx.currentTime;
  if (now - last < 0.035) return; // ถี่กว่านี้ฟังเป็นเสียงซ่า
  last = now;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.playbackRate.value = 0.8 + Math.random() * 0.4;
  const tone = ctx.createBiquadFilter();
  tone.type = "bandpass";
  tone.frequency.value = 1700 + Math.random() * 900;
  tone.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.value = 0.5 * force;
  src.connect(tone).connect(gain).connect(ctx.destination);
  src.start();
}

export function bell() {
  const { ctx } = open();
  const now = ctx.currentTime;
  for (const [f, v] of [
    [2093, 0.12],
    [4186, 0.05],
    [5588, 0.03],
  ] as const) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = f;
    g.gain.setValueAtTime(v, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
    o.connect(g).connect(ctx.destination);
    o.start(now);
    o.stop(now + 1.2);
  }
}
