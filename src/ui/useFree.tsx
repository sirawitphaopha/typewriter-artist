// โหมดพิมพ์เอง แผ่นที่พิมพ์ค้างไว้ และแป้นคอมพิวเตอร์ที่กดแล้วเครื่องพิมพ์ตาม
import { useCallback, useEffect, useRef, useState } from "react";
import { Desk, type Page } from "../lib/desk";
import type { Glyphs } from "../lib/ink";
import { onOther, read, write } from "../lib/keep";
import { glyphOf } from "../lib/letters";
import type { Sheet } from "../lib/paper";
import type { Act } from "../scene/hands";
import type { Move } from "../scene/pick";
import type { Stage } from "../scene/stage";
import { FIRST_FACE } from "../lib/faces";
import { loadGlyphs } from "./glyphs";

export type Free = { desk: Desk; glyphs: Glyphs };
/** คืนว่าเบราว์เซอร์เก็บได้ไหม */
export const keepPage = (f: Free) => write("desk", f.desk.page);
/** แผ่นที่อยู่ในเครื่องตอนนี้ ไว้เทียบว่าอีกแท็บเขียนทับหรือยัง */
export const pageNow = () => JSON.stringify(read<Page | null>("desk", null));
/** สั่งเครื่องทันทีที่พร้อม ใช้ตั้งแต่เคาะตัวแรกซึ่งเป็นตัวที่เปิดโหมดนี้ */
type First = { act: Act } | { move: Move };

const PLAIN: Record<string, Act> = {
  " ": { do: "space" },
  Enter: { do: "enter" },
  Backspace: { do: "back" },
  Tab: { do: "tab" },
  CapsLock: { do: "lock" },
  ArrowLeft: { do: "nudge", dx: -1, dy: 0 },
  ArrowRight: { do: "nudge", dx: 1, dy: 0 },
  ArrowUp: { do: "nudge", dx: 0, dy: -1 },
  ArrowDown: { do: "nudge", dx: 0, dy: 1 },
};
/** กดค้างแล้วทำซ้ำได้ ตัวอักษรไม่ซ้ำ เพราะพิมพ์ดีดกดค้างก็ได้ตัวเดียว */
const REPEATS = new Set([" ", "Backspace", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]);

