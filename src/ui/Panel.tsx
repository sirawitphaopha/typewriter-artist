// แผงซ้าย ตั้งค่าก่อนวาด
import {
  Building2,
  Clock,
  CloudRain,
  Contrast,
  Crop as CropIcon,
  Dices,
  Droplet,
  Eraser,
  File,
  Flame,
  Grid3x3,
  Hand,
  Image,
  ImageUp,
  Moon,
  Move,
  Palette,
  RectangleHorizontal,
  RectangleVertical,
  Ruler,
  SlidersHorizontal,
  Sprout,
  Square,
  SunMoon,
  Type,
  type LucideIcon,
  User,
  Volume2,
  VolumeX,
} from "lucide-react";
import { COLORS, FIRST_COLORS, newSeed, type Seed, type Tones } from "../lib/keep";
import { t } from "../lib/lang";
import { lettersOf } from "../lib/letters";
import { clamp, KNOBS, onMachine, PAPERS, type Paper, PRESETS, sheetOf, SIZES, tooBig } from "../lib/paper";
import { openLetters, type Recipe } from "../lib/recipe";
import type { Glyphs } from "../lib/ink";
import { INK_KINDS } from "../lib/ink";
import { Fold, Pick, Section, Slide } from "./bits";
import { BEDS, type Noise } from "../scene/sound";
import { InkPick } from "./InkPick";
import { Letters } from "./Letters";
import { Seeds } from "./Seeds";
import { Tint } from "./Tint";
import type { Photo } from "./useArt";

const TURNS = [
  { id: "auto", name: "ตามรูป", icon: Image },
  { id: "tall", name: "ตั้ง", icon: RectangleVertical },
  { id: "wide", name: "นอน", icon: RectangleHorizontal },
] as const;
const PLACES = [
  { id: 0, name: "วางอิสระ", icon: Move },
  { id: 1, name: "พิมพ์ตามได้จริง", icon: Grid3x3 },
] as const;
const ONOFF = [
  { id: 1, name: "เปิด", icon: Volume2 },
  { id: 0, name: "ปิด", icon: VolumeX },
] as const;
const HANDS = [
  { id: "fit", name: "เข้ากับภาพ", icon: Contrast },
  { id: "random", name: "สุ่มแบบคนพิมพ์", icon: Dices },
] as const;

type Props = {
  noise: Noise;
  setNoise: (n: Noise) => void;
  glyphs: Glyphs | null;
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
  openTone: () => void;
  wipe: () => void;
  reroll: (seed: number) => void;
  /** ตัวที่ภาพนี้ใช้มากที่สุด */
  most: { ch: string; part: number } | null;
};
/** ไอคอนของตัวเลือกที่รายการอยู่ไฟล์อื่น */
const ICONS: Record<string, LucideIcon> = {
  square: Square,
  photo: Image,
  custom: Ruler,
  view: Building2,
  face: User,
  rain: CloudRain,
  fire: Flame,
  clock: Clock,
  night: Moon,
};
/** ชื่อของตัวเลือกตามภาษาที่ใช้ กับไอคอนถ้ามี */
const named = <T extends { id: string | number; name: string; icon?: LucideIcon }>(list: readonly T[]) =>
  list.map((x) => ({ ...x, name: t(x.name), icon: x.icon ?? ICONS[x.id] }));

