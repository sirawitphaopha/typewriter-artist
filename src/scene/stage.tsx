// เวทีสามมิติ เครื่องพิมพ์ดีดกำลังพิมพ์รูปลงกระดาษทีละตัว
import * as T from "three";
import type { Glyphs } from "../lib/ink";
import type { Moulds } from "../lib/inkmaker";
import { charOf, LATIN } from "../lib/letters";
import { CELL, type Sheet } from "../lib/paper";
import { keyOf, KEYS } from "./keys";
import { buildMachine, type Machine } from "./machine";
import type { Model } from "./model";
import { Print } from "./print";
import { makeSheet, type PaperMesh } from "./sheet";
import * as sound from "./sound";
import { type Shot, View } from "./view";

export type Work = { raw: Uint16Array; order: Uint32Array; sheet: Sheet; real?: boolean };
export type Colors = { ink: string; paper: string; body: string; screen: string };
/** แคร่กับกระดาษต้องเลื่อนไปเท่าไหร่ (เซนติเมตร) ครั้งที่ `at` จึงตรงก้านพิมพ์ และเป็นการจัดกระดาษรอบไหน */
function aimAt({ raw, order, sheet, real }: Work, at: number, g: Glyphs) {
  const i = (order[Math.min(at, order.length - 1)] ?? 0) * 4;
  const [px, py] = [raw[i] ?? 0, raw[i + 1] ?? 0];
  const cm = 10 * sheet.perMm;
  return {
    x: (sheet.w / 2 - px - g.tileW / 2) / cm,
    y: (py + g.tileH / 2) / cm,
    /** ช่องกับบรรทัด ใช้เลือกเสียงตอนเลื่อน */
    col: px / CELL,
    row: py / sheet.lineExact,
    id: (real ? (Math.round((py * 2) / sheet.lineExact) % 2) * 10 : py % sheet.line) * 100 + (px % CELL),
  };
}

/** ช้ากว่านี้เห็นและได้ยินทุกจังหวะ เร็วกว่านี้พิมพ์ทีละหลายตัว */
const SLOW = 60;

export class Stage {
  speed = 500;
  playing = false;
  /** ให้คนอื่นเดินเวลาเอง ใช้ในสไลด์ */
  manual = false;
  /** พิมพ์ไปแล้วกี่ครั้ง */
  at = 0;
  onStep: (at: number) => void = () => {};

  private view: View;
  private machine: Machine | null = null;
  private paper: PaperMesh | null = null;
  private holder = new T.Group();
  private print: Print | null = null;
  private work: Work | null = null;
  private due = 0;
  private x = 0;
  private feed = 0;
  private setup = -1;
  private fuss = 0;
  private presses = new Float32Array(KEYS.length);
  private shift = 0;
  private moulds: Moulds | null = null;
  private space = 0;
  private back = 0;
  private ring = 0;
  private col = 0;
  private row = 0;
  private frame = 0;
  private last = performance.now();

  constructor(
    host: HTMLElement,
    private model: Model,
    private glyphs: Glyphs,
    private colors: Colors,
  ) {
    this.view = new View(host);
    this.paint(colors);
    this.loop();
  }

  look(shot: Shot) {
    this.view.look(shot, this.work?.sheet.mm);
  }

  /** เปลี่ยนสี ภาพที่พิมพ์ไปแล้วถูกพิมพ์ใหม่ด้วยสีใหม่ */
  paint(c: Colors, moulds: Moulds | null = null) {
    this.colors = c;
    this.moulds = moulds;
    this.view.scene.background = new T.Color(c.screen);
    this.machine?.setColor(c.body);
    this.redraw();
  }

  load(work: Work) {
    const same = this.work && this.work.sheet.mm.join() === work.sheet.mm.join() && this.work.sheet.w === work.sheet.w;
    this.work = work;
    if (!same) this.rebuild(work.sheet);
    this.at = Math.min(this.at, work.order.length);
    this.redraw();
    this.aim();
    this.x = this.goalX;
    this.feed = this.goalY;
    this.pose();
  }

  private rebuild(s: Sheet) {
    if (this.machine) this.view.drop(this.machine.root);
    this.machine?.free();
    this.paper?.free();
    const [w, h] = [s.mm[0] / 10, s.mm[1] / 10];
    this.machine = buildMachine(this.model, w, this.colors.body, this.glyphs.paths.length > LATIN.length);
    this.view.scene.add(this.machine.root);
    this.print?.free();
    this.print = new Print(this.view.gl, this.glyphs, s);
    this.paper = makeSheet(w, h, this.print.target.texture);
    this.holder = new T.Group();
    this.holder.add(this.paper.mesh);
    this.machine.carriage.add(this.holder);
    this.look("whole");
  }

  private redraw() {
    if (!this.print || !this.work) return;
    this.print.clear(this.colors.paper, this.colors.ink, this.moulds);
    this.print.add(this.work.raw, this.work.order, 0, this.at);
    this.view.dirty = true;
  }

  /** ไปที่ครั้งที่ `n` ย้อนกลับก็ได้ */
  seek(n: number) {
    const work = this.work;
    if (!work) return;
    const to = Math.max(0, Math.min(work.order.length, Math.round(n)));
    if (to < this.at) {
      this.at = to;
      this.redraw();
    } else this.type(to - this.at, false);
    this.aim();
    this.view.dirty = true;
    this.onStep(this.at);
  }

