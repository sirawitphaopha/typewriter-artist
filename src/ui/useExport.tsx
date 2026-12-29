// งานส่งออก อยู่นอกหน้าต่าง ปิดหน้าต่างแล้วงานยังเดิน บอกได้ว่าถึงไหน และสั่งซ้อนไม่ได้
import { useCallback, useRef, useState } from "react";
import { engine } from "../engine/client";
import latinUrl from "../fonts/CourierPrime.ttf?url";
import { FINE, INK_KINDS, SHARP } from "../lib/ink";
import type { Kind } from "../lib/kinds";
import type { Tones } from "../lib/keep";
import { attach, fileDate, type Label } from "../lib/label";
import { lang, t } from "../lib/lang";
import { SCRIPTS } from "../lib/letters";
import { likeAt } from "../lib/level";
import { CELL, PAPERS, SIZES, STRIP, wideOf } from "../lib/paper";
import { faceOf, FACES, faceUrl } from "../lib/faces";
import { save } from "./save";
import { cast } from "./useMoulds";
import type { Art } from "./useArt";

/** width คือภาพกว้างกี่พิกเซล · clear คือพื้นหลังโล่ง · signed คือพิมพ์ข้อมูลใต้ภาพ */
export type Order = {
  art: Art;
  count: number;
  tones: Tones;
  kind: Kind;
  width: number;
  clear: boolean;
  signed: boolean;
};
export type State =
  { at: "idle" } | { at: "busy"; done: number } | { at: "ok"; text: string } | { at: "bad"; text: string };

/** ด้านยาวสุดที่เบราว์เซอร์ทำไฟล์ได้ เผื่อปัดเศษไว้หนึ่งพิกเซล */
const LONGEST = { webp: 16_382, other: 32_766 };
/** ขนาดของไฟล์ที่ภาพละเอียด mega ล้านพิกเซล ความสูงรวมแถบข้อมูลใต้ภาพ ทั้งไฟล์ต้องไม่เกินที่เบราว์เซอร์ทำได้ */
export function sizeOf({ w, h }: { w: number; h: number }, mega: number, kind: Kind, signed: boolean) {
  const tall = h + (signed ? w * STRIP : 0);
  const longest = (kind === "webp" ? LONGEST.webp : LONGEST.other) / Math.max(w, tall);
  const pw = Math.floor(w * Math.min(Math.sqrt((mega * 1e6) / (w * h)), longest));
  return { pw, ph: Math.round((h * pw) / w) + (signed ? Math.round(pw * STRIP) : 0) };
}

async function inline(url: string) {
  const blob = await (await fetch(url)).blob();
  return new Promise<string>((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).replace(/^data:[^;]*/, "data:font/ttf"));
    r.onerror = () => fail(new Error("อ่านฟอนต์ไม่ได้"));
    r.readAsDataURL(blob);
  });
}

