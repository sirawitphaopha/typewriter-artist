// มือที่พิมพ์เอง รับทั้งแป้นคอมพิวเตอร์และเมาส์ แล้วสั่งเครื่องกับกระดาษ
import type { Desk } from "../lib/desk";
import { charOf, glyphOf } from "../lib/letters";
import { CELL } from "../lib/paper";
import { keyOf, KEYS } from "./keys";
import type { Move, Part } from "./pick";
import * as sound from "./sound";

/** type คือตัวอักษรหนึ่งตัว held คือกดค้างจนกว่าจะยกนิ้ว · nudge เป็นครึ่งช่องกับครึ่งบรรทัด · go เป็นสัดส่วนของแผ่น 0 ถึง 1 */
export type Act =
  | { do: "type"; c: string; held?: boolean }
  | { do: "space" | "enter" | "back" | "tab" | "lock" | "free" }
  | { do: "nudge"; dx: number; dy: number }
  | { do: "go"; x: number; y: number }
  | { do: "shift"; on: boolean }
  | { do: "gap"; lines: number }
  | { do: "lift"; c?: string };
/** jam สุดขอบขวา · end หมดกระดาษ */
export type Note = "" | "jam" | "end";

type Out = {
  /** มีตัวใหม่บนกระดาษกี่ตัว */
  print: (n: number) => void;
  key: (key: number, shift: boolean) => void;
  ring: () => void;
  lever: () => void;
  note: (n: Note) => void;
};

/** แป้นนี้กดด้วยเมาส์แล้วได้ตัวไหน แป้นที่ไม่มีตัวไทยใช้ตัวอังกฤษแทน */
export function charAt(key: number, high: boolean, thai: boolean) {
  const k = KEYS[key]!;
  const [low, up] = thai ? [k.thai[0] || k.low, k.thai[1] || k.high] : [k.low, k.high];
  return high ? up : low;
}

export class Hands {
  thai = false;
  lock = false;
  shift = false;
  /** แป้นที่นิ้วยังกดค้างอยู่ */
  held = new Set<number>();
  /** แป้นข้างเครื่องยุบอยู่เท่าไหร่ */
  taps = new Map<string, number>();
  private last = 0;

  constructor(
    readonly desk: Desk,
    private out: Out,
  ) {}

  /** ยกแคร่ค้างอยู่ไหม */
  get up() {
    return this.shift || this.lock;
  }

  act(a: Act) {
    const { desk, out } = this;
    if (a.do === "lift") return a.c ? void this.held.delete(keyOf(glyphOf(a.c)).key) : this.held.clear();
    if (a.do === "shift") return void (this.shift = a.on);
    if (a.do === "gap") return void (desk.gap = a.lines);
    out.note("");
    if (a.do === "type") return this.type(a.c, !!a.held);
    if (a.do === "space" || a.do === "tab") {
      this.taps.set(a.do, 1);
      const s = a.do === "tab" ? desk.tab() : desk.space();
      if (s.jam) return this.jam();
      sound.skip(a.do === "tab" ? 5 : 1);
      if (s.ring) this.bell();
    } else if (a.do === "enter") {
      const { cols, more } = desk.enter();
      out.lever();
      if (!more) return out.note("end");
      sound.newline(cols, desk.gap, false);
    } else if (a.do === "back") {
      this.taps.set("back", 1);
      if (desk.back()) sound.backspace();
    } else if (a.do === "lock") {
      this.lock = !this.lock;
      this.taps.set("lock", 1);
      sound.shift(this.lock);
    } else if (a.do === "free") {
      desk.loose = true;
      this.taps.set("free", 1);
      sound.backspace();
    } else if (a.do === "nudge") {
      if (desk.move((a.dx * CELL) / 2, (a.dy * desk.sheet.lineExact) / 2)) {
        if (a.dy) sound.roll(Math.abs(a.dy) / 2);
        else sound.skip(1);
      }
    } else if (a.do === "go") {
      const was = desk.x;
      desk.go(a.x * desk.sheet.w, a.y * desk.sheet.h);
      sound.skip(4 + Math.abs(desk.x - was) / CELL);
    }
    out.print(0);
  }

  private jam() {
    sound.backspace();
    this.out.note("jam");
  }
  private bell() {
    this.out.ring();
    sound.bell();
  }

  private type(c: string, held: boolean) {
    const glyph = glyphOf(c);
    if (glyph < 0) return;
    const { key, shift } = keyOf(glyph);
    if (held) this.held.add(key);
    // พิมพ์รัวแรงตกลงนิดหน่อย ไม่มีครั้งไหนหนักเท่ากันเป๊ะ
    const now = performance.now();
    const force = (now - this.last < 90 ? 205 : 232) + (Math.random() - 0.5) * 40;
    this.last = now;
    this.out.key(key, shift);
    // ช่องพิมพ์กว้างไม่พอให้วงกลมของสระอำที่ยื่นไปเกาะตัวหน้า จึงเคาะวงกลมแยกจากสระอา
    const parts = c === "ำ" ? [glyphOf("ํ"), glyphOf("า")] : [glyph];
    let s = { jam: false, ring: false };
    if (parts.length > 1 && this.desk.full) return this.jam();
    for (const g of parts) s = this.desk.strike(g, force);
    if (s.jam) return this.jam();
    sound.strike(charOf(glyph), force / 255, shift);
    this.out.print(1);
    if (s.ring) this.bell();
  }

  /** เมาส์ */
  mouse(m: Move) {
    if (m.do === "press") return this.press(m.part, m.right);
    if (m.do === "release") {
      this.act({ do: "lift" });
      this.shift = false;
    } else if (m.do === "roll") this.act({ do: "nudge", dx: 0, dy: m.up ? 1 : -1 });
    else if (m.do === "drag") {
      const cm = 10 * this.desk.sheet.perMm;
      this.desk.move(-m.dx * cm, 0);
      this.desk.move(0, -m.dy * cm);
      this.out.print(0);
    } else {
      const { x, y, tileH } = this.desk;
      this.desk.go(x + CELL / 2, y + tileH / 2);
      this.out.print(0);
    }
  }

  private press(part: Part, right: boolean) {
    if (part.id === "key") {
      // ปุ่มขวาหรือยกแคร่ค้างไว้ได้ตัวบน ถ้าทั้งสองอย่างก็กลับเป็นตัวล่าง
      this.act({ do: "type", c: charAt(part.key, right !== this.lock, this.thai), held: true });
    } else if (part.id === "paper") this.act({ do: "go", x: part.x, y: part.y });
    else if (part.id === "knob") this.act({ do: "nudge", dx: 0, dy: right ? -2 : 2 });
    else if (part.id === "return") this.act({ do: "enter" });
    else if (part.id === "shift" || part.id === "lock") this.act({ do: "lock" });
    else if (part.id !== "carriage") this.act({ do: part.id });
  }
}
