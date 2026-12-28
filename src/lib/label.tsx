// ป้ายข้อมูลที่ติดไปกับไฟล์ส่งออก วันที่ seed และค่าที่ใช้วาด เก็บแบบมาตรฐาน XMP โปรแกรมดูรูปเปิดอ่านได้
import { VERSION } from "./version";

export type Label = {
  title: string;
  /** ข้อความเดียวรวมทุกอย่าง คนอ่าน */
  text: string;
  date: Date;
  seed: number;
  /** สูตรทั้งชุด โปรแกรมอ่าน */
  recipe: string;
};
const TOOL = `Typewriter Art ${VERSION}`;
const esc = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const two = (n: number) => String(n).padStart(2, "0");
/** เวลาตามเครื่อง ไม่ใช่เวลาสากล */
export const stampOf = (d: Date) =>
  `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
export const fileDate = (d: Date) => stampOf(d).slice(0, 16).replaceAll(/[-:]/g, "").replace("T", "-");

function xmp(l: Label) {
  const words = (tag: string, s: string) =>
    `<${tag}><rdf:Alt><rdf:li xml:lang="x-default">${esc(s)}</rdf:li></rdf:Alt></${tag}>`;
  return [
    `<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>`,
    `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">`,
    `<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:art="urn:typewriter-art">`,
    words("dc:title", l.title),
    words("dc:description", l.text),
    `<xmp:CreateDate>${stampOf(l.date)}</xmp:CreateDate><xmp:CreatorTool>${TOOL}</xmp:CreatorTool>`,
    `<art:seed>${l.seed}</art:seed><art:recipe>${esc(l.recipe)}</art:recipe>`,
    `</rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>`,
  ].join("");
}

const bytes = (s: string) => new TextEncoder().encode(s);
const ascii = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));
function join(...parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
const big = (n: number) => new Uint8Array([n >>> 24, n >>> 16, n >>> 8, n]);
const small = (n: number) => big(n).reverse();

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc(data: Uint8Array) {
  let c = 0xffffffff;
  for (const b of data) c = TABLE[(c ^ b) & 255]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
/** ข้อความหนึ่งช่องในไฟล์ PNG เก็บภาษาไทยได้ */
function pngText(key: string, text: string) {
  const body = join(ascii(`iTXt${key}`), new Uint8Array(5), bytes(text));
  return join(big(body.length - 4), body, big(crc(body)));
}

async function png(b: Blob, l: Label) {
  const head = 33; // ลายเซ็น 8 ไบต์ กับช่องบอกขนาดภาพ 25 ไบต์
  const text = join(
    pngText("Title", l.title),
    pngText("Description", l.text),
    pngText("Creation Time", stampOf(l.date)),
    pngText("Software", TOOL),
    pngText("XML:com.adobe.xmp", xmp(l)),
  );
  return [b.slice(0, head), text, b.slice(head)];
}

async function jpeg(b: Blob, l: Label) {
  const body = join(ascii("http://ns.adobe.com/xap/1.0/\0"), bytes(xmp(l)));
  const size = body.length + 2;
  if (size > 65_535) throw new Error("ข้อมูลที่ติดไปกับ JPEG ยาวเกิน");
  return [b.slice(0, 2), join(new Uint8Array([0xff, 0xe1, size >> 8, size & 255]), body), b.slice(2)];
}

async function webp(b: Blob, l: Label) {
  const head = new Uint8Array(await b.slice(0, 30).arrayBuffer());
  const kind = String.fromCharCode(...head.subarray(12, 16));
  const { width, height } = sizeOf(head, kind);
  const text = bytes(xmp(l));
  const chunk = join(ascii("XMP "), small(text.length), text, new Uint8Array(text.length % 2));
  const whole = kind === "VP8X";
  // ไฟล์ธรรมดาไม่มีช่องบอกว่ามีข้อมูลแนบ ต้องเติมช่องนั้นไว้หน้าภาพก่อน
  const flags = 4 | (whole ? head[20]! : kind === "VP8L" && head[24]! & 0x10 ? 0x10 : 0);
  const dims = [width - 1, height - 1].flatMap((n) => [n & 255, (n >> 8) & 255, (n >> 16) & 255]);
  const front = join(ascii("VP8X"), small(10), new Uint8Array([flags, 0, 0, 0, ...dims]));
  const rest = b.slice(whole ? 30 : 12);
  return [ascii("RIFF"), small(4 + front.length + rest.size + chunk.length), ascii("WEBP"), front, rest, chunk];
}
function sizeOf(h: Uint8Array, kind: string) {
  const at = (i: number) => h[i]!;
  if (kind === "VP8X")
    return { width: 1 + at(24) + (at(25) << 8) + (at(26) << 16), height: 1 + at(27) + (at(28) << 8) + (at(29) << 16) };
  if (kind === "VP8L")
    return {
      width: 1 + (at(21) | ((at(22) & 0x3f) << 8)),
      height: 1 + ((at(22) >> 6) | (at(23) << 2) | ((at(24) & 0x0f) << 10)),
    };
  return { width: (at(26) | (at(27) << 8)) & 0x3fff, height: (at(28) | (at(29) << 8)) & 0x3fff };
}

async function svg(b: Blob, l: Label) {
  const text = await b.text();
  const at = text.indexOf(">") + 1;
  const packet = xmp(l).replace(/<\?xpacket[^>]*\?>/g, "");
  return [
    text.slice(0, at),
    `<title>${esc(l.title)}</title><desc>${esc(l.text)}</desc><metadata>${packet}</metadata>`,
    text.slice(at),
  ];
}

async function html(b: Blob, l: Label) {
  const text = await b.text();
  const meta = Object.entries({
    description: l.text,
    date: stampOf(l.date),
    generator: TOOL,
    seed: String(l.seed),
    recipe: l.recipe,
  }).map(([name, v]) => `<meta name="${name}" content="${esc(v)}">`);
  return [text.replace(/<title>[^<]*<\/title>/, () => `<title>${esc(l.title)}</title>${meta.join("")}`)];
}

const WAYS = { png, jpeg, webp, svg, html };
/** ใส่ป้ายลงไฟล์ ภาพข้างในไม่เปลี่ยน */
export async function attach(b: Blob, kind: keyof typeof WAYS, l: Label) {
  return new Blob((await WAYS[kind](b, l)) as BlobPart[], { type: b.type });
}
