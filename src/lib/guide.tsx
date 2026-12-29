// ใบคำสั่งพิมพ์กับเครื่องจริง แปลงรายการเคาะแป้นเป็นขั้นตอนที่คนทำตามได้ทีละบรรทัด
// แบบใบคำสั่งมาจาก Platen (MIT) https://github.com/winchxyz/platen
import { lang, t as tr } from "./lang";
import { alone, charOf, LETTERS, still } from "./letters";
import { CELL, type Paper, PAPERS, type Sheet } from "./paper";

export type Hit = { c: string; light: boolean };
export type Token =
  | { t: "space"; n: number }
  /** พิมพ์ต่อกัน เว้นวรรคในข้อความคือ ␣ · times มากกว่า 1 คือตัวเดียวซ้ำกี่ครั้ง */
  | { t: "type"; s: string; light: boolean; times: number }
  /** พิมพ์ทับ ตัวแรก ถอยหลัง ตัวที่สอง · times คือทำแบบนี้กี่ช่องติดกัน */
  | { t: "stack"; hits: Hit[]; times: number };
export type Line = { id: number; row: number; roll: number; col: number; keys: number; tokens: Token[] };
export type Pass = { half: [boolean, boolean]; lines: Line[] };
/** สระบนล่างกับวรรณยุกต์ลงตรงไหน back คือบนตัวที่เพิ่งพิมพ์ here คือช่องที่หัวพิมพ์อยู่ */
export type Marks = "back" | "here";
export type Guide = {
  id: string;
  title: string;
  passes: Pass[];
  setup: string[];
  legend: [string, string][];
  /** ตัวที่ต้องเคาะเบา แรงกี่ % ของเต็มแรง 0 คือเต็มแรงทุกตัว · มีตัวไทย */
  light: number;
  thai: boolean;
  marks: Marks;
  margin: number;
  strikes: number;
  lines: number;
  minutes: number;
};

const THAI = /[\u0e00-\u0e7f]/;
export const GAP = "␣";
export const BACK = "⌫";
const FULL = 255;
/** ข้อเตรียมเครื่องเรื่องเคาะเบา ใบบนกระดาษเปลี่ยนเป็นตัวจางแทนคำว่า เบา */
export const softly = (p: number) => tr("ตัวที่มีคำว่า เบา ให้เคาะแรงราว {p}% ของปกติ ที่เหลือเคาะเต็มแรงเท่ากันทุกตัว", { p });
/** ตีนตัวอักษรอยู่ต่ำจากขอบบนของช่องกี่พิกเซล วัดจากตัว M ซึ่งนั่งบนเส้นพอดี */
export const footOf = (paths: string[]) =>
  Math.max(...(paths[LETTERS.indexOf("M")]!.match(/-?[\d.]+/g) ?? []).filter((_, i) => i % 2).map(Number));
const same = (a: Hit[], b: Hit[]) =>
  a.length === b.length && a.every((h, i) => h.c === b[i]!.c && h.light === b[i]!.light);

/** หนึ่งบรรทัด cells เรียงซ้ายไปขวา เริ่มนับจากกั้นหน้า */
function lineOf(cells: [number, Hit[]][], margin: number) {
  const tokens: Token[] = [];
  let [at, keys] = [margin, 0];
  let run: { s: string; light: boolean } | null = null;
  const flush = () => {
    // ตัวเดิมติดกันตั้งแต่สี่ตัวแยกเป็นขั้นของมันเอง คนพิมพ์จะได้ไม่ต้องนับ
    for (const part of run?.s.match(/([^␣])\1{3,}|(?:(?!([^␣])\2{3,}).)+/gu) ?? []) {
      const many = part.length >= 4 && [...part].every((c) => c === part[0]);
      tokens.push({ t: "type", s: many ? part[0]! : part, light: run!.light, times: many ? part.length : 1 });
    }
    run = null;
  };
  for (const [col, hits] of cells) {
    const gap = col - at;
    const [first] = hits as [Hit];
    keys += gap + hits.length * 2 - 1;
    at = col + 1;
    if (hits.length === 1 && run && run.light === first.light && gap <= 2) {
      run.s += GAP.repeat(gap) + first.c;
      continue;
    }
    flush();
    if (gap > 0) tokens.push({ t: "space", n: gap });
    if (hits.length === 1) {
      run = { s: first.c, light: first.light };
      continue;
    }
    const last = tokens.at(-1);
    if (last?.t === "stack" && same(last.hits, hits)) last.times++;
    else tokens.push({ t: "stack", hits, times: 1 });
  }
  flush();
  return { tokens, keys };
}

