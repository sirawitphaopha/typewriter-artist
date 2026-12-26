// เวทีสามมิติ เครื่องพิมพ์ดีดกำลังพิมพ์รูปลงกระดาษทีละตัว
import * as T from "three";
import type { Glyphs } from "../lib/ink";
import { CELL, type Sheet } from "../lib/paper";
import { keyOf, KEYS } from "./keys";
import { buildMachine, type Machine, ROLL } from "./machine";
import { Print } from "./print";
import { makeSheet, type PaperMesh } from "./sheet";
import { bell, tick } from "./sound";
import { type Shot, View } from "./view";

export type Work = { raw: Uint16Array; order: Uint32Array; sheet: Sheet };
export type Colors = { ink: string; paper: string; body: string; screen: string };
/** แคร่กับกระดาษต้องเลื่อนไปเท่าไหร่ (เซนติเมตร) ครั้งที่ `at` จึงตรงก้านพิมพ์ และเป็นการจัดกระดาษรอบไหน */
function aimAt({ raw, order, sheet }: Work, at: number, g: Glyphs) {
  const i = (order[Math.min(at, order.length - 1)] ?? 0) * 4;
  const [px, py] = [raw[i] ?? 0, raw[i + 1] ?? 0];
  const cm = 10 * sheet.perMm;
  return {
    x: (sheet.w / 2 - px - g.tileW / 2) / cm,
    y: (py + g.tileH / 2) / cm,
    id: (py % sheet.line) * 100 + (px % CELL),
  };
}

export class Stage {
  speed = 500;
  playing = false;
  sound = false;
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
  private frame = 0;
  private last = performance.now();

  constructor(
    host: HTMLElement,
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
  paint(c: Colors) {
    this.colors = c;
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
    this.paper?.free();
    const [w, h] = [s.mm[0] / 10, s.mm[1] / 10];
    this.machine = buildMachine(w, this.colors.body);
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
    this.print.clear(this.colors.paper, this.colors.ink);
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
    const { x, y, id } = aimAt(this.work, this.at, this.glyphs);
    this.goalX = x;
    this.goalY = y;
    if (id !== this.setup) {
      this.setup = id;
      if (this.playing && this.speed <= 60) this.fuss = 1; // ดึงกระดาษออกมาจัดใหม่
    }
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
      if (this.sound && k === this.at - 1) tick((w.raw[i + 3] ?? 200) / 255);
    }
  }

  private step(dt: number) {
    const w = this.work;
    if (!w || !this.playing) return;
    if (this.fuss > 0) return;
    const fast = this.speed > 60;
    const near = Math.abs(this.goalX - this.x) < 0.12 && Math.abs(this.goalY - this.feed) < 0.12;
    if (!fast && !near) return; // พิมพ์ช้า รอให้แคร่มาถึงก่อนค่อยเคาะ
    this.due += dt * this.speed;
    const n = Math.min(Math.floor(this.due), w.order.length - this.at);
    if (n > 0) {
      this.due -= n;
      const row = this.goalY;
      this.type(n, true);
      this.aim();
      if (this.sound && !fast && this.goalY - row > 0.3) bell();
      this.onStep(this.at);
    }
    if (this.at >= w.order.length) {
      this.playing = false;
      this.due = 0;
      this.onStep(this.at);
    }
  }

  private pose(dt = 0) {
    const m = this.machine;
    if (!m) return;
    const pull = 1 - Math.exp(-dt * (this.speed > 60 ? 9 : 16));
    this.x += (this.goalX - this.x) * pull;
    this.feed += (this.goalY - this.feed) * pull;
    m.carriage.position.x = this.x;
    m.platen.rotation.x = -this.feed / ROLL;
    this.paper?.feed(this.feed);
    this.fuss = Math.max(0, this.fuss - dt * 2.2);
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
    m.ribbon.position.y = 9.95 + Math.min(1, peak * 1.5) * 1.05;
    m.shift(this.shift);
    this.shift = Math.max(0, this.shift - dt * 7);
    for (const s of m.spools) s.rotation.y = this.at * 0.01;
  }

  private get moving() {
    const off = Math.abs(this.goalX - this.x) + Math.abs(this.goalY - this.feed) > 0.002;
    return this.playing || off || this.fuss > 0 || this.shift > 0 || this.presses.some((p) => p > 0);
  }

  private loop = () => {
    this.frame = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (this.moving) {
      this.step(dt);
      this.pose(dt);
      this.view.dirty = true;
    }
    this.view.draw();
  };

  free() {
    cancelAnimationFrame(this.frame);
    this.paper?.free();
    this.print?.free();
    this.view.free();
  }
}
