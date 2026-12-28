// เลือกธีมสีของเว็บ และสีเครื่องพิมพ์ดีดแยกจากธีม
import { Keyboard } from "lucide-react";
import type { Tones } from "../lib/keep";
import { t } from "../lib/lang";
import { BODIES, dye, type Theme, THEMES, wear, worn } from "../lib/themes";
import { PopPick } from "./pop";

/** แถบสีของธีม พื้น แผง ปุ่ม ตัวเครื่อง */
type Colors = Pick<Theme, "screen" | "panel" | "accent" | "body">;
const Strip = ({ theme, wide = "w-full" }: { theme: Colors; wide?: string }) => (
  <span className={`flex h-5 ${wide} shrink-0 overflow-hidden border border-line`}>
    {[theme.screen, theme.panel, theme.accent, theme.body].map((c, i) => (
      <i key={`${i}${c}`} className="grow" style={{ background: c }} />
    ))}
  </span>
);

const DARK = "โหมดมืด";
const GROUPS = [
  { name: "ธีมสว่าง", list: THEMES.filter((x) => !x.say.startsWith(DARK)) },
  { name: "ธีมมืด", list: THEMES.filter((x) => x.say.startsWith(DARK)) },
];
type Props = { tones: Tones; set: (t: Tones) => void };

function ThemePick({ tones, set }: Props) {
  const now = worn(tones);
  return (
    <PopPick
      title={t("เลือกธีมสี")}
      now={
        <>
          <span className="truncate">{now ? t(now.name) : t("แต่งสีเอง")}</span>
          <Strip theme={tones} wide="w-16" />
        </>
      }
    >
      <div role="group" aria-label={t("ธีมของเว็บ")}>
        {GROUPS.map((g) => (
          <div key={g.name}>
            <h3 className="pt-3 pb-2 font-semibold">{t(g.name)}</h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {g.list.map((x) => (
                <button
                  key={x.name}
                  type="button"
                  className="btn flex-col gap-1 px-2 py-1.5 text-[14px]"
                  aria-pressed={x === now}
                  title={t(x.say)}
                  onClick={() => set(wear(tones, x))}
                >
                  <Strip theme={x} />
                  {t(x.name)}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </PopPick>
  );
}

/** สีเครื่องพิมพ์ดีด ตามธีมหรือเลือกเอง กล่องแบบเดียวกับธีม */
function BodyPick({ tones, set }: Props) {
  const mine = tones.own ? BODIES.find((x) => x.body === tones.body) : undefined;
  return (
    <PopPick
      title={t("สีเครื่องพิมพ์ดีด")}
      now={
        <>
          <span className="truncate">{tones.own ? t(mine?.name ?? "แต่งสีเอง") : t("ตามธีม")}</span>
          <i className="h-5 w-8 shrink-0 border border-line" style={{ background: tones.body }} />
        </>
      }
    >
      <div role="group" aria-label={t("สีเครื่องพิมพ์ดีด")} className="pt-3">
        <button
          type="button"
          className="btn w-full"
          aria-pressed={!tones.own}
          title={t("เปลี่ยนธีมเมื่อไหร่ สีเครื่องเปลี่ยนตาม")}
          onClick={() => set(dye(tones))}
        >
          <Keyboard size={18} /> {t("ให้เครื่องสีตามธีม")}
        </button>
        <div className="grid grid-cols-2 gap-2 pt-3 sm:grid-cols-3">
          {BODIES.map((x) => (
            <button
              key={x.body}
              type="button"
              className="btn flex-col gap-1 px-2 py-1.5 text-[14px]"
              aria-label={t("เครื่องสี{name}", { name: t(x.name) })}
              aria-pressed={x === mine}
              onClick={() => set(dye(tones, x.body))}
            >
              <i className="h-7 w-full border border-line" style={{ background: x.body }} />
              {t(x.name)}
            </button>
          ))}
        </div>
      </div>
    </PopPick>
  );
}

export function Themes(p: Props) {
  return (
    <>
      <ThemePick {...p} />
      <BodyPick {...p} />
    </>
  );
}