  private goalX = 0;
  private goalY = 0;

  /** เลื่อนแคร่กับกระดาษให้จุดที่จะพิมพ์มาอยู่ตรงก้านพิมพ์ */
  private aim() {
    if (!this.work) return;
    const { x, y, id, col, row } = aimAt(this.work, this.at, this.glyphs);
    const calm = this.playing && this.speed <= SLOW && this.at < this.work.order.length;
    const [dc, dr] = [col - this.col, row - this.row];
    this.goalX = x;
    this.goalY = y;
    [this.col, this.row] = [col, row];
    if (id !== this.setup) {
      this.setup = id;
      if (calm) {
        this.fuss = 1; // ดึงกระดาษออกมาจัดใหม่
        sound.paperIn();
      }
    } else if (calm && Math.abs(dr) > 0.4) {
      if (dc < -1) {
        this.back = 1; // ปัดแคร่ขึ้นบรรทัดใหม่
        const end = col - dc > this.work.sheet.w / CELL - 12;
        if (end) this.ring = 1;
        sound.newline(-dc, Math.abs(dr), end);
      } else sound.roll(Math.abs(dr));
    } else if (calm && dc > 1.4) {
      this.space = 1;
      sound.skip(dc - 1);
    } else if (calm && dc < 0.4) sound.backspace();
  }

  private type(n: number, live: boolean) {
    const w = this.work;
    if (!w || !this.print || n <= 0) return;
    this.print.add(w.raw, w.order, this.at, this.at + n);
    this.at += n;
    if (!live) return;
    // แป้นที่เห็นขยับมีไม่กี่แป้น ถึงจะพิมพ์ทีละหลายร้อยตัว
    for (let k = Math.max(0, this.at - Math.min(n, 5)); k < this.at; k++) {
      const i = (w.order[k] ?? 0) * 4;
      const { key, shift } = keyOf(w.raw[i + 2] ?? 0);
      this.presses[key] = 1;
      if (shift) this.shift = 1;
      if (k === this.at - 1) sound.strike(charOf(w.raw[i + 2] ?? 0), (w.raw[i + 3] ?? 200) / 255, shift);
    }
  }

  private step(dt: number) {
    const w = this.work;
    if (!w || !this.playing) return;
    if (this.fuss > 0) return;
    const fast = this.speed > SLOW;
    const near = Math.abs(this.goalX - this.x) < 0.12 && Math.abs(this.goalY - this.feed) < 0.12;
    if (!fast && !near) return; // พิมพ์ช้า รอให้แคร่มาถึงก่อนค่อยเคาะ
    this.due += dt * this.speed;
    const n = Math.min(Math.floor(this.due), w.order.length - this.at);
    if (n > 0) {
      this.due -= n;
      if (this.at === 0 && !fast) sound.paperIn();
      this.type(n, true);
      this.aim();
      this.onStep(this.at);
    }
    if (this.at >= w.order.length) {
      this.playing = false;
      this.due = 0;
      this.ring = 1;
      sound.bell();
      sound.paperOut();
      this.onStep(this.at);
    }
  }

  private pose(dt = 0) {
    const m = this.machine;
    if (!m) return;
    const pull = 1 - Math.exp(-dt * (this.speed > SLOW ? 9 : 16));
    this.x += (this.goalX - this.x) * pull;
    this.feed += (this.goalY - this.feed) * pull;
    this.paper?.feed(this.feed);
    this.fuss = Math.max(0, this.fuss - dt * 1.1);
    const f = Math.sin(this.fuss * Math.PI);
    this.holder.position.set(Math.sin(this.fuss * Math.PI * 2) * 0.35, f * 1.5, f * 0.5);
    this.holder.rotation.z = Math.sin(this.fuss * Math.PI * 2) * 0.03;
    let peak = 0;
    for (let i = 0; i < this.presses.length; i++) {
      const p = this.presses[i] ?? 0;
      m.pose(i, Math.min(1, p * 1.6), Math.max(0, p * 1.5 - 0.5));
      peak = Math.max(peak, p);
      this.presses[i] = Math.max(0, p - dt * 9);
    }
    const { x, feed, shift, space, back, ring, at: typed } = this;
    m.move({ x, feed, peak, shift, space, back: Math.sin(back * Math.PI), ring, typed });
    this.shift = Math.max(0, shift - dt * 7);
    this.space = Math.max(0, space - dt * 6);
    this.back = Math.max(0, back - dt * 2.4);
    this.ring = Math.max(0, ring - dt * 4);
  }

  private get moving() {
    const off = Math.abs(this.goalX - this.x) + Math.abs(this.goalY - this.feed) > 0.002;
    return (
      this.playing ||
      off ||
      this.fuss + this.shift + this.space + this.back + this.ring > 0 ||
      this.presses.some((p) => p > 0)
    );
  }

  private loop = () => {
    this.frame = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (!this.manual) this.advance(dt);
  };

  /** เดินเวลาไป `dt` วินาทีแล้ววาดทันที */
  advance(dt: number) {
    if (this.moving) {
      this.step(dt);
      this.pose(dt);
      this.view.dirty = true;
    }
    this.view.draw();
  }

  free() {
    cancelAnimationFrame(this.frame);
    this.paper?.free();
    this.print?.free();
    this.machine?.free();
    this.view.free();
  }

  get pieces() {
    return this.machine?.pieces ?? 0;
  }
}
