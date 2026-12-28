// เส้นโค้งแสง ลากจุดบนเส้นเพื่อปรับทีละช่วงความสว่าง ข้างหลังคือปริมาณแต่ละความสว่างในภาพ
import { RotateCcw } from "lucide-react";
import { useRef, useState } from "react";
import { addPoint, curveOf, dropPoint, LINE, moveTo, type Point } from "../lib/develop";
import { t } from "../lib/lang";

const SIZE = 256;
const xy = ([x, y]: Point) => [x * SIZE, (1 - y) * SIZE] as const;
const STEP = 0.02;
const KEYS: Record<string, Point> = {
  ArrowLeft: [-STEP, 0],
  ArrowRight: [STEP, 0],
  ArrowUp: [0, STEP],
  ArrowDown: [0, -STEP],
};

type Props = { points: readonly Point[]; bins: readonly number[]; set: (p: readonly Point[]) => void };
export function CurveBox({ points, bins, set }: Props) {
  const el = useRef<SVGSVGElement>(null);
  const [held, setHeld] = useState<number | null>(null);
  const at = (e: React.MouseEvent): Point => {
    const b = el.current!.getBoundingClientRect();
    return [(e.clientX - b.left) / b.width, 1 - (e.clientY - b.top) / b.height];
  };
  const line = curveOf(points, 129)
    .map((y, i) => xy([i / 128, y]).join(" "))
    .join("L");
  // ยอดแหลมของขาวล้วนหรือดำล้วนไม่ควรกดส่วนที่เหลือจนแบน
  const top = Math.max(1, [...bins].sort((a, b) => b - a)[2] ?? 1);
  const hills = bins.map((n, i) => xy([i / Math.max(1, bins.length - 1), Math.min(1, n / top) * 0.92]).join(" "));
  const changed = points !== LINE && (points.length > 2 || points.some(([x, y]) => x !== y));
  return (
    <>
      <svg
        ref={el}
        data-curve
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        aria-label="Tone Curve"
        className="block aspect-[4/3] w-full cursor-crosshair touch-none overflow-visible rounded border border-line bg-[color-mix(in_oklab,var(--text)_5%,var(--panel))]"
        preserveAspectRatio="none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          const [next, i] = addPoint(points, at(e));
          set(next);
          setHeld(i);
        }}
        onPointerMove={(e) => held !== null && set(moveTo(points, held, at(e)))}
        // เส้นจับตัวชี้ไว้ตั้งแต่กด จุดจึงไม่ได้รับดับเบิลคลิกเอง
        onDoubleClick={(e) => set(dropPoint(points, addPoint(points, at(e))[1]))}
        onPointerUp={() => setHeld(null)}
        onPointerCancel={() => setHeld(null)}
      >
        {hills.length > 0 && (
          <path d={`M0 ${SIZE}L${hills.join("L")}L${SIZE} ${SIZE}Z`} className="fill-soft" opacity={0.3} />
        )}
        <path
          d={[1, 2, 3].map((n) => `M${(n * SIZE) / 4} 0V${SIZE}M0 ${(n * SIZE) / 4}H${SIZE}`).join("")}
          className="stroke-line"
          vectorEffect="non-scaling-stroke"
        />
        <path d={`M${line}`} fill="none" className="stroke-accent" strokeWidth={2} vectorEffect="non-scaling-stroke" />
        {points.map((p, i) => {
          const [x, y] = xy(p);
          return (
            <ellipse
              key={i}
              cx={x}
              cy={y}
              rx={5.2}
              ry={6.9}
              tabIndex={0}
              role="slider"
              aria-label={t("จุดที่ {n} บนเส้นโค้ง", { n: i + 1 })}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(p[1] * 100)}
              className="cursor-grab fill-accent stroke-panel hover:opacity-80"
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
              onKeyDown={(e) => {
                const by = KEYS[e.key];
                if (by) set(moveTo(points, i, [p[0] + by[0], p[1] + by[1]]));
                else if (e.key === "Delete" || e.key === "Backspace") set(dropPoint(points, i));
                else return;
                e.preventDefault();
              }}
            />
          );
        })}
      </svg>
      {changed && (
        <button type="button" className="btn w-full" onClick={() => set(LINE)}>
          <RotateCcw size={18} /> {t("คืนเส้นตรง")}
        </button>
      )}
    </>
  );
}
