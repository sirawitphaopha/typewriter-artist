// งานที่กำลังทำ รูป สูตรที่ใช้วาด ภาพที่ได้ และ seed ที่เก็บไว้
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Glyphs } from "../lib/ink";
import { addSeed, newSeed, read, readSeeds, type Seed, write } from "../lib/keep";
import { t } from "../lib/lang";
import { countFor, type LevelId } from "../lib/level";
import { place, sheetOf } from "../lib/paper";
import { hasThai, idOf, type Recipe, recipeOf, same, START } from "../lib/recipe";
import { guidedWork, keepGuided, keepWork, lastWork, type Work } from "../lib/vault";
import { loadGlyphs } from "./glyphs";
import { openPhoto, type Photo, thumbOf, useArt } from "./useArt";

export function useStudio() {
  const [glyphs, setGlyphs] = useState<Glyphs | null>(null);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [recipe, setRecipe] = useState<Recipe>(() => ({ ...START, seed: newSeed() }));
  const [seeds, setSeeds] = useState<Seed[]>(readSeeds);
  const [now, setNow] = useState("");
  const [level, setLevel] = useState<LevelId>(() => read("level", "near"));
  /** เลื่อนแถบเองแล้วใช้ส่วนนี้แทนระดับ */
  const [share, setShareNow] = useState<number | null>(() => read("share", null));
  const setShare = useCallback((v: number | null) => {
    setShareNow(v);
    write("share", v);
  }, []);
  /** ว่างระหว่างเปิดงานค้างจากครั้งก่อน */
  const [ready, setReady] = useState(false);
  const { art, setArt, busy, error, setError, draw } = useArt();

  useEffect(() => {
    loadGlyphs(false).then(setGlyphs, (e: Error) => setError(`${t("เปิดตัววาดไม่ได้")} ${t(e.message)}`));
  }, [setError]);

  /** เลือกรูปเองแล้วไม่ต้องเอางานเก่ามาทับ */
  const touched = useRef(false);
  const show = useCallback(
    async (w: Work) => {
      const [ph, r] = [await openPhoto(w.file), recipeOf(w.recipe)];
      const set = await loadGlyphs(hasThai(r.letters));
      const sheet = sheetOf(r.paper, ph.bitmap);
      setPhoto(ph);
      setRecipe(r);
      setNow(idOf(ph.key, r));
      const { raw, curve } = w;
      setArt({
        glyphs: set,
        raw,
        curve,
        count: raw.length / 4,
        sheet,
        place: place(sheet, r.crop, ph.bitmap),
        photo: ph,
        recipe: r,
      });
    },
    [setArt],
  );
  // เปิดเว็บมาได้งานเดิม ไม่ต้องหารูปและวาดใหม่
  useEffect(() => {
    lastWork()
      .then((w) => (w && !touched.current ? show(w) : undefined))
      .catch(() => undefined) // เบราว์เซอร์ไม่ให้เก็บ หรือของที่เก็บไว้เสีย เริ่มใหม่ได้ตามปกติ
      .finally(() => setReady(true));
  }, [show]);

  const run = useCallback(
    async (ph: Photo, r: Recipe) => {
      const done = await draw(ph, r);
      if (!done) return;
      keepWork({ file: ph.file, recipe: r, raw: done.raw, curve: done.curve }).catch(() =>
        setError("เบราว์เซอร์เก็บงานนี้ไว้เปิดต่อครั้งหน้าไม่ได้ ถ้าปิดหน้านี้ต้องเปิดรูปแล้ววาดใหม่"),
      );
      const id = idOf(ph.key, r);
      const entry = {
        ...r,
        id,
        at: Date.now(),
        photo: ph.name,
        photoKey: ph.key,
        thumb: thumbOf(done),
        count: done.count,
      };
      setNow(id);
      setSeeds((old) => {
        const next = addSeed(old, entry);
        if (!write("seeds", next)) setError(t("เบราว์เซอร์เก็บ seed ไม่ได้ จดเลข {n} ไว้ก่อน", { n: r.seed }));
        return next;
      });
    },
    [draw, setError],
  );

  /** เปิดรูปใหม่ คืนว่าเปิดได้ไหม */
  const open = useCallback(
    async (f: File) => {
      try {
        const next = await openPhoto(f);
        touched.current = true;
        setPhoto((old) => {
          if (old) setTimeout(() => URL.revokeObjectURL(old.url), 1000);
          return next;
        });
        setRecipe((r) => ({
          ...r,
          crop: r.paper.id === "photo" ? { ...START.crop, margin: 0 } : START.crop,
          tone: { ...r.tone, paint: "" }, // รอยแปรงเป็นของรูปเดิม
        }));
        setError("");
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        return false;
      }
    },
    [setError],
  );

  const drop = useCallback((id: string) => {
    setSeeds((old) => {
      const next = old.filter((s) => s.id !== id);
      write("seeds", next);
      return next;
    });
  }, []);

  const pickLevel = useCallback(
    (id: LevelId) => {
      setLevel(id);
      setShare(null);
      write("level", id);
    },
    [setShare],
  );

  /** ติ๊กใบคำสั่งแล้ว เก็บงานนี้แยกไว้ เปิดเว็บครั้งหน้ากลับมาทำต่อได้ */
  const keepGuide = useCallback(() => {
    if (!art) return;
    const { photo: ph, recipe: r, raw, curve } = art;
    keepGuided({ file: ph.file, recipe: r, raw, curve, level, share }).catch(() =>
      setError("เบราว์เซอร์เก็บงานนี้ไว้เปิดต่อครั้งหน้าไม่ได้ ถ้าปิดหน้านี้ต้องเปิดรูปแล้ววาดใหม่"),
    );
  }, [art, level, share, setError]);
  /** กลับไปงานที่ทำใบคำสั่งค้างไว้ */
  const resume = useCallback(async () => {
    const w = await guidedWork().catch(() => undefined);
    if (!w) {
      setError("หางานที่พิมพ์ค้างไว้ไม่เจอ เบราว์เซอร์อาจล้างไปแล้ว เปิดรูปเดิมแล้ววาดด้วย seed เดิมได้");
      return false;
    }
    await show(w);
    pickLevel(w.level);
    setShare(w.share);
    return true;
  }, [show, pickLevel, setShare, setError]);

  const count = !art ? 0 : share === null ? countFor(art.curve, level) : Math.max(1, Math.round(art.count * share));
  const stale = !!photo && !!art && (art.photo !== photo || !same(art.recipe, recipe));
  const blank = useMemo(() => sheetOf(recipe.paper, photo?.bitmap), [recipe.paper, photo]);
  return {
    ready,
    keepGuide,
    resume,
    glyphs,
    photo,
    recipe,
    setRecipe,
    seeds,
    now,
    level: share === null ? level : null,
    pickLevel,
    setShare,
    art,
    busy,
    error,
    setError,
    run,
    open,
    drop,
    count,
    stale,
    blank,
  };
}
