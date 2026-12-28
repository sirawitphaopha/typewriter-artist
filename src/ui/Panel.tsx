// แผงซ้าย ตั้งค่าก่อนวาด
import {
  Clock,
  CloudRain,
  Contrast,
  Crop as CropIcon,
  Dices,
  Droplet,
  Eraser,
  Flame,
  Grid3x3,
  Hand,
  Image,
  ImageUp,
  Moon,
  Move,
  Palette,
  SlidersHorizontal,
  Sprout,
  SunMoon,
  Type,
  type LucideIcon,
  Volume2,
  VolumeX,
} from "lucide-react";
import { COLORS, resetTones, newSeed, type Seed, type Tones } from "../lib/keep";
import { t } from "../lib/lang";
import { lettersOf } from "../lib/letters";
import { KNOBS, onMachine } from "../lib/paper";
import { openLetters, type Recipe, START } from "../lib/recipe";
import type { Glyphs } from "../lib/ink";
import { INK_KINDS } from "../lib/ink";
import { Fold, Pick, Section, Slide } from "./bits";
import { BEDS, type Noise, QUIET } from "../scene/sound";
import { Info } from "./Info";
import { InkPick } from "./InkPick";
import { Letters } from "./Letters";
import { Num, namedBy } from "./parts";
import { PaperPart } from "./PaperPart";
import { PhotoView } from "./PhotoView";
import { Presets } from "./Presets";
import { Themes } from "./Themes";
import { Seeds } from "./Seeds";
import { Tint } from "./Tint";
import type { Photo } from "./useArt";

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
  rain: CloudRain,
  fire: Flame,
  clock: Clock,
  night: Moon,
};
const named = namedBy(ICONS);

export function Panel(p: Props) {
  const { photo, recipe, set, tones, noise } = p;
  const hand = (v: Partial<Recipe["hand"]>) => set((r) => ({ hand: { ...r.hand, ...v } }));
  const machine = onMachine(recipe.paper);
  return (
    <>
      <Section icon={Image} title={t("รูป")}>
        {photo && <PhotoView key={photo.key} photo={photo} />}
        {photo && (
          <p className="truncate text-soft" title={photo.name}>
            {photo.name} {photo.bitmap.width.toLocaleString()} × {photo.bitmap.height.toLocaleString()}
          </p>
        )}
        <div className="grid grid-cols-2 gap-2 [&_.btn]:px-2">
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

      <PaperPart {...{ photo, recipe, set }} />

      <Section icon={SlidersHorizontal} title={t("หน้าตาภาพ")} tip="presets">
        <Presets value={recipe} set={(v) => set((r) => ({ ...v, color: { ...r.color, ...v.color } }))} />
        {KNOBS.map((k) => (
          <Slide
            key={k.id}
            name={t(k.name)}
            tip={k.id}
            value={recipe.knobs[k.id]}
            home={START.knobs[k.id]}
            onChange={(v) => set((r) => ({ knobs: { ...r.knobs, [k.id]: v } }))}
          />
        ))}
      </Section>

      <Fold icon={Grid3x3} title="วิธีวางตัวอักษร" now={recipe.real ? t("พิมพ์ตามได้จริง") : t("วางอิสระ")}>
        <div role="group" aria-label={t("วิธีวางตัวอักษร")} className="flex flex-wrap gap-2">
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
        <div className="flex items-start gap-1.5 text-soft">
          <p>
            {t(
              recipe.real
                ? "วางได้เฉพาะตำแหน่งที่คนพิมพ์ตามได้ เยื้องครั้งละครึ่งช่องหรือครึ่งบรรทัด ทับได้ไม่เกินสองครั้ง ภาพหยาบลงแลกกับพิมพ์ได้จริง วาดแล้วเปิดใบคำสั่งพิมพ์ที่มุมขวาบน"
                : "วางตรงไหนก็ได้ละเอียดทีละจุด ภาพละเอียดที่สุด แต่ถ้าพิมพ์กับเครื่องจริงต้องจัดกระดาษใหม่เป็นร้อยรอบ",
            )}
          </p>
          <Info id="place" />
        </div>
      </Fold>

      <Fold
        icon={Contrast}
        title="แปลงสีเป็นขาวดำ"
        now={t("ดูความต่างสี {n}%", { n: Math.round(recipe.color.split * 100) })}
      >
        <Tint photo={photo} value={recipe} set={(v) => set(() => v)} />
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
          tip="hand"
          home={START.hand.light}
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
        <InkPick letters={recipe.letters} tones={tones} set={(t) => p.setTones({ ...tones, ...t })} />
      </Fold>

      <Fold icon={Volume2} title="เสียง" now={noise.on ? t("เปิดอยู่") : t("ปิดอยู่")}>
        <Slide
          name={t("เสียงปุ่มบนเว็บ")}
          hint={t("เสียงแป้นแมคคานิคอลตอนกดปุ่ม เลื่อนซ้ายสุดคือปิด")}
          value={noise.clicks}
          home={QUIET.clicks}
          show={noise.clicks > 0 ? undefined : t("ปิดอยู่")}
          onChange={(clicks) => p.setNoise({ ...noise, clicks })}
        />
        <span>{t("เสียงเครื่องพิมพ์ดีด")}</span>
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
          home={QUIET.machine}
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
          home={QUIET.level}
          onChange={(level) => p.setNoise({ ...noise, level })}
        />
        <p className="text-soft">{t("ตั้งความเร็วไม่เกิน 60 ครั้งต่อวินาที จะได้ยินครบทุกจังหวะ เคาะ เว้นวรรค ปัดแคร่ และใส่กระดาษ")}</p>
      </Fold>

      <Section icon={Sprout} title="Seed" tip="seed">
        <div className="flex gap-2">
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
        <Themes tones={tones} set={p.setTones} />
        <h3 className="pt-1 font-semibold">{t("แต่งสีเอง")}</h3>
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
                onChange={(e) => p.setTones({ ...tones, [c.id]: e.target.value, own: tones.own || c.id === "body" })}
              />
            </label>
          ))}
        </div>
        <button type="button" className="btn w-full" onClick={() => p.setTones(resetTones(tones))}>
          <Palette size={18} /> {t("คืนสีตั้งต้น")}
        </button>
      </Section>
    </>
  );
}
