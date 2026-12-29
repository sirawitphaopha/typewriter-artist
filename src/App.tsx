// หน้าเดียวของโปรแกรม แผงตั้งค่าซ้าย ภาพขวา
import {
  CircleHelp,
  Columns2,
  Download,
  Eraser,
  Eye,
  Image,
  Keyboard,
  Languages,
  ListChecks,
  LoaderCircle,
  Pencil,
  PenLine,
  ScanEye,
  Sparkles,
  SquareSplitHorizontal,
  TriangleAlert,
  type LucideIcon,
  Undo2,
  X,
  Moon,
} from "lucide-react";
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FIRST_TONES, flipNight, isDark, read, onOther, readable, type Tones, write } from "./lib/keep";
import { badOn, goodOn } from "./lib/legible";
import { LANGS, setLang, t, useLang, useTitle } from "./lib/lang";
import { gigs, isTight } from "./lib/room";
import { charOf, LETTERS } from "./lib/letters";
import { LEVELS, likeAt } from "./lib/level";
import { onMachine, sheetOf } from "./lib/paper";
import { dropLeft, readLeft } from "./lib/sheets";
import { VERSION } from "./lib/version";
import { listenClicks } from "./scene/keyclick";
import { type Noise, QUIET, tune } from "./scene/sound";
import { Alert, Notice, Pick, Slide } from "./ui/bits";
import { Compare, type Look } from "./ui/Compare";
import { CropBox } from "./ui/CropBox";
import { Export } from "./ui/Export";
import { GuideView } from "./ui/GuideView";
import { LeftBar, LeftList } from "./ui/Left";
import { Making } from "./ui/Making";
import { Since } from "./ui/Since";
import { Panel } from "./ui/Panel";
import { ToneBox } from "./ui/ToneBox";
import { Typeable } from "./ui/Typeable";
import { Typing } from "./ui/Typing";
import { useExport } from "./ui/useExport";
import { onNoInk } from "./ui/useMoulds";
import { useStudio } from "./ui/useStudio";

const TABS: { id: "type" | Look; name: string; icon: LucideIcon }[] = [
  { id: "type", name: "เครื่องพิมพ์ดีด", icon: Keyboard },
  { id: "art", name: "ภาพที่พิมพ์", icon: Image },
  { id: "pair", name: "เทียบคู่กัน", icon: Columns2 },
  { id: "wipe", name: "เทียบแบบเลื่อน", icon: SquareSplitHorizontal },
];
const LEVEL_ICONS = { sketch: Pencil, hint: Eye, near: ScanEye, full: Sparkles };

/** ลูกศรซ้ายขวาย้ายไปแท็บข้าง ๆ ที่กดได้ Home กับ End ไปหัวท้าย เฉพาะตอนเดินมาด้วยแป้น คลิกแล้วลูกศรยังเป็นของเครื่องพิมพ์ดีด */
function walkTabs(e: React.KeyboardEvent<HTMLButtonElement>) {
  const step = { ArrowLeft: -1, ArrowRight: 1, Home: 0, End: 0 }[e.key];
  if (step === undefined || !e.currentTarget.matches(":focus-visible")) return;
  e.preventDefault();
  e.stopPropagation();
  const tabs = [...e.currentTarget.parentElement!.querySelectorAll<HTMLButtonElement>("[role=tab]:enabled")];
  const at = tabs.indexOf(e.currentTarget);
  const to = e.key === "Home" ? tabs[0] : e.key === "End" ? tabs.at(-1) : tabs[(at + step + tabs.length) % tabs.length];
  to?.focus({ focusVisible: true } as FocusOptions);
  to?.click();
}

