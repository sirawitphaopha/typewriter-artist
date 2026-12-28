// มอคอัปธีมสี หน้าเว็บจริงทั้งหน้า เปลี่ยนแค่สี · สีของแต่ละธีมอยู่ src/lib/themes.json
// หน้าเว็บกับภาพเครื่องแต่ละสีเก็บมาจากโครมด้วย /api/devshot (theme-dom.html กับ theme-<เลข>.webp) · ผลลัพธ์มีรูปที่ห้ามขึ้น GitHub จึงอยู่ใน reference/
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
const SHOTS = "D:/dev/tmp/tw/shots/";
const OUT = "reference/มอคอัปธีม";
const themes = JSON.parse(readFileSync("src/lib/themes.json", "utf8"));
const assets = readdirSync("dist/assets");
const css = readFileSync(`dist/assets/${assets.find((f) => /^index-.*\.css$/.test(f))}`, "utf8").replace(
  /url\(([^)]+)\)/g,
  (all, u) => {
    const f = u.replace(/["']|^\.\//g, "");
    return /^sarabun-(thai|latin)-/.test(f)
      ? `url(data:font/woff2;base64,${readFileSync(`dist/assets/${f}`).toString("base64")})`
      : all.startsWith("url(data:")
        ? all
        : "url(data:,)";
  },
);
const light = (h) =>
  [0.299, 0.587, 0.114].reduce((s, k, i) => s + (k * parseInt(h.slice(1 + i * 2, 3 + i * 2), 16)) / 255, 0);
const list = themes.map(({ name, say, screen, panel, text, accent, body }, i) => ({
  name,
  say,
  colors: [screen, panel, text, accent, body],
  dark: light(panel) < 0.4,
  vars: `--screen:${screen};--panel:${panel};--text:${text};--accent:${accent};--onaccent:${light(accent) > 0.55 ? "#1a1a1a" : "#ffffff"}`,
  pic: `data:image/webp;base64,${readFileSync(`${SHOTS}theme-${i}.webp`).toString("base64")}`,
}));
const js = (v) => JSON.stringify(v).replaceAll("<", "\\u003c");
const dots = (t) => t.colors.map((c) => `<i style="background:${c}"></i>`).join("");
const page = `<!doctype html><html lang="th"><meta charset="utf-8"><title>เลือกธีมสี 20 แบบ</title><style>${css.match(/@font-face\{[^}]*Sarabun[^}]*\}/g).join("")}
*{box-sizing:border-box}body{margin:0;padding:24px 20px 60px;background:#d9dadd;color:#1f2124;font:16px/1.6 Sarabun,sans-serif;height:auto;overflow:auto}
h1{margin:0 0 4px;font-size:26px}p{margin:0}nav{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px;margin:16px 0 30px}
nav a{display:flex;align-items:center;gap:8px;padding:8px 10px;background:#fff;color:inherit;text-decoration:none;border:1px solid #b9bbc0}nav a:hover{border-color:#1f2124}
b.n{display:inline-grid;place-items:center;min-width:30px;height:30px;padding:0 6px;background:#1f2124;color:#fff;font-size:16px}
.dots{display:inline-flex;margin-left:auto}.dots i{width:18px;height:18px;border:1px solid #0003;margin-left:-1px}
main{display:grid;grid-template-columns:repeat(auto-fit,1240px);gap:34px 20px;justify-content:center}
section h2{display:flex;align-items:center;gap:10px;margin:0;font-size:21px}section p{margin:2px 0 8px;color:#4a4d54}
iframe{display:block;width:1240px;height:775px;border:0;box-shadow:0 6px 24px #0003}</style>
<h1>ธีมสีของเว็บ 20 แบบ</h1><p>ทุกกรอบคือหน้าเว็บจริง เปลี่ยนแค่สี ชี้และกดปุ่มดูได้ แผงซ้ายเลื่อนได้ บอกเลขที่ชอบได้หลายธีม</p>
<nav>${list.map((t, i) => `<a href="#t${i}"><b class="n">${i || "เดิม"}</b>${t.name}<span class="dots">${dots(t)}</span></a>`).join("")}</nav>
<main>${list.map((t, i) => `<section id="t${i}"><h2><b class="n">${i || "เดิม"}</b>${t.name}<span class="dots" style="margin-left:0">${dots(t)}</span></h2><p>${t.say}</p><iframe title="${t.name}" data-i="${i}"></iframe></section>`).join("")}</main>
<script>const css=${js(css)},dom=${js(readFileSync(`${SHOTS}theme-dom.html`, "utf8"))},list=${js(list.map(({ vars, dark, pic }) => ({ vars, dark, pic })))};
for(const f of document.querySelectorAll("iframe")){const t=list[f.dataset.i];f.onload=()=>{const d=f.contentDocument,a=d.querySelector("[data-app]");a.style.cssText=t.vars;t.dark&&a.setAttribute("data-dark","");
const m=d.querySelector("[data-machine]");m.src=t.pic;m.style.cssText="width:100%;height:100%;object-fit:cover";
d.addEventListener("click",e=>{const b=e.target.closest("[aria-pressed]");if(b){for(const x of b.parentElement.children)x.hasAttribute("aria-pressed")&&x.setAttribute("aria-pressed",x===b)}});f.onload=null};
f.srcdoc="<!doctype html><html><head><style>"+css+"</style></head><body><div id=root>"+dom+"</div></body></html>"}</script></html>`;
mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/ธีม.html`, page);
console.log(Math.round(page.length / 1024), "KB");