const size = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.ceil(n / 1e3)} KB`);

/** วันที่แบบที่คนอ่าน ไทยใช้ พ.ศ. */
const sayDate = (d: Date) =>
  d.toLocaleString(lang() === "th" ? "th-TH" : "en-GB", { dateStyle: "long", timeStyle: "short" });

/** ข้อมูลที่ติดไปกับไฟล์ พอให้วาดซ้ำได้ภาพเดิม ยกเว้นภาพที่ระบายแปรง รอยแปรงใหญ่เกินจะติดไป บอกแค่ว่ามี */
export function labelOf(art: Art, count: number, tones: Tones): Label & { items: string[] } {
  const { recipe: r, sheet, photo } = art;
  const [w, h] = sheet.mm.map((v) => Math.round(v));
  const paint = r.tone.paint ? t("ระบายโทนเอง") : "";
  const date = new Date();
  const sized = SIZES.find((x) => x.id === r.paper.cpi);
  const face = FACES.find((f) => f.id === faceOf(r.letters));
  const items = [
    `${t("รูป")} ${photo.name}`,
    `seed ${r.seed}`,
    `${t("วันที่")} ${sayDate(date)}`,
    `${t("กระดาษ")} ${t(PAPERS.find((p) => p.id === r.paper.id)!.name)} ${w} × ${h} mm`,
    `${t("ตัวอักษร")} ${t(SCRIPTS.find((x) => x.id === r.letters.script)!.name)} ${sized ? t(sized.name) : `${wideOf(r.paper.cpi).toFixed(2)} mm`}`,
    r.letters.face && face ? `${t("ฟอนต์ไทย")} ${t(face.name)}` : "",
    t("พิมพ์ {n} ครั้ง", { n: count.toLocaleString() }),
    t("เหมือน {n}%", { n: Math.round(likeAt(art.curve, count) * 100) }),
    t(`หมึก${INK_KINDS.find((k) => k.id === tones.kind)!.name}`),
    paint,
  ].filter(Boolean);
  const text = items.join("\u2003");
  const recipe = JSON.stringify({ ...r, tone: { ...r.tone, paint: !!r.tone.paint }, count });
  return { title: `${photo.name} seed ${r.seed}`, items, text, date, seed: r.seed, recipe };
}

async function make(
  { art, count, tones, kind, width, clear, signed }: Order,
  step: (done: number) => void,
  stop: AbortSignal,
) {
  const { w, h, mm, line } = art.sheet;
  const label = labelOf(art, count, tones);
  const thai = faceOf(art.recipe.letters);
  const urls = thai ? [latinUrl, faceUrl(thai)] : [latinUrl];
  const text = kind === "svg" || kind === "html";
  // ใช้ตราหมึกชุดเดียวกับที่ดูบนจอ เปลี่ยนชนิดไฟล์แล้วไม่ต้องปั้นใหม่ ปั้นที่นี่ไม่ได้ก็ให้เธรดทำไฟล์ปั้นเอง
  const moulds =
    text || tones.kind === "digital"
      ? null
      : await cast(art.glyphs, tones.kind, width / w > 4 ? SHARP : FINE).catch(() => null);
  if (stop.aborted) return null;
  const job = {
    kind,
    moulds,
    raw: art.raw.slice(0, count * 4),
    cell: CELL,
    line,
    w,
    h,
    mm,
    ink: tones.ink,
    inkKind: tones.kind,
    paper: clear ? null : tones.paper,
    fonts: kind === "html" ? await Promise.all(urls.map(inline)) : [],
    thai,
    caption: signed ? label.text : "",
    scale: width / w,
  };
  const made = await engine.file(job, step, stop);
  if (!made) return null;
  const blob = await attach(made, kind, label);
  if (stop.aborted) return null;
  const ext = kind === "jpeg" ? "jpg" : kind;
  save(blob, `${art.photo.name}-seed${art.recipe.seed}-${fileDate(label.date)}.${ext}`);
  return blob.size;
}

export function useExport() {
  const [state, setState] = useState<State>({ at: "idle" });
  /** งานที่ทำอยู่ ว่างคือไม่มี */
  const busy = useRef<AbortController | null>(null);
  const start = useCallback(async (o: Order) => {
    if (busy.current) return;
    const mine = new AbortController();
    busy.current = mine;
    const live = () => busy.current === mine;
    setState({ at: "busy", done: 0 });
    try {
      const n = await make(o, (done) => live() && setState({ at: "busy", done }), mine.signal);
      if (n === null || !live()) return;
      setState({ at: "ok", text: t("ส่งออกแล้ว ขนาดไฟล์ {size}", { size: size(n) }) });
    } catch (e) {
      if (live())
        setState({ at: "bad", text: `${t("ส่งออกไม่สำเร็จ")} ${t(e instanceof Error ? e.message : String(e))}` });
    } finally {
      if (live()) busy.current = null;
    }
  }, []);
  /** ลืมผลของงานก่อน งานที่ยังทำอยู่ไม่โดน */
  const reset = useCallback(() => {
    if (!busy.current) setState({ at: "idle" });
  }, []);
  /** หยุดงานที่ทำอยู่ ไม่มีไฟล์ลงเครื่อง */
  const stop = useCallback(() => {
    busy.current?.abort();
    busy.current = null;
    setState({ at: "idle" });
  }, []);
  return { state, start, stop, reset };
}
export type Exporter = ReturnType<typeof useExport>;
