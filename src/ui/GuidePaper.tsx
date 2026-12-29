// ใบคำสั่งพิมพ์บนกระดาษ A4 มีช่องให้ติ๊กด้วยปากกา แขวนไว้นอกหน้าเว็บตอนสั่งพิมพ์เท่านั้น
import { ArrowLeft, CornerDownRight } from "lucide-react";
import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  BACK,
  GAP,
  type Guide,
  type Hit,
  hours,
  LONE,
  type Marks,
  passHow,
  passName,
  softly,
  spaces,
  stacked,
  type Token,
} from "../lib/guide";
import { lang, t } from "../lib/lang";
import { alone } from "../lib/letters";

/** ตัวตรวจเปลี่ยนเป็นของตัวเองได้ จะได้ไม่ต้องเปิดหน้าต่างพิมพ์ */
export const printer: { go: () => void | Promise<void> } = {
  /** จบเมื่อหน้าต่างพิมพ์ปิดแล้วจริง ๆ บางเบราว์เซอร์ไม่หยุดโค้ดไว้ให้ ใบต้องแขวนรออยู่ */
  go: () =>
    new Promise((ok) => {
      const over = new AbortController();
      const shut = () => {
        over.abort();
        ok();
      };
      addEventListener("afterprint", shut, over);
      addEventListener("pointerdown", shut, over); // เบราว์เซอร์ที่ไม่บอก แตะหน้าเว็บได้แปลว่าหน้าต่างพิมพ์ปิดแล้ว
      print();
    }),
};
const frame = () => new Promise((r) => requestAnimationFrame(r));