/** able คือรับการเคาะได้ · built คือเครื่องประกอบเสร็จแล้ว เคาะมาก่อนหน้านั้นจดไว้ให้ */
export function useFree(
  stage: { current: Stage | null },
  able: boolean,
  built: boolean,
  sheet: Sheet,
  fail: (e: string) => void,
  /** เลิกพิมพ์เองแล้ว ไม่ว่าทางไหน */
  left: () => void,
) {
  const [free, setFree] = useState<Free | null>(null);
  /** ที่เคาะมาก่อนเครื่องพร้อม เรียงตามลำดับ */
  const line = useRef<First[]>([]);
  const kept = useRef<Free | null>(null);
  const opening = useRef(false);

  const open = useCallback(
    async (then?: First) => {
      if (!able) return;
      if (then) line.current.push(then);
      if (!built || opening.current) return;
      opening.current = true;
      try {
        const glyphs = await loadGlyphs(FIRST_FACE);
        const old = read<Page | null>("desk", null);
        kept.current ??= { glyphs, desk: old ? Desk.open(old, glyphs.tileH) : new Desk(sheet, glyphs.tileH) };
        setFree(kept.current);
        // เปิดด้วยคีย์บอร์ด ปุ่มยังถือโฟกัสอยู่ เว้นวรรคครั้งแรกจะไปกดปุ่มนั้นปิดโหมดนี้
        if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
      } catch (e) {
        line.current = [];
        fail(e instanceof Error ? e.message : String(e));
      } finally {
        opening.current = false;
      }
    },
    [able, built, sheet, fail],
  );
  // เคาะไว้ตั้งแต่เครื่องยังประกอบไม่เสร็จ พร้อมแล้วเริ่มเอง ไปหน้าอื่นก่อนก็ไม่เอาแล้ว
  useEffect(() => {
    if (!able) line.current = [];
    else if (built && line.current.length) void open();
  }, [able, built, open]);
  const close = useCallback(() => {
    left();
    setFree(null);
  }, [left]);
  // อีกแท็บพิมพ์ต่อบนแผ่นเดียวกัน เอาแผ่นล่าสุดมาวาง ไม่งั้นเคาะในแท็บนี้แล้วทับของอีกแท็บ
  useEffect(
    () =>
      onOther("desk", () => {
        const old = kept.current;
        if (!old) return; // ยังไม่เคยหยิบแผ่นมา เปิดเมื่อไหร่ได้แผ่นล่าสุดอยู่แล้ว
        const page = read<Page | null>("desk", null);
        kept.current = page && { ...old, desk: Desk.open(page, old.glyphs.tileH) };
        if (kept.current && !page?.gap) kept.current.desk.gap = old.desk.gap;
        setFree((on) => on && kept.current);
      }),
    [],
  );
  /** ทิ้งแผ่นเดิม ใส่แผ่นใหม่ขนาดตามที่ตั้งไว้ */
  const renew = useCallback(() => {
    if (!kept.current) return;
    const desk = new Desk(sheet, kept.current.glyphs.tileH);
    desk.gap = kept.current.desk.gap;
    kept.current = { ...kept.current, desk };
    write("desk", desk.page);
    setFree(kept.current);
  }, [sheet]);

  /** โฟกัสที่ปุ่มมาจากการคลิก ไม่ใช่เดินมาด้วยแป้น */
  const clicked = useRef(false);
  useEffect(() => {
    const point = () => (clicked.current = true);
    addEventListener("pointerdown", point, true);
    return () => removeEventListener("pointerdown", point, true);
  }, []);
  useEffect(() => {
    if (!able) return;
    const typing = (e: KeyboardEvent) => {
      const t = e.target instanceof Element ? e.target : document.body;
      return !e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing && !t.closest("input, select, textarea, dialog");
    };
    const down = (e: KeyboardEvent) => {
      if (!typing(e) || document.querySelector("dialog[open]")) return;
      const letter = glyphOf(e.key) >= 0;
      if (!free) {
        // เคาะตัวอักษรเมื่อไหร่ก็เริ่มพิมพ์เองได้เลย ที่เคาะต่อระหว่างรอเครื่องจดไว้ครบทุกแป้น
        const early = letter ? ({ do: "type", c: e.key } as const) : line.current.length ? PLAIN[e.key] : undefined;
        if (!early) return;
        e.preventDefault();
        if (!e.repeat || REPEATS.has(e.key)) void open({ act: early });
        return;
      }
      const s = stage.current;
      if (!s) return;
      if (e.key === "Escape") return close();
      if (e.key === "Shift") return s.act({ do: "shift", on: true });
      // คนที่ไม่ใช้เมาส์ Shift Tab ออกจากกระดาษไปแถบปุ่ม จากนั้น Tab Enter เว้นวรรคเป็นของปุ่ม เคาะตัวอักษรแล้วกลับมาพิมพ์
      const on = document.activeElement?.closest<HTMLElement>("button, a") ?? null;
      const walking = !!on && !clicked.current;
      if (walking && (e.key === "Tab" || e.key === "Enter" || e.key === " ")) return;
      if (e.key === "Tab" && e.shiftKey) {
        e.preventDefault();
        clicked.current = false;
        s.act({ do: "shift", on: false });
        return document
          .querySelector<HTMLElement>("[data-freebar] button")
          ?.focus({ focusVisible: true } as FocusOptions);
      }
      const act = letter ? ({ do: "type", c: e.key, held: true } as const) : PLAIN[e.key];
      if (!act) return;
      e.preventDefault();
      // ปุ่มที่เพิ่งกดด้วยเมาส์ยังถือโฟกัสอยู่ เว้นวรรคจะไปกดปุ่มนั้นซ้ำ
      on?.blur();
      if (!e.repeat || REPEATS.has(e.key)) s.act(act);
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === "Shift") stage.current?.act({ do: "shift", on: false });
      // ยกแคร่ก่อนยกนิ้วแล้วชื่อตัวอักษรเปลี่ยน ปล่อยทุกแป้นเลยไม่มีแป้นค้าง
      stage.current?.act({ do: "lift" });
    };
    const off = () => {
      stage.current?.act({ do: "shift", on: false });
      stage.current?.act({ do: "lift" });
    };
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    addEventListener("blur", off);
    return () => {
      removeEventListener("keydown", down);
      removeEventListener("keyup", up);
      removeEventListener("blur", off);
    };
  }, [able, free, open, close, stage]);

  /** เวทีพร้อมแล้ว ใส่กระดาษแล้วทำสิ่งที่ค้างไว้ */
  const sit = useCallback((s: Stage, f: Free) => {
    s.sit(f.desk);
    for (const todo of line.current.splice(0)) {
      if ("act" in todo) s.act(todo.act);
      else {
        s.hands?.mouse(todo.move);
        s.act({ do: "lift" });
      }
    }
  }, []);

  return { free, open, close, renew, sit };
}
