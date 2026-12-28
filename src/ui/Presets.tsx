// ปุ่มค่าสำเร็จรูปของหน้าตาภาพ เป็นแค่จุดเริ่ม ทุกแถบยังปรับต่อได้เหมือนกัน
import { Building2, Camera, type LucideIcon, User } from "lucide-react";
import { t } from "../lib/lang";
import { KNOBS, PRESETS } from "../lib/paper";
import type { Color, Recipe } from "../lib/recipe";

const ICONS: Record<string, LucideIcon> = { soft: Camera, view: Building2, face: User };
type Props = {
  value: Pick<Recipe, "knobs" | "color">;
  set: (v: { knobs: Recipe["knobs"]; color: Pick<Color, "split"> }) => void;
};
export function Presets({ value, set }: Props) {
  return (
    <div role="group" aria-label={t("ค่าสำเร็จรูป")} className="flex flex-wrap gap-2">
      {PRESETS.map((p) => {
        const Icon = ICONS[p.id]!;
        const on = p.split === value.color.split && KNOBS.every((k) => p.knobs[k.id] === value.knobs[k.id]);
        return (
          <button
            key={p.id}
            type="button"
            className="btn grow"
            aria-pressed={on}
            onClick={() => set({ knobs: { ...p.knobs }, color: { split: p.split } })}
          >
            <Icon size={17} className="shrink-0" /> {t(p.name)}
          </button>
        );
      })}
    </div>
  );
}
