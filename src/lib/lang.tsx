// ภาษาของหน้าเว็บ ข้อความไทยในโค้ดคือกุญแจ ฉบับอังกฤษอยู่ en.tsx เขียนตามบริบท ไม่ได้แปลคำต่อคำ
import { useEffect, useSyncExternalStore } from "react";
import { EN } from "./en";
import { FAULTS_EN, faultOf } from "./en.faults";
import { read, write } from "./keep";

export type Lang = "th" | "en";
export const LANGS = [
  { id: "th", name: "ไทย" },
  { id: "en", name: "English" },
] as const;

let now: Lang = read<Lang>("lang", "th") === "en" ? "en" : "th";
const heard = new Set<() => void>();
document.documentElement.lang = now;

export const lang = () => now;
export function setLang(l: Lang) {
  now = l;
  write("lang", l);
  document.documentElement.lang = l;
  for (const f of heard) f();
}
const listen = (f: () => void) => {
  heard.add(f);
  return () => void heard.delete(f);
};
/** หน้าที่เรียกจะวาดใหม่เมื่อเปลี่ยนภาษา ใช้ที่ชิ้นบนสุดชิ้นเดียว */
export const useLang = () => useSyncExternalStore(listen, lang);

/** ข้อความตามภาษาที่เลือก `{ชื่อ}` ในข้อความถูกแทนด้วยค่าใน `v` */
export function t(th: string, v?: Record<string, string | number>) {
  const s = now === "en" ? (EN[th] ?? FAULTS_EN[th] ?? faultOf(th) ?? th) : th;
  return v ? s.replace(/\{(\w+)\}/g, (all, k: string) => String(v[k] ?? all)) : s;
}

/** ชื่อแท็บของหน้านี้ ตามภาษาที่เลือก */
export function useTitle(th: string) {
  const l = useLang();
  useEffect(() => {
    document.title = t(th);
  }, [th, l]);
}
