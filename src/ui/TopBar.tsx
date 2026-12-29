// แถบบน แท็บสลับมุมมอง กับปุ่มวิธีทำงาน ใบคำสั่ง และส่งออก
import {
  CircleHelp,
  Columns2,
  Download,
  Image,
  Keyboard,
  ListChecks,
  LoaderCircle,
  SquareSplitHorizontal,
  type LucideIcon,
} from "lucide-react";
import { t } from "../lib/lang";
import type { Box } from "./Boxes";
import type { Look } from "./Compare";
import type { Exporter } from "./useExport";
import type { Studio } from "./useStudio";

export type View = "type" | Look;
export const TABS: { id: View; name: string; icon: LucideIcon }[] = [
  { id: "type", name: "เครื่องพิมพ์ดีด", icon: Keyboard },
  { id: "art", name: "ภาพที่พิมพ์", icon: Image },
  { id: "pair", name: "เทียบคู่กัน", icon: Columns2 },
  { id: "wipe", name: "เทียบแบบเลื่อน", icon: SquareSplitHorizontal },
];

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

type Props = {
  s: Studio;
  /** แท็บที่เห็นอยู่จริง */
  view: View;
  /** ตัวขนาดนี้ไม่มีในเครื่องจริง ดูเป็นภาพอย่างเดียว */
  flat: boolean;
  setTab: (v: View) => void;
  setBox: (b: Box) => void;
  out: Exporter;
};
export function TopBar({ s, view, flat, setTab, setBox, out }: Props) {
  const { art, busy } = s;
  const going = out.state.at === "busy" ? Math.round(out.state.done * 100) : null;
  return (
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
  );
}