export function Panel(p: Props) {
  const { photo, recipe, set, tones, noise } = p;
  const paper = (v: Partial<Paper>) => set((r) => ({ paper: { ...r.paper, ...v } }));
  const hand = (v: Partial<Recipe["hand"]>) => set((r) => ({ hand: { ...r.hand, ...v } }));
  const machine = onMachine(recipe.paper);
  const preset = PRESETS.find((x) => KNOBS.every((k) => x.knobs[k.id] === recipe.knobs[k.id]))?.id ?? "";
  return (
    <>
      <Section icon={Image} title={t("รูป")}>
        {photo && (
          <div className="grid h-36 place-items-center overflow-hidden bg-[color-mix(in_oklab,var(--text)_8%,var(--panel))]">
            <img src={photo.url} alt={photo.name} className="max-h-36 max-w-full" />
          </div>
        )}
        {photo && (
          <p className="truncate text-soft" title={photo.name}>
            {photo.name} {photo.bitmap.width.toLocaleString()} × {photo.bitmap.height.toLocaleString()}
          </p>
        )}
        <div className="grid grid-cols-2 gap-1.5">
          <button type="button" className={photo ? "btn" : "btn-main col-span-2"} onClick={p.pickFile}>
            <ImageUp size={18} /> {photo ? t("เปลี่ยนรูป") : t("เลือกรูป")}
          </button>
          {photo && (
            <>
              <button type="button" className="btn" onClick={p.openCrop}>
                <CropIcon size={18} /> {t("ครอปรูป")}
              </button>
              <button type="button" className="btn col-span-2" onClick={p.openTone}>
                <SunMoon size={18} /> {t("ปรับสีและแสงเงา")}
              </button>
            </>
          )}
          {(photo || p.seeds.length > 0) && (
            <button type="button" className="btn col-span-2" onClick={p.wipe}>
              <Eraser size={18} /> {t("ล้างทั้งหมด เริ่มใหม่")}
            </button>
          )}
        </div>
        {!photo && <p className="text-soft">{t("ลากรูปมาวางบนหน้านี้ หรือกด Ctrl V วางรูปที่คัดลอกไว้ก็ได้")}</p>}
      </Section>

      <Section icon={File} title={t("กระดาษ")}>
        <Pick
          label={t("ขนาดกระดาษ")}
          value={recipe.paper.id}
          items={named(PAPERS)}
          onChange={(id) =>
            set((r) => ({
              paper: { ...r.paper, id },
              // กระดาษตามรูปไม่ต้องมีขอบขาว กลับมากระดาษปกติก็คืนขอบให้
              crop:
                (id === "photo") !== (r.paper.id === "photo") && r.crop.mode === "fit"
                  ? { ...r.crop, margin: id === "photo" ? 0 : 10 }
                  : r.crop,
            }))
          }
        />
        {recipe.paper.id === "custom" && (
          <div className="grid grid-cols-2 gap-2">
            {(["กว้าง (mm)", "สูง (mm)"] as const).map((name, i) => (
              <label key={name}>
                {t(name)}
                <Num
                  label={t(name)}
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
        )}
        {recipe.paper.id === "photo" && (
          <label className="flex items-center justify-between gap-3">
            <span className="whitespace-nowrap">{t("ด้านยาว (mm)")}</span>
            <span className="w-28">
              <Num
                label={t("ด้านยาว (mm)")}
                value={recipe.paper.long}
                min={60}
                max={600}
                onChange={(long) => paper({ long })}
              />
            </span>
          </label>
        )}
        {["a5", "a4", "a3"].includes(recipe.paper.id) && (
          <Pick
            label={t("แนวกระดาษ")}
            value={recipe.paper.turn}
            items={named(TURNS)}
            onChange={(turn) => paper({ turn })}
          />
        )}
        <span className="block">{t("ขนาดตัวอักษร")}</span>
        <div role="group" aria-label={t("ขนาดตัวอักษร")} className="grid grid-cols-3 gap-1.5">
          {SIZES.map((s) => {
            const full = tooBig(sheetOf({ ...recipe.paper, cpi: s.id }, photo?.bitmap));
            return (
              <button
                key={s.id}
                type="button"
                className="btn px-1"
                aria-pressed={recipe.paper.cpi === s.id}
                disabled={full}
                title={
                  full ? t("กระดาษใหญ่เกินไปสำหรับตัวเล็กขนาดนี้") : t("กว้างตัวละ {mm} mm", { mm: (25.4 / s.id).toFixed(1) })
                }
                onClick={() =>
                  set((r) => ({ paper: { ...r.paper, cpi: s.id }, ...(s.real ? {} : { real: false as const }) }))
                }
              >
                {t(s.name)}
              </button>
            );
          })}
        </div>
        {!machine && (
          <p className="text-soft" data-size-note>
            {t("ตัวขนาดนี้ไม่มีในพิมพ์ดีดจริง วาดแล้วดูที่หน้าภาพที่พิมพ์ และส่งออกได้ตามปกติ")}
            {recipe.paper.cpi > 12 && ` ${t("ตัวยิ่งเล็กยิ่งวาดนาน")}`}
          </p>
        )}
      </Section>

      <Section icon={SlidersHorizontal} title={t("หน้าตาภาพ")}>
        <Pick
          label={t("ค่าสำเร็จรูป")}
          value={preset}
          items={named(PRESETS)}
          onChange={(id) => set(() => ({ knobs: { ...PRESETS.find((x) => x.id === id)!.knobs } }))}
        />
        {KNOBS.map((k) => (
          <Slide
            key={k.id}
            name={t(k.name)}
            hint={t(k.hint)}
            value={recipe.knobs[k.id]}
            onChange={(v) => set((r) => ({ knobs: { ...r.knobs, [k.id]: v } }))}
          />
        ))}
      </Section>

      <Fold icon={Grid3x3} title="วิธีวางตัวอักษร" now={recipe.real ? t("พิมพ์ตามได้จริง") : t("วางอิสระ")}>
        <div role="group" aria-label={t("วิธีวางตัวอักษร")} className="flex flex-wrap gap-1.5">
          {PLACES.map((x) => (
            <button
              key={x.id}
              type="button"
              className="btn grow"
              aria-pressed={recipe.real === !!x.id}
              disabled={!!x.id && !machine}
              title={x.id && !machine ? t("ใช้ได้กับตัวขนาดปกติกับเล็ก ซึ่งมีในพิมพ์ดีดจริง") : undefined}
              onClick={() => set(() => ({ real: !!x.id }))}
            >
              <x.icon size={17} className="shrink-0" /> {t(x.name)}
            </button>
          ))}
        </div>
        <p className="text-soft">
          {t(
            recipe.real
              ? "วางได้เฉพาะตำแหน่งที่คนพิมพ์ตามได้ เยื้องครั้งละครึ่งช่องหรือครึ่งบรรทัด ทับได้ไม่เกินสองครั้ง ภาพหยาบลงแลกกับพิมพ์ได้จริง วาดแล้วเปิดใบคำสั่งพิมพ์ที่มุมขวาบน"
              : "วางตรงไหนก็ได้ละเอียดทีละจุด ภาพละเอียดที่สุด แต่ถ้าพิมพ์กับเครื่องจริงต้องจัดกระดาษใหม่เป็นร้อยรอบ",
          )}
        </p>
      </Fold>

      <Fold
        icon={Contrast}
        title="แปลงสีเป็นขาวดำ"
        now={t("ดูความต่างสี {n}%", { n: Math.round(recipe.color.split * 100) })}
      >
        <Tint photo={photo} color={recipe.color} set={(v) => set((r) => ({ color: { ...r.color, ...v } }))} />
      </Fold>

      <Fold
        icon={Hand}
        title="น้ำหนักมือ"
        now={t(recipe.real ? "หนักกับเบา" : HANDS.find((h) => h.id === recipe.hand.mode)!.name)}
      >
        {recipe.real ? (
          <p className="text-soft">{t("แบบพิมพ์ตามได้จริงใช้แค่หนักกับเบา เพราะมือคนคุมได้แค่นั้น")}</p>
        ) : (
          <Pick
            label={t("แบบน้ำหนักมือ")}
            value={recipe.hand.mode}
            items={named(HANDS)}
            onChange={(mode) => hand({ mode })}
          />
        )}
        <Slide
          name={recipe.real ? t("มือเบาเข้มแค่ไหน") : t("เบาสุดได้แค่ไหน")}
          hint={t("น้อยลงแล้วส่วนสว่างไล่เนียนขึ้น มากขึ้นแล้วทุกตัวเข้มชัด")}
          value={recipe.hand.light}
          min={0.1}
          disabled={!recipe.real && recipe.hand.mode === "random"}
          show={!recipe.real && recipe.hand.mode === "random" ? t("ใช้กับแบบเข้ากับภาพ") : undefined}
          onChange={(light) => hand({ light })}
        />
      </Fold>

      <Fold
        icon={Type}
        title="ตัวอักษร"
        now={t("ใช้ {n} จาก {all} ตัว", {
          n: openLetters(recipe.letters).length,
          all: lettersOf(recipe.letters.script).length,
        })}
      >
        <Letters
          letters={recipe.letters}
          set={(v) => set((r) => ({ letters: { ...r.letters, ...v } }))}
          most={p.most}
        />
      </Fold>

      <Fold icon={Droplet} title="หมึก" now={t(INK_KINDS.find((k) => k.id === tones.kind)!.name)}>
        <InkPick glyphs={p.glyphs} tones={tones} set={(t) => p.setTones({ ...tones, ...t })} />
      </Fold>

      <Fold icon={Volume2} title="เสียง" now={noise.on ? t("เปิดอยู่") : t("ปิดอยู่")}>
        <Pick
          label={t("เปิดปิดเสียง")}
          value={noise.on ? 1 : 0}
          items={named(ONOFF)}
          onChange={(v) => p.setNoise({ ...noise, on: v === 1 })}
        />
        <Slide
          name={t("เสียงเครื่อง")}
          value={noise.machine}
          disabled={!noise.on}
          onChange={(machine) => p.setNoise({ ...noise, machine })}
        />
        <span>{t("เสียงคลอ")}</span>
        <Pick
          label={t("เสียงคลอ")}
          value={noise.bed}
          items={named(BEDS)}
          onChange={(bed) => p.setNoise({ ...noise, bed })}
        />
        <Slide
          name={t("ความดังเสียงคลอ")}
          value={noise.level}
          disabled={!noise.on || !noise.bed}
          onChange={(level) => p.setNoise({ ...noise, level })}
        />
        <p className="text-soft">{t("ตั้งความเร็วไม่เกิน 60 ครั้งต่อวินาที จะได้ยินครบทุกจังหวะ เคาะ เว้นวรรค ปัดแคร่ และใส่กระดาษ")}</p>
      </Fold>

      <Section icon={Sprout} title="Seed">
        <div className="flex gap-1.5">
          <Num
            label={t("เลข seed")}
            value={recipe.seed}
            min={0}
            max={4_294_967_295}
            onChange={(seed) => set(() => ({ seed }))}
          />
          <button
            type="button"
            className="btn"
            disabled={!photo}
            title={photo ? t("ได้ตัวอักษรอีกชุดจากรูปเดิม") : t("เลือกรูปก่อน")}
            onClick={() => p.reroll(newSeed())}
          >
            <Dices size={18} /> {t("สุ่มใหม่")}
          </button>
        </div>
        <Seeds list={p.seeds} now={p.now} photoKey={photo?.key ?? ""} onOpen={p.openSeed} onDrop={p.dropSeed} />
      </Section>

      <Section icon={Palette} title={t("สี")}>
        <div className="grid gap-1">
          {COLORS.map((c) => (
            <label
              key={c.id}
              className="flex cursor-pointer items-center justify-between rounded-md px-1 hover:bg-tint"
            >
              {t(c.name)}
              <input
                type="color"
                aria-label={t(c.name)}
                className="h-8 w-14 cursor-pointer"
                value={tones[c.id]}
                onChange={(e) => p.setTones({ ...tones, [c.id]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <button type="button" className="btn w-full" onClick={() => p.setTones({ ...tones, ...FIRST_COLORS })}>
          <Palette size={18} /> {t("คืนสีตั้งต้น")}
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
