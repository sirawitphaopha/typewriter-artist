// วิธีใช้เมาส์กับแป้นคอมพิวเตอร์ และป้ายเล็กที่บอกว่ากดชิ้นที่ชี้อยู่แล้วได้อะไร
import { Keyboard, type LucideIcon, Mouse, MouseLeft, MouseRight, Rotate3d } from "lucide-react";
import type { ReactNode } from "react";
import { alone } from "../lib/letters";
import { t } from "../lib/lang";
import { charAt } from "../scene/hands";
import type { Hover, Part } from "../scene/pick";
import { Head, Sheet } from "./bits";

const Cap = ({ children }: { children: ReactNode }) => (
  <kbd
    data-keep
    className="rounded-md border border-line bg-screen px-1.5 py-0.5 font-sans text-[0.92em] whitespace-nowrap shadow-sm"
  >
    {children}
  </kbd>
);

/** ชิ้นบนเครื่อง กดซ้ายได้อะไร กดขวาได้อะไร */
const PARTS: [string, string, string][] = [
  ["แป้นตัวอักษร", "พิมพ์ตัวล่าง", "พิมพ์ตัวบน"],
  ["คานเว้นวรรค", "เว้นหนึ่งช่อง", ""],
  ["คันปัดแคร่ ซ้ายบน", "ขึ้นบรรทัดใหม่", ""],
  ["ลูกบิดข้างลูกกลิ้ง", "เลื่อนกระดาษลงหนึ่งบรรทัด หมุนล้อเมาส์ได้ด้วย", "เลื่อนกลับหนึ่งบรรทัด"],
  ["กระดาษ", "ไปพิมพ์ตรงจุดที่กด ลากเพื่อเลื่อนแคร่", ""],
  ["แป้นยกแคร่ กับแป้นล็อก", "ค้างตัวบนไว้ กดอีกครั้งเพื่อเลิก", ""],
  ["แป้นขวาบน", "ถอยหนึ่งช่อง ตัวที่พิมพ์แล้วยังอยู่", ""],
  ["แป้นขวากลาง", "กระโดดไปห้าช่อง", ""],
  ["แป้นซ้ายบน", "ปลดขอบ พิมพ์เลยขอบได้จนจบบรรทัด", ""],
];
const KEYS: [string[], string][] = [
  [["A", "ก", "1"], "พิมพ์ตัวนั้นตามภาษาของคอมพิวเตอร์ แป้นบนเครื่องยุบตาม"],
  [["Shift"], "ยกแคร่พิมพ์ตัวบน"],
  [["Enter"], "ขึ้นบรรทัดใหม่"],
  [["Backspace"], "ถอยหนึ่งช่องแล้วพิมพ์ทับได้ ลบไม่ได้เหมือนเครื่องจริง"],
  [["Tab"], "กระโดดไปห้าช่อง"],
  [["Caps Lock"], "ค้างตัวบนไว้สำหรับแป้นที่กดด้วยเมาส์"],
  [["←", "→", "↑", "↓"], "เลื่อนทีละครึ่งช่องหรือครึ่งบรรทัด"],
  [["Shift", "Tab"], "ออกจากกระดาษไปแถบปุ่มข้างล่าง เคาะตัวอักษรแล้วกลับมาพิมพ์ต่อ"],
  [["Esc"], "เลิกพิมพ์เอง"],
];
const CAMERA: [LucideIcon, string, string][] = [
  [MouseLeft, "ลากปุ่มซ้ายบนที่ว่าง", "หมุนดูรอบเครื่อง"],
  [MouseRight, "ลากปุ่มขวาบนที่ว่าง", "เลื่อนกล้อง"],
  [Mouse, "หมุนล้อเมาส์", "ซูมเข้าออก"],
];