type Props = {
  guide: Guide;
  /** บรรทัดที่ติ๊กในเว็บแล้ว พิมพ์เป็นช่องที่ติ๊กให้เลย */
  done: Set<number>;
  cpi: number;
  seed: number;
  picture: string;
  /** ชื่อไฟล์ PDF ที่เบราว์เซอร์จะเสนอ ว่างคือพิมพ์ลงกระดาษ */
  pdf: string;
  onDone: () => void;
};
export function GuidePaper({ guide, done, cpi, seed, picture, pdf, onDone }: Props) {
  const img = useRef<HTMLImageElement>(null);
  useEffect(() => {
    let live = true;
    const title = document.title;
    const run = async () => {
      // ฟอนต์กับภาพต้องพร้อมก่อน ไม่งั้นใบแรกได้ฟอนต์สำรองและไม่มีภาพ
      const fonts = ['15pt "TH Sarabun New"', '700 15pt "TH Sarabun New"', "11pt Typed", '11pt "Typed Thai"'];
      await Promise.all([
        img.current?.decode().catch(() => undefined),
        ...fonts.map((f) => document.fonts.load(f, "กM")),
      ]);
      await frame();
      await frame();
      if (!live) return;
      if (pdf) document.title = pdf;
      await printer.go();
      document.title = title;
      if (live) onDone();
    };
    void run();
    return () => {
      live = false;
    };
  }, [pdf, onDone]);
  const total = guide.lines;
  return createPortal(
    <article id="paper">
      <header>
        <div>
          <h1>{t("ใบคำสั่งพิมพ์")}</h1>
          <p>{guide.title}</p>
          <p>
            seed {seed}{" "}
            {t("พิมพ์ {n} ครั้ง {lines} บรรทัด ใช้เวลาราว {time}", {
              n: guide.strikes.toLocaleString(),
              lines: total,
              time: hours(guide.minutes),
            })}
          </p>
          <h2>{t("เตรียมเครื่อง")}</h2>
          <ol>
            {guide.setup.map((s) => (
              <li key={s}>
                {s === softly(guide.light)
                  ? t("ตัวจางให้เคาะแรงราว {p}% ของปกติ ที่เหลือเคาะเต็มแรงเท่ากันทุกตัว", { p: guide.light })
                  : s}
              </li>
            ))}
          </ol>
        </div>
        <img ref={img} src={picture} alt={guide.title} />
        <Legend {...guide} />
      </header>
      {guide.passes.map(
        (p, i) =>
          p.lines.length > 0 && (
            <section key={passName(i)}>
              <h2>
                {t("รอบที่ {n}", { n: i + 1 })} {passName(i)}
              </h2>
              <p>{passHow(i, cpi)}</p>
              <table>
                <colgroup>
                  <col className="tick" />
                  <col className="where" />
                  <col />
                </colgroup>
                <thead>
                  <tr>
                    <th>{t("ติ๊ก")}</th>
                    <th className="wide">{t("บรรทัด")}</th>
                    <th className="wide">{t("พิมพ์จากซ้ายไปขวา")}</th>
                  </tr>
                </thead>
                <tbody>
                  {p.lines.map((l) => (
                    <tr key={l.id} data-line={l.id}>
                      <td>
                        <span className={done.has(l.id) ? "box done" : "box"}>{done.has(l.id) ? "✓" : ""}</span>
                        <small>{l.id + 1}</small>
                      </td>
                      <td className="wide">
                        <b>{t("บรรทัด {n}", { n: l.row })}</b>
                        <small>{t("หมุนลง {n}", { n: l.roll })}</small>
                        <small>{t("เริ่มช่อง {n}", { n: l.col })}</small>
                      </td>
                      <td className="wide">
                        {rowsOf(l.tokens, guide.marks).map((row, at) => (
                          // eslint-disable-next-line react/no-array-index-key
                          <div key={at} className="row">
                            {at > 0 && <More style={{ width: `${MORE}mm` }} />}
                            {row.map((p, i) => (
                              // eslint-disable-next-line react/no-array-index-key
                              <Piece key={i} p={p} marks={guide.marks} />
                            ))}
                          </div>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ),
      )}
    </article>,
    document.body,
  );
}

/** ของหนึ่งชิ้นในใบ อ่านจากซ้ายไปขวา ทำจบทีละชิ้น */
type Bit = { t: "space"; n: number } | { t: "skip" } | { t: "hit"; hits: Hit[]; times: number };
const SKIP: Bit = { t: "skip" };
/** เว้นหนึ่งหรือสองช่องใช้เครื่องหมายเดียวกันทุกที่ ตั้งแต่สามช่องบอกเป็นจำนวน */
function bitsOf(k: Token): Bit[] {
  if (k.t === "space") return k.n > 2 ? [k] : Array.from({ length: k.n }, () => SKIP);
  if (k.t === "stack") return [{ t: "hit", hits: k.hits, times: k.times }];
  return [...k.s].map((c) => (c === GAP ? SKIP : { t: "hit", hits: [{ c, light: k.light }], times: k.times }));
}

/** ความกว้างบนกระดาษเป็นมิลลิเมตร รู้ล่วงหน้าจึงตัดบรรทัดเองได้ และใส่เครื่องหมาย ต่อ ได้ตรงที่ */
const [ROOM, MORE] = [149, 12];
/** สระอำยื่นไปทั้งสองข้าง กินที่กว่าตัวอื่น */
const keyWide = (c: string) => (c === "ำ" ? 9 : 5);
function wide(p: Bit, marks: Marks) {
  if (p.t === "space") return lang() === "en" ? 19 : 15;
  if (p.t === "skip") return 4.5;
  const keys = stacked(p.hits, marks).reduce((sum, h) => sum + (h.before ? 4 : 0) + (h.after ? 4 : 0), 0);
  return p.hits.reduce((sum, h) => sum + keyWide(h.c), keys) + (p.hits.length > 1 ? 2 : 0) + (p.times > 1 ? 7 : 0) + 1;
}
function rowsOf(tokens: Token[], marks: Marks) {
  const rows: Bit[][] = [[]];
  let left = ROOM;
  for (const p of tokens.flatMap(bitsOf)) {
    const w = wide(p, marks);
    if (w > left) {
      rows.push([]);
      left = ROOM - MORE;
    }
    rows.at(-1)!.push(p);
    left -= w;
  }
  return rows;
}

const More = ({ style }: { style?: CSSProperties }) => (
  <span className="more" style={style}>
    <CornerDownRight />
    {t("ต่อ")}
  </span>
);

/** ตัวเดียววางเปล่า ๆ ตัวที่พิมพ์ทับกันอยู่บนพื้นเทาผืนเดียว มีลูกศรคั่นตรงที่ต้องกดถอยหลัง ตัวจางคือเคาะเบา */
function Piece({ p, marks }: { p: Bit; marks: Marks }) {
  const style: CSSProperties = { width: `${wide(p, marks) - 1}mm` };
  if (p.t === "skip")
    return (
      <span className="cell" style={style}>
        <i>{GAP}</i>
      </span>
    );
  if (p.t === "space")
    return (
      <span className="cell far" style={style}>
        <b>{p.n}</b> {spaces(p.n)}
      </span>
    );
  return (
    <span className={p.hits.length > 1 ? "cell over" : "cell"} style={style}>
      {stacked(p.hits, marks).map((h, i) => (
        <span key={`${h.c}${i ? "over" : "first"}`} className="hit">
          {h.before && (h.before === BACK ? <ArrowLeft /> : <i>{GAP}</i>)}
          <span className={h.light ? "soft" : "full"} style={{ width: `${keyWide(h.c)}mm` }}>
            {alone(h.c)}
          </span>
          {h.after && <i>{GAP}</i>}
        </span>
      ))}
      {p.times > 1 && <b className="times">×{p.times}</b>}
    </span>
  );
}

/** ตัวอย่างในคำอธิบายใช้ชิ้นแบบเดียวกับในตาราง เทียบกันได้ตรง ๆ */
function Legend({ light, thai, marks }: Pick<Guide, "light" | "thai" | "marks">) {
  const hit = (c: string, soft = false) => ({ c, light: soft });
  const keys = (hits: Hit[], times = 1) => <Piece p={{ t: "hit", hits, times }} marks={marks} />;
  const rows: [ReactNode, string][] = [
    [<Piece key="a" p={{ t: "space", n: 9 }} marks={marks} />, t("กดคานเว้นวรรค 9 ครั้ง")],
    [<Piece key="b" p={{ t: "skip" }} marks={marks} />, t("กดคานเว้นวรรคหนึ่งครั้ง")],
    [keys([hit("M")], 8), t("พิมพ์ M ติดกัน 8 ตัว")],
    [keys([hit("M"), hit("x")]), t("พิมพ์ M กดถอยหลัง แล้วพิมพ์ x ทับ")],
  ];
  if (light) rows.push([keys([hit("M", true)]), t("ตัวจาง เคาะแรงราว {p}%", { p: light })]);
  if (thai)
    rows.push(
      [keys([hit("้")]), t(LONE[marks])],
      marks === "back"
        ? [keys([hit("ก"), hit("้")]), t("ตัวหลังเป็นสระหรือวรรณยุกต์ เคาะต่อได้เลย มันลงบนตัวหน้าเอง")]
        : [keys([hit("้"), hit("ก")]), t("ตัวหน้าเป็นสระหรือวรรณยุกต์ พิมพ์ตัวหลังต่อได้เลย ไม่ต้องถอยหลัง")],
    );
  return (
    <section className="how">
      <h2>{t("อ่านขั้นตอน")}</h2>
      <p>
        {t("พิมพ์จากซ้ายไปขวาทีละอย่าง เส้นหนึ่งเส้นคั่นหนึ่งบรรทัดบนเครื่อง ถ้ายาวเกินกระดาษจะตัดลงมาและขึ้นต้นด้วย")} <More />{" "}
        {t("ให้พิมพ์ต่อไปเลย ไม่ต้องขึ้นบรรทัดใหม่")}
      </p>
      <dl aria-label={t("อ่านขั้นตอน")}>
        {rows.map(([sample, say]) => (
          <div key={say}>
            <dt>{sample}</dt>
            <dd>{say}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