export function App() {
  const speak = useLang();
  useTitle("วาดภาพด้วยพิมพ์ดีด");
  const s = useStudio();
  const { glyphs, photo, recipe, setRecipe, seeds, now, art, busy, error, setError, run } = s;
  const [tones, setTones] = useState<Tones>(() => ({ ...FIRST_TONES, ...read("tones", {}) }));
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("type");
  const [box, openBox] = useState<"" | "crop" | "tone" | "export" | "guide" | "left">("");
  /** วางรูปมาตอนมีหน้าต่างเปิดค้างอยู่กี่ครั้ง เปลี่ยนหน้าต่างแล้วเริ่มนับใหม่ */
  const [refused, setRefused] = useState(0);
  const setBox = useCallback((b: typeof box) => {
    openBox(b);
    setRefused(0);
  }, []);
  const [over, setOver] = useState(false);
  /** กำลังลากของในหน้านี้เอง ไม่ใช่ไฟล์จากข้างนอก โครมนับรูปในหน้าเป็นไฟล์ด้วย */
  const own = useRef(false);
  const file = useRef<HTMLInputElement>(null);
  const { count, stale, blank } = s;
  const out = useExport();
  const going = out.state.at === "busy" ? Math.round(out.state.done * 100) : null;
  useEffect(() => void write("tones", tones), [tones]);
  useEffect(
    () => onNoInk(() => setError("ปั้นเนื้อหมึกไม่ได้ ภาพบนจอจึงใช้หมึกดิจิทัลไปก่อน เลือกหมึกอื่นแล้วเลือกกลับมาเพื่อลองใหม่")),
    [setError],
  );

  const open = s.open;
  const take = useCallback(async (f?: File | null) => f && (await open(f)) && setBox("crop"), [open, setBox]);
  /** มีหน้าต่างเปิดค้างอยู่ รูปที่วางมาต้องไม่ทับงานในนั้น หน้าจัดวางรูปเปลี่ยนรูปได้เพราะยังไม่มีอะไรให้เสีย */
  const shut = !!box && box !== "crop";
  const bring = useCallback(
    (f?: File | null) => {
      if (f && shut) setRefused((n) => n + 1);
      else void take(f);
    },
    [take, shut, setRefused],
  );
  useEffect(() => {
    const paste = (e: ClipboardEvent) =>
      bring([...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/")));
    addEventListener("paste", paste);
    return () => removeEventListener("paste", paste);
  }, [bring]);

  const most = useMemo(() => {
    if (!art) return null;
    const used = new Uint32Array(LETTERS.length);
    for (let i = 0; i < count; i++) used[art.raw[i * 4 + 2]!]!++;
    const n = Math.max(...used);
    return { ch: charOf(used.indexOf(n)), part: n / count };
  }, [art, count]);

  const [noise, setNoise] = useState<Noise>(() => ({ ...QUIET, ...read<Partial<Noise>>("noise", {}), on: false }));
  useEffect(() => {
    tune(noise);
    write("noise", noise);
  }, [noise]);

  useEffect(listenClicks, []);

  // ตัวเล็กจิ๋วหรือใหญ่มากไม่มีเครื่องจริง ดูเป็นภาพอย่างเดียว
  const flat = !!art && !onMachine(art.recipe.paper);
  const typed = useMemo(
    () => sheetOf(onMachine(recipe.paper) ? recipe.paper : { ...recipe.paper, cpi: 10 }, photo?.bitmap),
    [recipe.paper, photo],
  );
  const view = flat && tab === "type" ? "art" : tab;
  /** ใบคำสั่งที่ทำค้างไว้ตั้งแต่เปิดเว็บครั้งก่อน */
  const [left, setLeft] = useState(readLeft);
  /** ซ่อนแถบชวนพิมพ์ต่อไว้จนกว่าจะเปิดเว็บใหม่ */
  const [quiet, setQuiet] = useState(false);
  useEffect(() => onOther("guides", () => setLeft(readLeft())), []);
  const { resume } = s;
  const goLeft = useCallback(
    (id: string) => void resume(id).then((ok) => (ok ? setBox("guide") : setBox(""))),
    [resume, setBox],
  );

  const vars = {
    "--screen": tones.screen,
    "--panel": tones.panel,
    "--text": tones.text,
    "--accent": tones.accent,
    "--onaccent": readable(tones.accent),
    "--color-red-700": badOn(tones.panel),
    "--color-green-700": goodOn(tones.panel),
  } as CSSProperties;

  return (
    <div
      data-app
      data-dark={isDark(tones) || undefined}
      className="grid h-full grid-cols-[330px_minmax(0,1fr)] min-[2000px]:grid-cols-[660px_minmax(0,1fr)] bg-screen text-ink"
      style={vars}
      onDragStart={() => (own.current = true)}
      onDragEnd={() => (own.current = false)}
      onDragOver={(e) => {
        e.preventDefault();
        if (!own.current && e.dataTransfer.types.includes("Files")) setOver(true);
      }}
      onDragLeave={(e) => e.currentTarget.contains(e.relatedTarget as Node) || setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!own.current) bring(e.dataTransfer.files[0]);
        own.current = false;
      }}
    >
      <aside className="flex h-full min-h-0 flex-col border-r border-line bg-panel min-[2000px]:[zoom:1.4]">
        <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
          <div>
            <div className="flex items-baseline gap-1.5 whitespace-nowrap">
              <h1 className="text-[17px] font-semibold">{t("วาดภาพด้วยพิมพ์ดีด")}</h1>
              <span className="text-[13px] text-soft tabular-nums" data-version>
                {VERSION}
              </span>
            </div>
            <p className="text-[13px] text-soft">{t("พัฒนาโดย สิรวิชญ์ เผ่าผา")}</p>
          </div>
          <div className="grid grid-cols-[auto_auto] items-center gap-x-1.5 gap-y-2">
            <Languages size={15} className="text-soft" />
            <div role="group" aria-label={t("ภาษาของหน้าเว็บ")} className="flex items-center gap-1.5">
              {LANGS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  className="btn min-h-7 grow px-1.5 py-0 text-[13px]"
                  aria-pressed={speak === l.id}
                  onClick={() => setLang(l.id)}
                >
                  {l.name}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn col-start-2 min-h-7 px-2 py-0 text-[13px]"
              aria-pressed={!!tones.night}
              onClick={() => setTones(flipNight(tones))}
            >
              <Moon size={15} /> {t("โหมดมืด")}
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <Panel
            {...{ glyphs, noise, setNoise, photo, recipe, tones, setTones, seeds, now }}
            set={(f) => setRecipe((r) => ({ ...r, ...f(r) }))}
            most={most}
            openSeed={(seed) => void s.openSeed(seed)}
            dropSeed={s.drop}
            pickFile={() => file.current?.click()}
            openCrop={() => setBox("crop")}
            openTone={() => setBox("tone")}
            wipe={() => {
              setLeft([]);
              setTab("type");
              s.wipe();
            }}
            reroll={(seed) => {
              const r = { ...recipe, seed };
              setRecipe(r);
              if (photo) void run(photo, r);
            }}
          />
        </div>
        <div className="space-y-2 border-t border-line p-4">
          {art && (
            <>
              <Pick
                pairs
                label={t("ระดับความเหมือน")}
                value={s.level}
                items={LEVELS.map((l) => ({ ...l, name: t(l.name), icon: LEVEL_ICONS[l.id] }))}
                onChange={s.pickLevel}
              />
              <Slide
                name={t("ความเหมือน")}
                tip="like"
                home={1}
                value={count / art.count}
                min={0.005}
                step={0.005}
                show={t("{p}% พิมพ์ {n} ครั้ง", {
                  p: Math.round(likeAt(art.curve, count) * 100),
                  n: count.toLocaleString(),
                })}
                onChange={s.setShare}
              />
            </>
          )}
          {(stale || !art) && !busy && photo && isTight(blank.w, blank.h) && (
            <p className="flex items-start gap-2 rounded-md bg-tint px-2.5 py-1.5" data-tight>
              <TriangleAlert size={18} className="mt-0.5 shrink-0 text-accent" />
              {t("ขนาดนี้ใช้แรมราว {gb} GB เครื่องนี้อาจไม่พอ ปิดโปรแกรมอื่นก่อน แล้วเปิดหน้านี้ค้างไว้จนวาดเสร็จ", {
                gb: gigs(blank.w, blank.h).toFixed(1),
              })}
            </p>
          )}
          {busy && (
            <p className="mb-1.5 text-center text-soft">
              <Since from={busy.since} />
            </p>
          )}
          <button
            type="button"
            className={stale || !art ? "btn-main w-full" : "btn w-full"}
            disabled={!photo || !glyphs || !!busy}
            onClick={() => photo && void run(photo, recipe)}
          >
            {busy ? <LoaderCircle size={18} className="animate-spin" /> : <PenLine size={18} />}
            {busy
              ? busy.count
                ? t("กำลังวาด {n} ตัวอักษร", { n: busy.count.toLocaleString() })
                : t("กำลังวาด ดูแสงเงาก่อน {n}%", { n: Math.floor(busy.looked * 100) })
              : !photo
                ? t("เลือกรูปก่อนวาด")
                : !art
                  ? t("วาดภาพ")
                  : stale
                    ? t("วาดใหม่ตามค่าที่ปรับ")
                    : t("ภาพนี้วาดตามค่าปัจจุบันแล้ว")}
          </button>
        </div>
      </aside>

      <main className="flex min-h-0 min-w-0 flex-col">
        <header className="max-[1400px]:[&_.btn]:px-2 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-panel px-4 py-2">
          <div role="tablist" aria-label={t("มุมมอง")} className="flex gap-2">
            {TABS.map((x) => {
              const why =
                x.id === "type" ? flat && t("ตัวขนาดนี้ไม่มีในพิมพ์ดีดจริง เลือกขนาดปกติหรือเล็กแล้ววาดใหม่") : !art && t("วาดภาพก่อน");
              return (
                <button
                  key={x.id}
                  type="button"
                  role="tab"
                  className="btn"
                  aria-selected={view === x.id}
                  tabIndex={view === x.id ? 0 : -1}
                  aria-controls="view"
                  onKeyDown={walkTabs}
                  disabled={!!why}
                  title={why || undefined}
                  onClick={() => setTab(x.id)}
                >
                  <x.icon size={17} /> {t(x.name)}
                </button>
              );
            })}
          </div>
          <div className="flex gap-2">
            <a href="slides.html" target="_blank" rel="noreferrer" className="btn">
              <CircleHelp size={18} /> {t("ดูว่าทำงานยังไง")}
            </a>
            <button
              type="button"
              className="btn"
              disabled={!art || !!busy}
              title={!art ? t("วาดภาพก่อน") : busy ? t("รอวาดให้เสร็จก่อน") : undefined}
              onClick={() => setBox("guide")}
            >
              <ListChecks size={18} /> {t("ใบคำสั่งพิมพ์")}
            </button>
            <button
              type="button"
              className="btn"
              disabled={!art}
              title={art ? undefined : t("วาดภาพก่อน")}
              onClick={() => {
                out.reset();
                setBox("export");
              }}
            >
              {going === null ? <Download size={18} /> : <LoaderCircle size={18} className="animate-spin" />}
              {going === null ? t("ส่งออก") : t("ส่งออก {n}%", { n: going })}
            </button>
          </div>
        </header>
        {out.state.at === "bad" && box !== "export" && <Alert text={out.state.text} onClose={out.reset} />}
        {error && <Alert text={t(error)} onClose={() => setError("")} />}
        {s.bin && (
          <p role="status" className="flex flex-wrap items-center gap-3 bg-tint px-4 py-2" data-bin>
            <Eraser size={18} className="shrink-0" />
            <span className="grow">
              {t("ล้างแล้ว {what}", {
                what: [
                  t("รูป ภาพที่วาด ค่าที่ตั้ง และ seed ทั้งหมด"),
                  s.bin.desk && t("แผ่นที่พิมพ์เอง"),
                  s.bin.guide && t("ที่ติ๊กไว้ในใบคำสั่ง"),
                ]
                  .filter(Boolean)
                  .join(" · "),
              })}
              <span className="ml-3 text-soft">{t("เอากลับคืนได้จนกว่าจะเปิดรูปใหม่หรือปิดเว็บ")}</span>
            </span>
            <button
              type="button"
              className="btn min-h-8 py-0"
              onClick={() => void s.bin?.back().then(() => setLeft(readLeft()))}
            >
              <Undo2 size={17} /> {t("เอากลับคืน")}
            </button>
            <button type="button" className="btn min-h-8 py-0" onClick={s.forget}>
              <X size={16} /> {t("ไม่เอากลับแล้ว")}
            </button>
          </p>
        )}
        {!quiet && box !== "guide" && (
          <LeftBar
            list={left}
            off={!s.ready || !!busy}
            onGo={goLeft}
            onList={() => setBox("left")}
            onHide={() => setQuiet(true)}
          />
        )}
        <div
          id="view"
          role="tabpanel"
          aria-label={t(TABS.find((x) => x.id === view)!.name)}
          className="relative min-h-0 flex-1"
        >
          {busy && <Making tones={tones} {...busy} />}
          {glyphs && !flat && (
            <Typing
              key={s.epoch}
              {...{ art, count, blank, tones, noise, setNoise }}
              own={typed}
              glyphs={art?.glyphs ?? glyphs}
              hidden={view !== "type"}
              rest={!!busy || !!box}
              ready={s.ready}
            />
          )}
          {art && view !== "type" && <Compare {...{ art, count, tones }} look={view} />}
        </div>
      </main>

      {refused > 0 && (
        <Notice key={refused} onEnd={() => setRefused(0)}>
          {t("ปิดหน้าต่างนี้ก่อน แล้วค่อยวางรูปใหม่")}
        </Notice>
      )}
      {over && !shut && (
        <div className="pointer-events-none fixed inset-3 z-10 grid place-items-center rounded-2xl border-4 border-dashed border-accent bg-panel/80 text-2xl font-semibold">
          {t("วางรูปตรงนี้")}
        </div>
      )}
      <input
        ref={file}
        type="file"
        accept="image/*"
        hidden
        data-file
        onChange={(e) => {
          void take(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {box === "crop" && photo && (
        <CropBox
          key={photo.key}
          {...{ photo }}
          paper={recipe.paper}
          crop={recipe.crop}
          onClose={() => setBox("")}
          onDone={(crop) => {
            const r = { ...recipe, crop };
            setRecipe(r);
            setBox("");
            void run(photo, r);
          }}
          onTone={(crop) => {
            setRecipe({ ...recipe, crop });
            setBox("tone");
          }}
        />
      )}
      {box === "tone" && photo && (
        <ToneBox
          key={photo.key}
          {...{ photo, recipe }}
          onClose={() => setBox("")}
          onDone={(d) => {
            const r = { ...recipe, ...d };
            setRecipe(r);
            setBox("");
            void run(photo, r);
          }}
        />
      )}
      {box === "guide" && art && !art.recipe.real && (
        <Typeable
          {...{ art, count, tones }}
          countOf={s.countOf}
          onClose={() => setBox("")}
          onUse={s.adopt}
          onGo={goLeft}
        />
      )}
      {box === "guide" && art?.recipe.real && (
        <GuideView
          {...{ art, count, tones }}
          onTick={s.keepGuide}
          onGo={goLeft}
          onClose={() => {
            setBox("");
            const rest = readLeft();
            setLeft(rest);
            setQuiet(rest.length < 2); // ใบเดียวคือใบที่เพิ่งปิด ไม่ต้องชวนซ้ำ
          }}
        />
      )}
      {box === "left" && (
        <LeftList
          list={left}
          off={!s.ready || !!busy}
          onGo={goLeft}
          onDrop={(id) => {
            dropLeft(id);
            setLeft(readLeft());
          }}
          onClose={() => setBox("")}
        />
      )}
      {box === "export" && art && <Export {...{ art, count, tones, out }} onClose={() => setBox("")} />}
    </div>
  );
}