export function HowTo({ onClose }: { onClose: () => void }) {
  const cell = "border-t border-line px-3 py-1.5 align-top";
  return (
    <Sheet title={t("วิธีใช้เครื่องพิมพ์ดีด")} wide onClose={onClose}>
      <div className="space-y-5 overflow-y-auto p-5">
        <p>{t("เคาะแป้นคอมพิวเตอร์ หรือกดชิ้นบนเครื่องด้วยเมาส์ เครื่องก็พิมพ์ตามทันที ภาพที่วาดไว้ไม่หาย กดเลิกพิมพ์เองเพื่อกลับไปดู")}</p>
        <section className="space-y-2">
          <h3>
            <Head icon={Mouse}>{t("เมาส์สั่งเครื่อง")}</Head>
          </h3>
          <table className="w-full text-left">
            <thead className="text-soft">
              <tr>
                <th className="px-3 py-1 font-medium">{t("ชี้ที่")}</th>
                <th className="px-3 py-1 font-medium">
                  <MouseLeft size={17} className="mr-1 inline" /> {t("คลิกซ้าย")}
                </th>
                <th className="px-3 py-1 font-medium">
                  <MouseRight size={17} className="mr-1 inline" /> {t("คลิกขวา")}
                </th>
              </tr>
            </thead>
            <tbody>
              {PARTS.map(([name, left, right]) => (
                <tr key={name}>
                  <td className={`${cell} font-medium`}>{t(name)}</td>
                  <td className={cell}>{t(left)}</td>
                  <td className={cell}>{right ? t(right) : <span className="text-soft">{t("เหมือนคลิกซ้าย")}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <div className="grid gap-5 min-[760px]:grid-cols-[3fr_2fr]">
          <section className="space-y-2">
            <h3>
              <Head icon={Keyboard}>{t("แป้นคอมพิวเตอร์")}</Head>
            </h3>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 px-3">
              {KEYS.map(([caps, what]) => (
                <div key={what} className="contents">
                  <dt className="space-x-1">
                    {caps.map((c) => (
                      <Cap key={c}>{c}</Cap>
                    ))}
                  </dt>
                  <dd>{t(what)}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="space-y-2">
            <h3>
              <Head icon={Rotate3d}>{t("เมาส์หมุนกล้อง")}</Head>
            </h3>
            <ul className="space-y-2 px-3">
              {CAMERA.map(([Icon, how, what]) => (
                <li key={how} className="flex gap-2">
                  <Icon size={19} className="mt-0.5 shrink-0 text-accent" />
                  <span>
                    {t(how)} <span className="text-soft">{t(what)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </Sheet>
  );
}

const SAYS: Record<Exclude<Part["id"], "key">, string> = {
  space: "เว้นหนึ่งช่อง",
  shift: "ค้างตัวบนไว้",
  lock: "ค้างตัวบนไว้",
  back: "ถอยหนึ่งช่อง",
  tab: "กระโดดไปห้าช่อง",
  free: "ปลดขอบ",
  return: "ขึ้นบรรทัดใหม่",
  knob: "เลื่อนกระดาษ",
  paper: "พิมพ์ตรงนี้",
  carriage: "ลากเพื่อเลื่อนแคร่",
};
/** ป้ายข้างเมาส์ */
export function Tip({ hover, thai }: { hover: NonNullable<Hover>; thai: boolean }) {
  const { part, x, y, lock = false } = hover;
  const right = part.id === "key" ? alone(charAt(part.key, !lock, thai)) : part.id === "knob" ? t("เลื่อนกลับ") : "";
  return (
    <p
      data-tip
      className="pointer-events-none absolute z-10 flex items-center gap-3 rounded-lg border border-line bg-panel px-2.5 py-1 whitespace-nowrap shadow-md"
      style={{
        left: x,
        top: y,
        transform: `translate(${x > 260 ? "calc(-100% - 12px)" : "16px"}, ${y > 60 ? "calc(-100% - 10px)" : "18px"})`,
      }}
    >
      <span className="flex items-center gap-1.5">
        <MouseLeft size={16} className="text-accent" />
        {part.id === "key" ? alone(charAt(part.key, lock, thai)) : t(SAYS[part.id])}
      </span>
      {right && (
        <span className="flex items-center gap-1.5">
          <MouseRight size={16} className="text-accent" /> {right}
        </span>
      )}
    </p>
  );
}