function digest(raw: Uint16Array) {
  let h = 0x811c9dc5;
  for (const v of raw) h = Math.imul(h ^ v, 0x01000193);
  return (h >>> 0).toString(36);
}

const PASS = ["ตั้งกระดาษปกติ", "เยื้องขวาครึ่งช่อง", "เยื้องลงครึ่งบรรทัด", "เยื้องทั้งขวาและลง"];
export const passName = (i: number) => tr(PASS[i]!);
/** ก่อนเริ่มรอบนี้ต้องขยับกระดาษยังไง อยากให้ตัวไปทางขวาต้องเลื่อนกระดาษไปทางซ้าย */
export function passHow(i: number, cpi: number) {
  const mm = (12.7 / cpi).toFixed(1);
  return tr(
    [
      "ใส่กระดาษตามข้อเตรียมเครื่อง",
      "หมุนกระดาษกลับไปบรรทัดแรก ปลดคันหนีบ เลื่อนกระดาษไปทางซ้ายครึ่งช่อง ({mm} mm) แล้วหนีบกลับ เครื่องที่มีแป้นครึ่งช่องใช้แป้นนั้นแทนได้",
      "หมุนกระดาษกลับไปบรรทัดแรก เลื่อนกระดาษกลับที่เดิม แล้วหมุนลูกบิดให้กระดาษขึ้นครึ่งบรรทัด (2.1 mm)",
      "หมุนกระดาษกลับไปบรรทัดแรก หมุนลูกบิดให้กระดาษขึ้นครึ่งบรรทัด (2.1 mm) ปลดคันหนีบ เลื่อนกระดาษไปทางซ้ายครึ่งช่อง ({mm} mm) แล้วหนีบกลับ",
    ][i]!,
    { mm },
  );
}

