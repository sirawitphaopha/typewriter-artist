// งานที่กำลังทำ รูป สูตรที่ใช้วาด ภาพที่ได้ และ seed ที่เก็บไว้
import { useCallback, useEffect, useMemo, useState } from "react";
import { engine } from "../engine/client";
import { type Glyphs, parseGlyphs } from "../lib/ink";
import { addSeed, newSeed, read, type Recipe, type Seed, write } from "../lib/keep";
import { CELL, PRESETS, sheetOf } from "../lib/paper";
import { openPhoto, type Photo, thumbOf, useArt } from "./useArt";

const START: Recipe = {
  seed: 1,
  knobs: PRESETS[0]!.knobs,
  paper: { id: "a4", custom: [210, 297], turn: "auto", cpi: 10 },
  crop: { mode: "fit", margin: 10, zoom: 1, x: 0.5, y: 0.5 },
};
const sameRecipe = (a: Recipe, b: Recipe) => JSON.stringify(a) === JSON.stringify(b);

export function useStudio() {
  const [glyphs, setGlyphs] = useState<Glyphs | null>(null);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [recipe, setRecipe] = useState<Recipe>(() => ({ ...START, seed: newSeed() }));
  const [seeds, setSeeds] = useState<Seed[]>(() => read("seeds", []));
  const [now, setNow] = useState("");
  const [share, setShare] = useState(1);
  const { art, busy, error, setError, draw } = useArt();

  useEffect(() => {
    engine.glyphs(CELL).then(
      (t) => setGlyphs(parseGlyphs(t)),
      (e: Error) => setError(`เปิดตัววาดไม่ได้ ${e.message}`),
    );
  }, [setError]);

  const run = useCallback(
    async (ph: Photo, r: Recipe) => {
      const done = await draw(ph, r);
      if (!done || !glyphs) return;
      const id = `${ph.key}|${JSON.stringify(r)}`;
      const entry = {
        ...r,
        id,
        at: Date.now(),
        photo: ph.name,
        photoKey: ph.key,
        thumb: thumbOf(done, glyphs),
        count: done.count,
      };
      setNow(id);
      setSeeds((old) => {
        const next = addSeed(old, entry);
        if (!write("seeds", next)) setError(`เบราว์เซอร์เก็บ seed ไม่ได้ จดเลข ${r.seed} ไว้ก่อน`);
        return next;
      });
    },
    [draw, glyphs, setError],
  );

  /** เปิดรูปใหม่ คืนว่าเปิดได้ไหม */
  const open = useCallback(
    async (f: File) => {
      try {
        const next = await openPhoto(f);
        setPhoto((old) => {
          if (old) setTimeout(() => URL.revokeObjectURL(old.url), 1000);
          return next;
        });
        setRecipe((r) => ({ ...r, crop: START.crop }));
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

  const count = art ? Math.max(1, Math.round(art.count * share)) : 0;
  const stale = !!photo && !!art && (art.photo !== photo || !sameRecipe(art.recipe, recipe));
  const blank = useMemo(() => sheetOf(recipe.paper, photo?.bitmap), [recipe.paper, photo]);
  return {
    glyphs,
    photo,
    recipe,
    setRecipe,
    seeds,
    now,
    share,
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
