// มอคอัปฟอนต์ไทย รูปเดียวกันวาดด้วยตัววาดจริงและหมึกพิมพ์ดีดจริง ต่างกันแค่ฟอนต์
// ภาพเก็บมาจากโครมด้วย /api/devshot (font-<ชื่อ>.webp กับ line-<ชื่อ>.webp) · ผลลัพธ์มีรูปที่ห้ามขึ้น GitHub จึงอยู่ใน reference/
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
const SHOTS = "D:/dev/tmp/tw/shots/";
const b64 = (f, type) => `data:image/${type};base64,${readFileSync(f).toString("base64")}`;
const mine = [
  ["Typist", "Tlwg Typist", "ใช้อยู่ตอนนี้ เส้นบาง"],
  ["Typist-Bold", "Tlwg Typist หนา", "แบบเดียวกันแต่เส้นหนา ส่วนมืดดำแน่นกว่า ใช้จำนวนตัวน้อยลงหนึ่งในสาม"],
  ["Typo", "Tlwg Typo", "ออกแบบตามพิมพ์ดีดไฟฟ้า แทบไม่ต่างจาก Typist"],
  ["Typo-Bold", "Tlwg Typo หนา", "แทบไม่ต่างจาก Typist หนา"],
  ["Typewriter", "Tlwg Typewriter", "หัวตัวกลมเหลี่ยม ออกไปทางตัวหนังสือจอคอมเก่า"],
  ["Typewriter-Bold", "Tlwg Typewriter หนา", "แบบจอคอมเก่า เส้นหนา"],
  ["Mono", "Tlwg Mono", "คล้าย Typewriter สระกว้างเต็มช่อง"],
  ["Mono-Bold", "Tlwg Mono หนา", "คล้าย Typewriter หนา"],
];
/** จากฟอนต์.คอม หมึกหมดแหว่งในตัวฟอนต์อยู่แล้ว จึงใช้หมึกเรียบ */
const f0nt = [
  ["PspimpdeedIII", "PS Pimpdeed III", "โดย ทัชชี่ พิมพ์ดีดไฟฟ้า ตัวเล็กในช่อง"],
  ["ps_pimpdeediiM", "PS Pimpdeed II กลาง", "โดย ทัชชี่ ถอดแบบจากพิมพ์ดีดไฟฟ้าซัมซุง ตัวผอมสูง"],
  ["PspimpdeedII", "PS Pimpdeed II", "โดย ทัชชี่ แทบไม่ต่างจาก II กลาง"],
  ["Pspimpdeed", "PS Pimpdeed", "โดย ทัชชี่ รุ่นแรก"],
  ["SOV_MuekMod", "หมึกหมด", "โดย uvSOV ผ้าหมึกใกล้หมด ตัวแหว่ง ทุกตัวกว้างเท่ากัน"],
  ["SOV_MuekMod_Bold", "หมึกหมด หนา", "โดย uvSOV หมึกใหม่ ตัวเต็ม เส้นหนา"],
];
const card = ([f, n, s], i) =>
  `<article><h3><b>${i}</b>${n}</h3><p>${s}</p><img class="l" alt="ตัวอย่างข้อความ ${n}" src="${b64(`${SHOTS}line-${f}.webp`, "webp")}"><img class="p" alt="ภาพที่วาดด้วย ${n}" src="${b64(`${SHOTS}font-${f}.webp`, "webp")}"></article>`;
const assets = readdirSync("dist/assets");
const faces = ["thai", "latin"].flatMap((s) =>
  [400, 600].map((w) => {
    const f = assets.find((x) => x.startsWith(`sarabun-${s}-${w}-`));
    return `@font-face{font-family:Sarabun;font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(`dist/assets/${f}`).toString("base64")});unicode-range:${s === "thai" ? "U+0E00-0E7F,U+25CC" : "U+0000-00FF,U+2013-2026"}}`;
  }),
);
writeFileSync(
  "reference/มอคอัปธีม/ฟอนต์.html",
  `<!doctype html><html lang="th"><meta charset="utf-8"><title>เลือกฟอนต์พิมพ์ดีดไทย</title><style>${faces.join("")}
*{box-sizing:border-box}body{margin:0;padding:24px 24px 60px;background:#e4e5e7;color:#1f2124;font:16px/1.6 Sarabun,sans-serif}
h1{margin:0;font-size:26px}h2{margin:36px 0 2px;font-size:21px}p{margin:0}.g{display:grid;gap:22px;margin-top:14px}.a{grid-template-columns:repeat(auto-fill,minmax(580px,1fr))}
article{padding:16px;background:#fff;box-shadow:0 2px 10px #0002}h3{display:flex;align-items:center;gap:10px;margin:0;font-size:19px}h3 b{display:grid;place-items:center;min-width:32px;height:32px;background:#1f2124;color:#fff}
article p{color:#4a4d54;min-height:52px}img{display:block;max-width:100%;border:1px solid #d5d6d9}.l{width:100%;margin-bottom:12px}.p{width:100%}</style>
<h1>ฟอนต์พิมพ์ดีดไทย 14 แบบ</h1><p>รูปเดียวกัน ตัววาดเดียวกัน ต่างกันแค่ฟอนต์ บอกเลขที่ชอบได้หลายแบบ</p>
<h2>จากฟอนต์.คอม</h2><div class="g a">${f0nt.map((x, i) => card(x, i + 9)).join("")}</div>
<h2>จาก TLWG</h2><div class="g a">${mine.map((x, i) => card(x, i + 1)).join("")}</div></html>`,
);