/** งานที่จะทำเป็นใบคำสั่ง ลำดับมาจากตัววาด */
export type Job = {
  raw: Uint16Array;
  order: Uint32Array;
  sheet: Sheet;
  paper: Paper;
  title: string;
  marks?: Marks;
  /** จาก footOf ของชุดตัวอักษรที่ภาพนี้ใช้ */
  foot: number;
};
export function makeGuide({ raw, order, sheet, paper, title, marks = "back", foot }: Job): Guide {
  const cells = new Map<number, Map<number, Map<number, Hit[]>>>();
  let [margin, soft] = [Infinity, FULL];
  for (const i of order) {
    const [x, y, glyph, force] = raw.subarray(i * 4, i * 4 + 4) as unknown as [number, number, number, number];
    const [hx, hy] = [Math.round((x * 2) / CELL), Math.round((y * 2) / sheet.lineExact)];
    const [pass, row, col] = [(hy % 2) * 2 + (hx % 2), hy >> 1, hx >> 1];
    margin = Math.min(margin, col);
    const rows = cells.get(pass) ?? new Map<number, Map<number, Hit[]>>();
    const line = rows.get(row) ?? new Map<number, Hit[]>();
    const hit = { c: charOf(glyph), light: force < FULL };
    soft = Math.min(soft, force);
    // ตัวที่แคร่ไม่เลื่อน พิมพ์ก่อนหรือหลังแล้วแต่เครื่อง ให้ลงช่องเดียวกันโดยไม่ต้องกดถอยหลัง
    const rest = line.get(col) ?? [];
    line.set(col, still(hit.c) === (marks === "here") ? [hit, ...rest] : [...rest, hit]);
    cells.set(pass, rows.set(row, line));
  }
  if (order.length === 0) margin = 0;
  let [id, keys] = [0, 0];
  const passes = [0, 1, 2, 3].map((p): Pass => {
    let last = 0;
    const lines = [...(cells.get(p) ?? [])].map(([row, line]): Line => {
      const made = lineOf([...line], margin);
      const roll = row - last;
      last = row;
      keys += made.keys + 1;
      return { id: id++, row, roll, col: [...line.keys()][0]!, ...made };
    });
    return { half: [p % 2 === 1, p > 1], lines };
  });
  const [w, h] = sheet.mm;
  const known = ["a5", "a4", "a3"].includes(paper.id) && PAPERS.find((x) => x.id === paper.id);
  const thai = passes.some((p) =>
    p.lines.some((l) =>
      l.tokens.some((x) => (x.t === "type" ? THAI.test(x.s) : x.t === "stack" && x.hits.some((k) => THAI.test(k.c)))),
    ),
  );
  const light = soft < FULL ? Math.min(99, Math.round((soft / FULL) * 100)) : 0;
  return {
    id: digest(raw),
    title,
    light,
    thai,
    marks,
    passes,
    margin,
    strikes: order.length,
    lines: id,
    // ราวหนึ่งแป้นต่อวินาที หกวินาทีต่อบรรทัด และสามนาทีต่อการตั้งกระดาษหนึ่งรอบ
    minutes: Math.max(1, Math.round((keys + id * 6) / 60 + 3 * passes.filter((p) => p.lines.length).length)),
    setup: [
      tr(w > h ? "กระดาษ {name} {w} × {h} mm แนวนอน" : "กระดาษ {name} {w} × {h} mm แนวตั้ง", {
        name: known ? known.name : "",
        w: Math.round(w),
        h: Math.round(h),
      })
        .replace(/ +/g, " ")
        .trim() + (w > 280 ? ` ${tr("เครื่องต้องมีแคร่ยาวพอ")}` : ""),
      tr(
        paper.cpi === 10
          ? "เครื่องพิมพ์ดีดแบบ 10 ตัวต่อนิ้ว (pica) แบบอื่นภาพจะกว้างหรือแคบกว่านี้"
          : "เครื่องพิมพ์ดีดแบบ 12 ตัวต่อนิ้ว (elite) แบบอื่นภาพจะกว้างหรือแคบกว่านี้",
      ),
      ...(thai ? [tr("ใช้เครื่องพิมพ์ดีดไทยแป้นเกษมณี สระบน สระล่าง และวรรณยุกต์เคาะแล้วแคร่ไม่เลื่อน"), tr(TRY[marks])] : []),
      tr("ระยะบรรทัดแบบเดี่ยว 6 บรรทัดต่อนิ้ว"),
      tr("วางขอบซ้ายกระดาษที่เลข 0 บนไม้บรรทัด แล้วตั้งกั้นหน้าที่ {n} ทุกบรรทัดเริ่มนับจากตรงนี้", { n: margin }),
      tr("หมุนกระดาษจนตีนตัว M อยู่ต่ำจากขอบบนกระดาษ {mm} mm ตรงนี้คือบรรทัดที่ 0", {
        mm: (foot / sheet.perMm).toFixed(1),
      }),
      tr("พิมพ์ทับ พิมพ์ตัวแรก กดถอยหลังหนึ่งครั้ง แล้วพิมพ์ตัวที่สองลงที่เดิม"),
      light ? softly(light) : tr("เคาะทุกตัวเต็มแรงเท่ากัน"),
      tr("ลองพิมพ์สองสามบรรทัดบนกระดาษทดก่อน ระยะของเครื่องแต่ละเครื่องไม่เท่ากันเป๊ะ"),
    ],
    legend: [
      [tr("9 วรรค"), tr("กดคานเว้นวรรค 9 ครั้ง")],
      [GAP, tr("เว้นหนึ่งช่องระหว่างตัว")],
      ["8× M", tr("พิมพ์ M ติดกัน 8 ตัว")],
      [`M ${BACK} x`, tr("พิมพ์ M กดถอยหลัง แล้วพิมพ์ x ทับ")],
      ...(light ? ([[tr("เบา"), tr("เคาะแรงราว {p}%", { p: light })]] as [string, string][]) : []),
      ...(thai ? ([[marks === "back" ? "→◌้" : "◌้→", tr(LONE[marks])]] as [string, string][]) : []),
    ],
  };
}

/** สระบนหรือวรรณยุกต์ที่ไม่มีตัวอื่นในช่อง ต้องกดคานก่อนหรือหลัง */
export const LONE: Record<Marks, string> = {
  back: "สระบนล่างหรือวรรณยุกต์ที่อยู่ตัวเดียว กดคานเว้นวรรคหนึ่งครั้งก่อน แล้วค่อยเคาะ",
  here: "สระบนล่างหรือวรรณยุกต์ เคาะแล้วกดคานเว้นวรรคหนึ่งครั้งให้แคร่เลื่อน",
};
const TRY: Record<Marks, string> = {
  back: "ลองเครื่องก่อน เคาะ ก แล้วเคาะไม้โท ต้องลงบน ก ถ้าไปลงช่องถัดไป กลับไปเลือกอีกแบบในเว็บแล้วพิมพ์ใบใหม่",
  here: "ลองเครื่องก่อน เคาะ ก แล้วเคาะไม้โท ต้องลงช่องถัดไป ถ้าลงบน ก กลับไปเลือกอีกแบบในเว็บแล้วพิมพ์ใบใหม่",
};

