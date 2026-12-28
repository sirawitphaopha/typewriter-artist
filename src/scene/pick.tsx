// เมาส์ชี้ชิ้นไหนของเครื่อง กดแป้น โยกคัน หมุนลูกบิด เลื่อนแคร่ ที่ว่างนอกเครื่องยังเป็นการหมุนกล้อง
import * as T from "three";
import { KEYS } from "./keys";

/** ชิ้นที่สั่งได้ด้วยเมาส์ */
export type Part =
  | { id: "key"; key: number }
  | { id: "space" | "shift" | "lock" | "back" | "tab" | "free" | "return" | "knob" }
  | { id: "paper"; x: number; y: number }
  | { id: "carriage" };
/** คลิกที่ชิ้น right คือปุ่มขวา · หมุนล้อเมาส์เหนือลูกบิด · ลากแคร่ dx dy เป็นเซนติเมตรบนเครื่อง */
export type Move =
  | { do: "press"; part: Part; right: boolean }
  | { do: "release" }
  | { do: "roll"; up: boolean }
  | { do: "drag"; dx: number; dy: number }
  | { do: "drop" };
/** lock คือค้างตัวบนอยู่ */
export type Hover = { part: Part; x: number; y: number; lock?: boolean } | null;

const SIDES: Record<string, Exclude<Part["id"], "key" | "paper" | "carriage">> = {
  space: "space",
  shift_l: "shift",
  shift_r: "shift",
  lock: "lock",
  back: "back",
  tab: "tab",
  free: "free",
  return: "return",
  turn_l: "knob",
  turn_r: "knob",
};
/** ชื่อชิ้นในโมเดลเป็นชิ้นไหนที่สั่งได้ */
export function partOf(name: string): Part | null {
  const key = /^key_(\d+)$/.exec(name);
  if (key && KEYS[Number(key[1])]) return { id: "key", key: Number(key[1]) };
  const side = SIDES[name];
  return side ? { id: side } : name === "carriage" ? { id: "carriage" } : null;
}

type Eyes = {
  /** มีอะไรอยู่ใต้เส้นสายตานี้ */
  find: (ray: T.Raycaster) => Part | null;
  camera: T.PerspectiveCamera;
  /** ปิดการหมุนกล้องระหว่างที่เมาส์จับเครื่องอยู่ */
  hold: (on: boolean) => void;
  /** จับเครื่องได้เลยไหม ไม่ได้ก็รอจนยกนิ้วโดยไม่ลาก จะได้หมุนกล้องได้ */
  ready: () => boolean;
  move: (m: Move) => void;
  hover: (h: Hover) => void;
};

const NEAR = [
  [0, 0],
  [0, 6],
  [0, -6],
  [6, 0],
  [-6, 0],
] as const;
const JITTER = 5; // ขยับไม่เกินนี้ยังนับว่ากดอยู่กับที่

export class Mouse {
  private ray = new T.Raycaster();
  private down: { x: number; y: number; part: Part; right: boolean; live: boolean; far: boolean } | null = null;
  private seen = 0;
  private last: { x: number; y: number; at: number; part: Part } | null = null;
  private stop = new AbortController();

  constructor(
    private el: HTMLElement,
    private eyes: Eyes,
  ) {
    const on = { capture: true, signal: this.stop.signal };
    el.addEventListener("pointerdown", this.press, on);
    el.addEventListener("pointermove", this.slide, on);
    el.addEventListener("pointerup", this.lift, on);
    el.addEventListener("pointercancel", this.lift, on);
    el.addEventListener("pointerleave", () => this.down || eyes.hover(null), on);
    el.addEventListener("wheel", this.wheel, { ...on, passive: false });
    el.addEventListener("contextmenu", (e) => e.preventDefault(), on);
  }

  /** พลาดไปไม่กี่พิกเซลก็ยังนับ คานเว้นวรรคกับคันโยกบางมาก */
  private at(e: MouseEvent) {
    const b = this.el.getBoundingClientRect();
    for (const [dx, dy] of NEAR) {
      const [x, y] = [e.clientX - b.left + dx, e.clientY - b.top + dy];
      this.ray.setFromCamera(new T.Vector2((x / b.width) * 2 - 1, 1 - (y / b.height) * 2), this.eyes.camera);
      const part = this.eyes.find(this.ray);
      if (part) return part;
    }
    return null;
  }

  /** กดซ้ำที่เดิมเร็ว ๆ แป้นยังไม่เด้งกลับ ถ้าหาใหม่จะโดนแป้นที่อยู่ข้างหลัง */
  private again(e: MouseEvent) {
    const l = this.last;
    const same = l && performance.now() - l.at < 400 && Math.hypot(e.clientX - l.x, e.clientY - l.y) <= 6;
    return same ? l.part : null;
  }

  private press = (e: PointerEvent) => {
    if (e.button !== 0 && e.button !== 2) return;
    const part = this.again(e) ?? this.at(e);
    if (!part) return;
    if (part.id === "key") this.last = { x: e.clientX, y: e.clientY, at: performance.now(), part };
    const right = e.button === 2;
    const live = this.eyes.ready();
    this.down = { x: e.clientX, y: e.clientY, part, right, live, far: false };
    if (!live) return;
    this.eyes.hold(true);
    this.el.setPointerCapture(e.pointerId);
    if (part.id !== "paper" && part.id !== "carriage") this.eyes.move({ do: "press", part, right });
  };

  private slide = (e: PointerEvent) => {
    const d = this.down;
    if (d) {
      const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
      if (!d.far && Math.hypot(dx, dy) <= JITTER) return;
      d.far = true;
      if (!d.live || (d.part.id !== "paper" && d.part.id !== "carriage")) return;
      const { camera } = this.eyes;
      const cm = (2 * camera.position.length() * Math.tan((camera.fov * Math.PI) / 360)) / this.el.clientHeight;
      this.eyes.move({ do: "drag", dx: dx * cm, dy: dy * cm });
      [d.x, d.y] = [e.clientX, e.clientY];
      return;
    }
    const now = performance.now();
    if (now - this.seen < 50 || e.buttons) return;
    this.seen = now;
    const part = this.at(e);
    this.el.style.cursor = !part ? "" : part.id === "carriage" ? "ew-resize" : "pointer";
    const b = this.el.getBoundingClientRect();
    this.eyes.hover(part && { part, x: e.clientX - b.left, y: e.clientY - b.top });
  };

  private lift = (e: PointerEvent) => {
    const d = this.down;
    if (!d) return;
    this.down = null;
    this.eyes.hold(false);
    const { part, right } = d;
    if (d.live && part.id !== "paper" && part.id !== "carriage") return this.eyes.move({ do: "release" });
    if (e.type === "pointercancel") return;
    if (!d.far) {
      this.eyes.move({ do: "press", part, right });
      this.eyes.move({ do: "release" });
    } else if (d.live) this.eyes.move({ do: "drop" });
  };

  private wheel = (e: WheelEvent) => {
    if (!this.eyes.ready() || this.at(e)?.id !== "knob") return;
    e.preventDefault();
    e.stopPropagation();
    this.eyes.move({ do: "roll", up: e.deltaY > 0 });
  };

  free() {
    this.stop.abort();
  }
}
