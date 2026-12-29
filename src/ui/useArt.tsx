// งานวาดหนึ่งชิ้น ตั้งแต่รูปที่อัปจนได้รายการเคาะแป้น
import { useCallback, useRef, useState } from "react";
import { engine, type Step } from "../engine/client";
import { unpack } from "../lib/brush";
import { type Glyphs, makeStamps, stamp } from "../lib/ink";
import { t } from "../lib/lang";
import type { Curve } from "../lib/level";
import { faceOf } from "../lib/faces";
import { knobsOf, openKeys, type Recipe } from "../lib/recipe";
import { noteDrawing } from "../lib/cut";
import { isHuge } from "../lib/room";
import { loadGlyphs } from "./glyphs";
import { type Place, place, type Sheet, sheetOf, tooBig } from "../lib/paper";

/** file เก็บไว้เปิดต่อครั้งหน้า */
export type Photo = { bitmap: ImageBitmap; name: string; key: string; url: string; file: File };
export type Art = {
  /** ชุดตัวอักษรที่ภาพนี้ใช้ */
  glyphs: Glyphs;
  raw: Uint16Array;
  curve: Curve;
  count: number;
  sheet: Sheet;
  place: Place;
  photo: Photo;
  recipe: Recipe;
};
/** looked คือดูแสงเงาของรูปไปแล้วกี่ส่วน ครบแล้วค่อยเริ่มเลือกตัวอักษร · since คือเริ่มเมื่อไหร่ ตาม performance.now · photo recipe คือของงานที่กำลังวาดจริง คนใช้อาจเลือกรูปอื่นหรือขยับแถบไปแล้ว */
export type Busy = { count: number; looked: number; since: number; photo: Photo; recipe: Recipe } | null;

/** ขนาดของรูปที่เปิดมาวาดไม่ได้ ไฟล์เสียจริงได้ null */
async function sizeOf(file: File) {
  const [img, url] = [new Image(), URL.createObjectURL(file)];
  const read = await new Promise<boolean>((ok) => {
    img.onload = () => ok(true);
    img.onerror = () => ok(false);
    img.src = url;
  });
  URL.revokeObjectURL(url);
  return read && img.naturalWidth
    ? { w: img.naturalWidth.toLocaleString(), h: img.naturalHeight.toLocaleString() }
    : null;
}

export async function openPhoto(file: File): Promise<Photo> {
  if (!file.type.startsWith("image/")) throw new Error(t("{name} ไม่ใช่ไฟล์รูป", { name: file.name }));
  const bitmap = await createImageBitmap(file).catch(async () => {
    const big = await sizeOf(file);
    throw new Error(
      big
        ? t("รูป {name} ใหญ่ {w} × {h} พิกเซล เบราว์เซอร์เปิดไม่ไหว ย่อรูปก่อนแล้วลองใหม่", { name: file.name, ...big })
        : t("เปิดรูป {name} ไม่ได้ ไฟล์อาจเสียหรือเป็นชนิดที่เบราว์เซอร์ไม่รู้จัก", { name: file.name }),
    );
  });
  const key = `${file.name}|${file.size}|${bitmap.width}x${bitmap.height}`;
  return { bitmap, name: file.name.replace(/\.[^.]+$/, ""), key, url: URL.createObjectURL(file), file };
}

/** วางรูปลงกระดาษสีพื้นขนาดจริงที่ใช้คำนวณ */
function compose(photo: ImageBitmap, sheet: Sheet, at: Place, ground = "#fff") {
  const canvas = new OffscreenCanvas(sheet.w, sheet.h);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("เบราว์เซอร์เตรียมรูปไม่ได้");
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, sheet.w, sheet.h);
  ctx.beginPath();
  ctx.rect(...at.box);
  ctx.clip();
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(photo, ...at.img);
  try {
    return ctx.getImageData(0, 0, sheet.w, sheet.h).data;
  } catch {
    throw new Error("แรมไม่พอเตรียมรูปขนาดนี้ ปิดโปรแกรมหรือแท็บอื่นก่อน หรือเลือกตัวอักษรใหญ่ขึ้น");
  } finally {
    canvas.width = 0; // คืนแรมทันที ไม่รอเบราว์เซอร์เก็บกวาด
  }
}