/** คำในวงคำอธิบายเป็นคำพูดล้วน เช่น 9 วรรค หรือ เบา ไม่ใช่ตัวที่ให้เคาะ */
export const wordy = (s: string) => /[ก-๙]{3}|[a-z]{4}/.test(s);
/** หน่วยท้ายจำนวนเว้นวรรค อังกฤษมีเอกพจน์ */
export const spaces = (n: number) => (n === 1 && lang() === "en" ? "space" : tr("วรรค"));
/** สระบนกับวรรณยุกต์ไม่เลื่อนแคร่ คนพิมพ์ต้องกดคานเอง เขียนลูกศรไว้ให้เห็นว่ากดก่อนหรือหลัง */
export const spell = (s: string, marks: Marks) =>
  [...s]
    .map((c, i, all) => {
      if (still(c)) return marks === "back" ? `→${alone(c)}` : `${alone(c)}→`;
      return i > 0 && !still(all[i - 1]!) ? c : alone(c);
    })
    .join("");

/** ตัวที่อยู่ช่องเดียวกัน ต้องกดอะไรก่อนและหลังแต่ละตัว ⌫ คือถอยหลัง → คือคานเว้นวรรค */
export const stacked = (hits: Hit[], marks: Marks) =>
  hits.map((h, i) => {
    const [mark, last] = [still(h.c), i > 0 ? hits[i - 1] : undefined];
    if (marks === "back") return { ...h, before: mark ? (last ? "" : "→") : last ? BACK : "", after: "" };
    return { ...h, before: last && !still(last.c) ? BACK : "", after: mark && i === hits.length - 1 ? "→" : "" };
  });

const say = (k: Token, marks: Marks) => {
  const times = k.t !== "space" && k.times > 1 ? `${k.times}×` : "";
  const soft = `‹${tr("เบา")}›`;
  if (k.t === "space") return `‹${k.n}›`;
  if (k.t === "type") return `${k.light ? soft : ""}${times}${spell(k.s, marks)}`;
  return (
    times +
    stacked(k.hits, marks)
      .map((h) => `${h.before}${h.light ? soft : ""}${alone(h.c)}${h.after}`)
      .join("")
  );
};

export const hours = (m: number) =>
  m < 60 ? tr("{m} นาที", { m }) : tr("{h} ชั่วโมง {m} นาที", { h: Math.floor(m / 60), m: m % 60 });

/** ฉบับข้อความล้วน เปิดได้ทุกเครื่อง */
export const guideText = (g: Guide, cpi: number) =>
  [
    `${tr("ใบคำสั่งพิมพ์")} ${g.title}`,
    tr("พิมพ์ {n} ครั้ง {lines} บรรทัด ใช้เวลาราว {time}", {
      n: g.strikes.toLocaleString(),
      lines: g.lines,
      time: hours(g.minutes),
    }),
    "",
    tr("เตรียมเครื่อง"),
    ...g.setup.map((s, i) => `${i + 1}. ${s}`),
    "",
    `${tr("อ่านขั้นตอน")}  ‹9› ${tr("กดคานเว้นวรรค 9 ครั้ง")}`,
    ...g.legend.slice(1).map(([a, b]) => `  ${a}   ${b}`),
    ...g.passes.flatMap((p, i) =>
      p.lines.length === 0
        ? []
        : [
            "",
            `${tr("รอบที่ {n}", { n: i + 1 })} ${passName(i)}`,
            passHow(i, cpi),
            "",
            ...p.lines.flatMap((l) => [
              `[ ] ${tr("บรรทัด {n}", { n: l.row })}  ${tr("หมุนลง {n}", { n: l.roll })}  ${tr("เริ่มช่อง {n}", { n: l.col })}`,
              `      ${l.tokens.map((k) => say(k, g.marks)).join("  ")}`,
            ]),
          ],
    ),
  ].join("\n");
