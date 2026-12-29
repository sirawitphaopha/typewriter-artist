// ปุ่มเลือกภาษา หน้าวาด สไลด์ และหน้าอธิบายใช้ชุดเดียวกัน
import { LANGS, setLang, t, useLang } from "../lib/lang";

export function Langs({ className, button }: { className: string; button?: string }) {
  const speak = useLang();
  return (
    <div role="group" aria-label={t("ภาษาของหน้าเว็บ")} className={className}>
      {LANGS.map((l) => (
        <button key={l.id} type="button" className={button} aria-pressed={speak === l.id} onClick={() => setLang(l.id)}>
          {l.name}
        </button>
      ))}
    </div>
  );
}