/** เอาแค่ช่องสีแรกของทุกพิกเซล วนเองเพราะ Uint8Array.from ช้ากว่าสิบเท่า กระดาษใหญ่แล้วหน้าค้าง */
export function firstOf(rgba: Uint8ClampedArray) {
  const out = new Uint8Array(rgba.length / 4);
  for (let i = 0; i < out.length; i++) out[i] = rgba[i * 4]!;
  return out;
}
/** รอยแปรงบนกระดาษ หนึ่งไบต์ต่อพิกเซล นอกรูปคือไม่แตะ */
async function paintOf(text: string, sheet: Sheet, at: Place) {
  if (!text) return new Uint8Array();
  return firstOf(compose(await unpack(text), sheet, at, "rgb(128 128 128)"));
}

/** ภาพเล็กของงานที่วาดเสร็จ ไว้ดูในรายการ seed */
export function thumbOf(art: Pick<Art, "raw" | "sheet" | "count" | "glyphs">) {
  const k = 150 / Math.max(art.sheet.w, art.sheet.h);
  const m = Math.min(1, 1600 / Math.max(art.sheet.w, art.sheet.h));
  const big = new OffscreenCanvas(Math.round(art.sheet.w * m), Math.round(art.sheet.h * m));
  const c = document.createElement("canvas");
  c.width = Math.round(art.sheet.w * k);
  c.height = Math.round(art.sheet.h * k);
  const [a, b] = [big.getContext("2d"), c.getContext("2d")];
  if (!a || !b) return "";
  a.fillStyle = "#fff";
  a.fillRect(0, 0, big.width, big.height);
  const s = makeStamps(art.glyphs, m, "#17171a");
  for (let i = 0; i < art.count; i++) stamp(a, s, art.raw, i);
  b.imageSmoothingQuality = "high";
  b.drawImage(big, 0, 0, c.width, c.height);
  return c.toDataURL("image/webp", 0.7);
}

/** วาดหนึ่งภาพ ได้ null เมื่อมีการวาดอื่นแทรกเข้ามา */
export async function makeArt(photo: Photo, recipe: Recipe, step: Step): Promise<Art | null> {
  const sheet = sheetOf(recipe.paper, photo.bitmap);
  if (tooBig(sheet)) throw new Error("กระดาษใหญ่ขนาดนี้กับตัวอักษรเล็กขนาดนี้ เบราว์เซอร์คิดไม่ไหว ลดกระดาษหรือเพิ่มขนาดตัว");
  const at = place(sheet, recipe.crop, photo.bitmap);
  const thai = faceOf(recipe.letters);
  const glyphs = await loadGlyphs(thai);
  const job = {
    rgba: compose(photo.bitmap, sheet, at),
    paint: await paintOf(recipe.tone.paint, sheet, at),
    thai,
    sheet: [sheet.w, sheet.h, ...at.box],
    knobs: knobsOf(recipe, sheet),
    keys: openKeys(recipe.letters),
    seed: recipe.seed,
  };
  if (isHuge(sheet.w, sheet.h)) noteDrawing({ key: photo.key, recipe });
  const got = await engine.draw(job, step).finally(() => noteDrawing(null));
  if (!got) return null;
  const { raw, curve } = got;
  if (raw.length === 0) throw new Error("รูปนี้สว่างเกินไปจนไม่มีอะไรให้พิมพ์ ลองลดความสว่าง");
  return { glyphs, raw, curve, count: raw.length / 4, sheet, place: at, photo, recipe };
}

export function useArt() {
  const [art, setArt] = useState<Art | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState("");
  const turn = useRef(0);

  const draw = useCallback(async (photo: Photo, recipe: Recipe): Promise<Art | null> => {
    const mine = ++turn.current;
    setError("");
    const since = performance.now();
    setBusy({ count: 0, looked: 0, since, photo, recipe });
    try {
      const done = await makeArt(photo, recipe, (count, looked) => {
        if (turn.current === mine) setBusy({ count, looked, since, photo, recipe });
      });
      if (!done || turn.current !== mine) return null;
      setArt(done);
      return done;
    } catch (e) {
      if (turn.current === mine) setError(e instanceof Error ? e.message : String(e));
      return null;
    } finally {
      if (turn.current === mine) setBusy(null);
    }
  }, []);

  /** เลิกงานที่กำลังวาด ผลที่มาทีหลังไม่เอาแล้ว */
  const stop = useCallback(() => {
    turn.current++;
    engine.halt();
    setBusy(null);
  }, []);

  return { art, setArt, busy, error, setError, draw, stop };
}
