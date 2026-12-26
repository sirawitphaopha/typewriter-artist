// แผงซ้าย ตั้งค่าก่อนวาด
import { Crop as CropIcon, Dices, ImageUp, Palette } from "lucide-react";
import { COLORS, FIRST_TONES, newSeed, type Recipe, type Seed, type Tones } from "../lib/keep";
import { clamp, KNOBS, PAPERS, type Paper, PRESETS } from "../lib/paper";
import { Pick, Section, Slide } from "./bits";
import { Seeds } from "./Seeds";
import type { Photo } from "./useArt";

const TURNS = [
  { id: "auto", name: "ตามรูป" },
  { id: "tall", name: "ตั้ง" },
  { id: "wide", name: "นอน" },
] as const;
const SIZES = [
  { id: 10, name: "ปกติ" },
  { id: 12, name: "เล็ก" },
] as const;

type Props = {
  photo: Photo | null;
  recipe: Recipe;
  /** แก้จากค่าล่าสุดเสมอ กดหลายปุ่มติดกันแล้วไม่หาย */
  set: (f: (r: Recipe) => Partial<Recipe>) => void;
  tones: Tones;
  setTones: (t: Tones) => void;
  seeds: Seed[];
  now: string;
  openSeed: (s: Seed) => void;
  dropSeed: (id: string) => void;
  pickFile: () => void;
  openCrop: () => void;
  reroll: (seed: number) => void;
};
export function Panel(p: Props) {
  const { photo, recipe, set, tones } = p;
  const paper = (v: Partial<Paper>) => set((r) => ({ paper: { ...r.paper, ...v } }));
  const preset = PRESETS.find((x) => KNOBS.every((k) => x.knobs[k.id] === recipe.knobs[k.id]))?.id ?? "";
  return (
    <>
      <Section title="รูป">
        {photo && (
          <div className="grid h-36 place-items-center overflow-hidden bg-[color-mix(in_oklab,var(--text)_8%,var(--panel))]">
            <img src={photo.url} alt={photo.name} className="max-h-36 max-w-full" />
          </div>
        )}
        {photo && (
          <p className="truncate text-soft" title={photo.name}>
            {photo.name} ขนาด {photo.bitmap.width.toLocaleString()} × {photo.bitmap.height.toLocaleString()}
          </p>
        )}
        <div className="flex gap-1.5">
          <button type="button" className={photo ? "btn grow" : "btn-main grow"} onClick={p.pickFile}>
            <ImageUp size={18} /> {photo ? "เปลี่ยนรูป" : "เลือกรูป"}
          </button>
          {photo && (
            <button type="button" className="btn grow" onClick={p.openCrop}>
              <CropIcon size={18} /> ครอปรูป
            </button>
          )}
        </div>
        {!photo && <p className="text-soft">ลากรูปมาวางบนหน้านี้ หรือกด Ctrl V วางรูปที่คัดลอกไว้ก็ได้</p>}
      </Section>

      <Section title="กระดาษ">
        <Pick label="ขนาดกระดาษ" value={recipe.paper.id} items={PAPERS} onChange={(id) => paper({ id })} />
        {recipe.paper.id === "custom" ? (
          <div className="grid grid-cols-2 gap-2">
            {(["กว้าง (mm)", "สูง (mm)"] as const).map((name, i) => (
              <label key={name}>
                {name}
                <Num
                  label={name}
                  value={recipe.paper.custom[i]!}
                  min={60}
                  max={600}
                  onChange={(v) =>
                    paper({ custom: i === 0 ? [v, recipe.paper.custom[1]] : [recipe.paper.custom[0], v] })
                  }
                />
              </label>
            ))}
          </div>
        ) : (
          recipe.paper.id !== "square" && (
            <Pick label="แนวกระดาษ" value={recipe.paper.turn} items={TURNS} onChange={(turn) => paper({ turn })} />
          )
        )}
        <div className="flex items-center justify-between gap-3">
          <span className="whitespace-nowrap">ขนาดตัวอักษร</span>
          <Pick label="ขนาดตัวอักษร" value={recipe.paper.cpi} items={SIZES} onChange={(cpi) => paper({ cpi })} />
        </div>
      </Section>

      <Section title="หน้าตาภาพ">
        <Pick
          label="ค่าสำเร็จรูป"
          value={preset}
          items={PRESETS}
          onChange={(id) => set(() => ({ knobs: { ...PRESETS.find((x) => x.id === id)!.knobs } }))}
        />
        {KNOBS.map((k) => (
          <Slide
            key={k.id}
            name={k.name}
            hint={k.hint}
            value={recipe.knobs[k.id]}
            onChange={(v) => set((r) => ({ knobs: { ...r.knobs, [k.id]: v } }))}
          />
        ))}
      </Section>

      <Section title="Seed">
        <div className="flex gap-1.5">
          <Num
            label="เลข seed"
            value={recipe.seed}
            min={0}
            max={4_294_967_295}
            onChange={(seed) => set(() => ({ seed }))}
          />
          <button
            type="button"
            className="btn"
            disabled={!photo}
            title={photo ? "ได้ตัวอักษรอีกชุดจากรูปเดิม" : "เลือกรูปก่อน"}
            onClick={() => p.reroll(newSeed())}
          >
            <Dices size={18} /> สุ่มใหม่
          </button>
        </div>
        <Seeds list={p.seeds} now={p.now} photoKey={photo?.key ?? ""} onOpen={p.openSeed} onDrop={p.dropSeed} />
      </Section>

      <Section title="สี">
        <div className="grid gap-1">
          {COLORS.map((c) => (
            <label
              key={c.id}
              className="flex cursor-pointer items-center justify-between rounded-md px-1 hover:bg-tint"
            >
              {c.name}
              <input
                type="color"
                aria-label={c.name}
                className="h-8 w-14 cursor-pointer"
                value={tones[c.id]}
                onChange={(e) => p.setTones({ ...tones, [c.id]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <button type="button" className="btn w-full" onClick={() => p.setTones(FIRST_TONES)}>
          <Palette size={18} /> คืนสีตั้งต้น
        </button>
      </Section>
    </>
  );
}

/** ช่องตัวเลข พิมพ์เกินช่วงแล้วปรับเข้าช่วงตอนออกจากช่อง */
function Num({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <input
      key={value}
      type="number"
      aria-label={label}
      className="field"
      defaultValue={value}
      {...{ min, max }}
      onBlur={(e) => {
        const v = Math.round(Number(e.target.value));
        const next = e.target.value.trim() && Number.isFinite(v) ? clamp(v, min, max) : value;
        e.target.value = String(next);
        if (next !== value) onChange(next);
      }}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
  );
}
