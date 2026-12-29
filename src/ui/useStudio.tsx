// งานที่กำลังทำ รูป สูตรที่ใช้วาด ภาพที่ได้ และ seed ที่เก็บไว้
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { takeCut } from "../lib/cut";
import type { Glyphs } from "../lib/ink";
import { addSeed, newest, newSeed, onOther, putBack, read, readSeeds, type Seed, wipeKept, write } from "../lib/keep";
import { t } from "../lib/lang";
import { countFor, type LevelId } from "../lib/level";
import { place, sheetOf } from "../lib/paper";
import { faceOf } from "../lib/faces";
import { idOf, type Recipe, recipeOf, same, START } from "../lib/recipe";
import { guidedWork, keepGuided, keepWork, lastWork, takeWorks, type Work } from "../lib/vault";
import { loadGlyphs } from "./glyphs";
import { type Art, openPhoto, type Photo, thumbOf, useArt } from "./useArt";

/** รูปที่เปิดแล้วไม่ได้ใช้ คืนแรมทันที */
const toss = (p: Photo) => {
  p.bitmap.close();
  URL.revokeObjectURL(p.url);
};

/** ของที่ล้างไป desk guide คือมีแผ่นที่พิมพ์เองหรือที่ติ๊กใบคำสั่งรวมอยู่ด้วย */
type Bin = { back: () => Promise<void>; desk: boolean; guide: boolean };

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
  const { art, setArt, busy, error, setError, draw, stop } = useArt();
  /** ของที่เพิ่งล้างไป เอากลับได้จนกว่าจะเปิดรูปใหม่ */
  const [bin, setBin] = useState<Bin | null>(null);
  /** ล้างหรือเอากลับไปแล้วกี่ครั้ง หน้าเครื่องพิมพ์ดีดเริ่มใหม่ทุกครั้งที่เปลี่ยน */
  const [epoch, setEpoch] = useState(0);

  useEffect(() => {
    loadGlyphs(null).then(setGlyphs, (e: Error) => setError(`${t("เปิดตัววาดไม่ได้")} ${t(e.message)}`));
  }, [setError]);

  // อีกแท็บวาดหรือล้าง รายการ seed ในแท็บนี้ตามไปด้วย
  useEffect(() => onOther("seeds", () => setSeeds((old) => newest("seeds", old, readSeeds))), []);

  /** บัตรคิวของงานที่เปลี่ยนรูปบนจอ งานที่เริ่มก่อนแต่เปิดเสร็จทีหลังต้องไม่ทับงานที่ใหม่กว่า */
  const queue = useRef({ given: 0, shown: 0 });
  const ticket = useCallback(() => ++queue.current.given, []);
  /** จะขึ้นจอแล้ว คืนว่ายังขึ้นได้ไหม */
  const land = useCallback((n: number) => {
    if (n < queue.current.shown) return false;
    queue.current.shown = n;
    return true;
  }, []);
  const show = useCallback(
    async (w: Work, mine: number) => {
      const [ph, r] = [await openPhoto(w.file), recipeOf(w.recipe)];
      const set = await loadGlyphs(faceOf(r.letters));
      const sheet = sheetOf(r.paper, ph.bitmap);
      if (!land(mine)) {
        toss(ph);
        return null;
      }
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
      return ph.key;
    },
    [setArt, land],
  );
  // เปิดเว็บมาได้งานเดิม ไม่ต้องหารูปและวาดใหม่
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return; // โหมดพัฒนาเรียกซ้ำสองรอบ รอบหลังจะกลายเป็นภาพใหม่มาทับ
    started.current = true;
    const cut = takeCut();
    if (cut) setError("ครั้งก่อนหน้านี้ถูกปิดระหว่างวาด แรมน่าจะไม่พอ ปิดโปรแกรมอื่นก่อนวาดใหม่ หรือเลือกตัวอักษรใหญ่ขึ้น");
    const mine = ticket();
    lastWork()
      .then(async (w) => {
        if (!w) return;
        const key = await show(w, mine);
        if (cut && cut.key === key) setRecipe(recipeOf(cut.recipe));
      })
      .catch(() => undefined) // เบราว์เซอร์ไม่ให้เก็บ หรือของที่เก็บไว้เสีย เริ่มใหม่ได้ตามปกติ
      .finally(() => setReady(true));
  }, [show, ticket, setError]);

  /** เก็บภาพที่วาดเสร็จไว้เปิดต่อครั้งหน้า และใส่ในรายการ seed */
  const settle = useCallback(
    (done: Art) => {
      const { photo: ph, recipe: r } = done;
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
        const next = addSeed(newest("seeds", old, readSeeds), entry);
        if (!write("seeds", next)) setError(t("เบราว์เซอร์เก็บ seed ไม่ได้ จดเลข {n} ไว้ก่อน", { n: r.seed }));
        return next;
      });
    },
    [setError],
  );
  const run = useCallback(
    async (ph: Photo, r: Recipe) => {
      const done = await draw(ph, r);
      if (done) settle(done);
    },
    [draw, settle],
  );
  /** ใช้ภาพที่วาดไว้แล้วจากที่อื่นแทนภาพปัจจุบัน */
  const adopt = useCallback(
    (done: Art) => {
      setArt(done);
      setRecipe(done.recipe);
      settle(done);
    },
    [setArt, settle],
  );

  /** เปิดรูปใหม่ คืนว่าเปิดได้ไหม */
  const open = useCallback(
    async (f: File) => {
      const mine = ticket();
      try {
        const next = await openPhoto(f);
        if (!land(mine)) {
          toss(next);
          return false;
        }
        setBin(null);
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
    [setError, ticket, land],
  );

  /** ล้างทั้งหมด รูป ภาพที่วาด ค่าที่ตั้ง seed แผ่นที่พิมพ์เอง และใบคำสั่งที่ค้าง สีกับภาษายังอยู่ */
  const wiping = useRef(false);
  const wipe = useCallback(() => {
    if (wiping.current) return; // กดซ้ำได้ถุงเปล่ามาแทนถุงแรกที่มีของ
    wiping.current = true;
    land(ticket());
    stop();
    const old = { photo, recipe, seeds, now, level, share, art };
    const kept = wipeKept();
    // เปลี่ยนจอเลย ไม่รอที่เก็บ ที่เก็บเปิดไม่ได้ก็ไม่มีอะไรให้ลบ
    const works = takeWorks()
      .catch(() => ({}) as Awaited<ReturnType<typeof takeWorks>>)
      .finally(() => (wiping.current = false));
    setPhoto(null);
    setArt(null);
    setRecipe({ ...START, seed: newSeed() });
    setSeeds([]);
    setNow("");
    setLevel("near");
    setShareNow(null);
    setError("");
    setEpoch((n) => n + 1);
    const back = async () => {
      setBin(null);
      const { last, guide } = await works;
      putBack(kept);
      if (last) await keepWork(last).catch(() => undefined);
      if (guide) await keepGuided(guide).catch(() => undefined);
      setPhoto(old.photo);
      setArt(old.art);
      setRecipe(old.recipe);
      setSeeds(newest("seeds", old.seeds, readSeeds));
      setNow(old.now);
      setLevel(old.level);
      setShareNow(old.share);
      setEpoch((n) => n + 1);
    };
    const names = Object.keys(kept);
    setBin({
      back,
      desk: names.some((k) => k.endsWith(":desk")),
      guide: names.some((k) => k.includes(":guide:")),
    });
  }, [photo, recipe, seeds, now, level, share, art, stop, setArt, setError, ticket, land]);
  const forget = useCallback(() => setBin(null), []);

  const drop = useCallback((id: string) => {
    setSeeds((old) => {
      const next = newest("seeds", old, readSeeds).filter((s) => s.id !== id);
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

  /** ติ๊กใบคำสั่งแล้ว เก็บงานนี้แยกไว้ เปิดเว็บครั้งหน้ากลับมาทำต่อได้ คืนว่าเก็บได้ไหม */
  const keepGuide = useCallback(async () => {
    if (!art) return true;
    const { photo: ph, recipe: r, raw, curve } = art;
    try {
      await keepGuided({ file: ph.file, recipe: r, raw, curve, level, share });
      return true;
    } catch {
      setError("เบราว์เซอร์เก็บงานนี้ไว้เปิดต่อครั้งหน้าไม่ได้ ถ้าปิดหน้านี้ต้องเปิดรูปแล้ววาดใหม่");
      return false;
    }
  }, [art, level, share, setError]);
  /** กลับไปงานที่ทำใบคำสั่งค้างไว้ */
  const resume = useCallback(async () => {
    const mine = ticket();
    const w = await guidedWork().catch(() => undefined);
    if (!w) {
      setError("หางานที่พิมพ์ค้างไว้ไม่เจอ เบราว์เซอร์อาจล้างไปแล้ว เปิดรูปเดิมแล้ววาดด้วย seed เดิมได้");
      return false;
    }
    if (!(await show(w, mine))) return false;
    pickLevel(w.level);
    setShare(w.share);
    return true;
  }, [show, ticket, pickLevel, setShare, setError]);

  /** ภาพนี้พิมพ์กี่ครั้งตามความเหมือนที่เลือก */
  const countOf = (a: Art) => (share === null ? countFor(a.curve, level) : Math.max(1, Math.round(a.count * share)));
  const count = art ? countOf(art) : 0;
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
    adopt,
    countOf,
    open,
    drop,
    wipe,
    bin,
    forget,
    epoch,
    count,
    stale,
    blank,
  };
}
