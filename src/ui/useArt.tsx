// งานวาดหนึ่งชิ้น ตั้งแต่รูปที่อัปจนได้รายการเคาะแป้น
import { useCallback, useRef, useState } from "react";
import { engine } from "../engine/client";
import { type Glyphs, makeStamps, stamp } from "../lib/ink";
import type { Recipe } from "../lib/keep";
import { CELL, KNOBS, type Place, place, type Sheet, sheetOf } from "../lib/paper";

export type Photo = { bitmap: ImageBitmap; name: string; key: string; url: string };
export type Art = { raw: Uint16Array; count: number; sheet: Sheet; place: Place; photo: Photo; recipe: Recipe };
export type Busy = { count: number } | null;

export async function openPhoto(file: File): Promise<Photo> {
  if (!file.type.startsWith("image/")) throw new Error(`${file.name} ไม่ใช่ไฟล์รูป`);
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error(`เปิดรูป ${file.name} ไม่ได้ ไฟล์อาจเสียหรือเป็นชนิดที่เบราว์เซอร์ไม่รู้จัก`);
  });
  const key = `${file.name}|${file.size}|${bitmap.width}x${bitmap.height}`;
  return { bitmap, name: file.name.replace(/\.[^.]+$/, ""), key, url: URL.createObjectURL(file) };
}

/** วางรูปลงกระดาษขาวขนาดจริงที่ใช้คำนวณ */
function compose(photo: Photo, sheet: Sheet, at: Place) {
  const ctx = new OffscreenCanvas(sheet.w, sheet.h).getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("เบราว์เซอร์เตรียมรูปไม่ได้");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, sheet.w, sheet.h);
  ctx.beginPath();
  ctx.rect(...at.box);
  ctx.clip();
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(photo.bitmap, ...at.img);
  return ctx.getImageData(0, 0, sheet.w, sheet.h).data;
}

/** ภาพเล็กของงานที่วาดเสร็จ ไว้ดูในรายการ seed */
export function thumbOf(art: Pick<Art, "raw" | "sheet" | "count">, glyphs: Glyphs) {
  const k = 150 / Math.max(art.sheet.w, art.sheet.h);
  const big = new OffscreenCanvas(Math.round(art.sheet.w), Math.round(art.sheet.h));
  const c = document.createElement("canvas");
  c.width = Math.round(art.sheet.w * k);
  c.height = Math.round(art.sheet.h * k);
  const [a, b] = [big.getContext("2d"), c.getContext("2d")];
  if (!a || !b) return "";
  a.fillStyle = "#fff";
  a.fillRect(0, 0, big.width, big.height);
  const s = makeStamps(glyphs, 1, "#17171a");
  for (let i = 0; i < art.count; i++) stamp(a, s, art.raw, i);
  b.imageSmoothingQuality = "high";
  b.drawImage(big, 0, 0, c.width, c.height);
  return c.toDataURL("image/webp", 0.7);
}

export function useArt() {
  const [art, setArt] = useState<Art | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState("");
  const turn = useRef(0);

  const draw = useCallback(async (photo: Photo, recipe: Recipe): Promise<Art | null> => {
    const mine = ++turn.current;
    setError("");
    setBusy({ count: 0 });
    try {
      const sheet = sheetOf(recipe.paper, photo.bitmap);
      const at = place(sheet, recipe.crop, photo.bitmap);
      const job = {
        rgba: compose(photo, sheet, at),
        w: sheet.w,
        h: sheet.h,
        area: at.box,
        cell: CELL,
        knobs: KNOBS.map((k) => recipe.knobs[k.id]),
        seed: recipe.seed,
      };
      const raw = await engine.draw(job, (count) => turn.current === mine && setBusy({ count }));
      if (!raw || turn.current !== mine) return null;
      if (raw.length === 0) throw new Error("รูปนี้สว่างเกินไปจนไม่มีอะไรให้พิมพ์ ลองลดความสว่าง");
      const done = { raw, count: raw.length / 4, sheet, place: at, photo, recipe };
      setArt(done);
      return done;
    } catch (e) {
      if (turn.current === mine) setError(e instanceof Error ? e.message : String(e));
      return null;
    } finally {
      if (turn.current === mine) setBusy(null);
    }
  }, []);

  return { art, busy, error, setError, draw };
}
