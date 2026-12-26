// หน้าเดียวของโปรแกรม แผงตั้งค่าซ้าย ภาพขวา
import { Download, LoaderCircle, PenLine, TriangleAlert, X } from "lucide-react";
import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import { FIRST_TONES, read, readable, type Tones, write } from "./lib/keep";
import { Slide } from "./ui/bits";
import { Compare, type Look } from "./ui/Compare";
import { CropBox } from "./ui/CropBox";
import { Export } from "./ui/Export";
import { Panel } from "./ui/Panel";
import { Typing } from "./ui/Typing";
import { useStudio } from "./ui/useStudio";

const TABS: { id: "type" | Look; name: string }[] = [
  { id: "type", name: "เครื่องพิมพ์ดีด" },
  { id: "art", name: "ภาพที่พิมพ์" },
  { id: "pair", name: "เทียบคู่กัน" },
  { id: "wipe", name: "เทียบแบบเลื่อน" },
];
export function App() {
  const s = useStudio();
  const { glyphs, photo, recipe, setRecipe, seeds, now, art, busy, error, setError, run, share, setShare } = s;
  const [tones, setTones] = useState<Tones>(() => ({ ...FIRST_TONES, ...read("tones", {}) }));
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("type");
  const [box, setBox] = useState<"" | "crop" | "export">("");
  const [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const { count, stale, blank } = s;
  useEffect(() => void write("tones", tones), [tones]);

  const open = s.open;
  const take = useCallback(async (f?: File | null) => f && (await open(f)) && setBox("crop"), [open]);
  useEffect(() => {
    const paste = (e: ClipboardEvent) =>
      void take([...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/")));
    addEventListener("paste", paste);
    return () => removeEventListener("paste", paste);
  }, [take]);

  const vars = {
    "--screen": tones.screen,
    "--panel": tones.panel,
    "--text": tones.text,
    "--accent": tones.accent,
    "--onaccent": readable(tones.accent),
  } as CSSProperties;

  return (
    <div
      className="grid h-full grid-cols-[330px_1fr] bg-screen text-ink"
      style={vars}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e) => e.currentTarget.contains(e.relatedTarget as Node) || setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        void take(e.dataTransfer.files[0]);
      }}
    >
      <aside className="flex min-h-0 flex-col border-r border-line bg-panel">
        <h1 className="border-b border-line px-4 py-3 text-lg font-semibold">วาดภาพด้วยพิมพ์ดีด</h1>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <Panel
            {...{ photo, recipe, tones, setTones, seeds, now }}
            set={(f) => setRecipe((r) => ({ ...r, ...f(r) }))}
            openSeed={({ seed, knobs, paper, crop }) => {
              const r = { seed, knobs, paper, crop };
              setRecipe(r);
              if (photo) void run(photo, r);
            }}
            dropSeed={s.drop}
            pickFile={() => file.current?.click()}
            openCrop={() => setBox("crop")}
            reroll={(seed) => {
              const r = { ...recipe, seed };
              setRecipe(r);
              if (photo) void run(photo, r);
            }}
          />
        </div>
        <div className="space-y-2 border-t border-line p-4">
          {art && (
            <Slide
              name="ความเหมือน"
              hint="ลดลงแล้วพิมพ์น้อยครั้ง เหลือแต่ส่วนสำคัญ"
              value={share}
              min={0.02}
              show={`พิมพ์ ${count.toLocaleString()} ครั้ง`}
              onChange={setShare}
            />
          )}
          <button
            type="button"
            className={stale || !art ? "btn-main w-full" : "btn w-full"}
            disabled={!photo || !glyphs || !!busy}
            onClick={() => photo && void run(photo, recipe)}
          >
            {busy ? <LoaderCircle size={18} className="animate-spin" /> : <PenLine size={18} />}
            {busy
              ? `กำลังวาด ${busy.count.toLocaleString()} ตัวอักษร`
              : !photo
                ? "เลือกรูปก่อนวาด"
                : !art
                  ? "วาดภาพ"
                  : stale
                    ? "วาดใหม่ตามค่าที่ปรับ"
                    : "ภาพนี้วาดตามค่าปัจจุบันแล้ว"}
          </button>
        </div>
      </aside>

      <main className="flex min-h-0 min-w-0 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-panel px-4 py-2">
          <div role="tablist" aria-label="มุมมอง" className="flex gap-1.5">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                className="btn"
                aria-selected={tab === t.id}
                disabled={t.id !== "type" && !art}
                title={t.id !== "type" && !art ? "วาดภาพก่อน" : undefined}
                onClick={() => setTab(t.id)}
              >
                {t.name}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn"
            disabled={!art}
            title={art ? undefined : "วาดภาพก่อน"}
            onClick={() => setBox("export")}
          >
            <Download size={18} /> ส่งออก
          </button>
        </header>
        {error && (
          <p role="alert" className="flex items-center gap-2 bg-red-50 px-4 py-2 text-red-800">
            <TriangleAlert size={18} className="shrink-0" /> <span className="grow">{error}</span>
            <button
              type="button"
              className="cursor-pointer rounded p-1 hover:bg-red-100"
              aria-label="ปิดข้อความนี้"
              onClick={() => setError("")}
            >
              <X size={16} />
            </button>
          </p>
        )}
        <div className="min-h-0 flex-1">
          {glyphs && <Typing {...{ art, count, blank, glyphs, tones }} hidden={tab !== "type"} />}
          {glyphs && art && tab !== "type" && <Compare {...{ art, count, glyphs, tones }} look={tab} />}
        </div>
      </main>

      {over && (
        <div className="pointer-events-none fixed inset-3 z-10 grid place-items-center rounded-2xl border-4 border-dashed border-accent bg-panel/80 text-2xl font-semibold">
          วางรูปตรงนี้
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
        />
      )}
      {box === "export" && art && <Export {...{ art, count, tones }} onClose={() => setBox("")} />}
    </div>
  );
}
