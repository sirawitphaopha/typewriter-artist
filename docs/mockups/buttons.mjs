import { readFileSync, writeFileSync } from "node:fs";
const dir = "D:/typewriter-art/node_modules/lucide-react/dist/esm/icons/";
const names = ["image-up","crop","sun-moon","eraser","square","image","rectangle-vertical","rectangle-horizontal","pause","rotate-ccw","skip-forward","volume-2","pencil-line"];
const data = Object.fromEntries(await Promise.all(names.map(async (n) => [n, (await import("file:///" + dir + n + ".mjs")).__iconData.node])));
const icon = (n, s = 17) => {
  const node = data[n];
  return `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${node.map(([g, a]) => `<${g} ${Object.entries(a).filter(([k]) => k !== "key").map(([k, v]) => `${k}="${v}"`).join(" ")}/>`).join("")}</svg>`;
};
const b = (name, ic, cls = "", text = true) => `<button class="b ${cls}">${ic ? icon(ic) : ""}${text ? name : ""}</button>`;
const styles = [
  ["แบบแป้นตัวอักษร", "หน้าตาเดียวกับแป้นที่บอกว่าสีโอเค ขอบแดงบาง เงานิดเดียว"],
  ["แบนเรียบ", "สีไล่โทนอย่างเดียว ไม่มีขอบ ไม่มีเงา ไม่นูน"],
  ["ไล่โทนซ้ายไปขวา", "อ่อนทางซ้าย เข้มทางขวา ไม่นูน"],
  ["ไล่โทนทีละปุ่ม", "ปุ่มแรกอ่อนสุด ปุ่มถัดไปเข้มขึ้นทีละขั้น"],
  ["แป้นหนา", "เห็นความหนาข้างล่าง กดแล้วยุบลงไปจริง"],
  ["นุ่มฟู", "สีเดียวกับพื้น นูนด้วยเงาสองด้าน ปุ่มที่เลือกบุ๋มลง"],
  ["กระจกใส", "โปร่งแสงบนพื้นชมพูไล่สี ขอบสว่าง"],
  ["เม็ดยาเคลือบเงา", "ทรงมน มีแสงสะท้อนครึ่งบนแบบลูกแก้ว"],
  ["แป้นคีย์บอร์ด ✓ เลือกแล้ว", "ขอบแดงเข้ม เงาแข็ง กดแล้วจม ปล่อยแล้วเด้งคืน"],
  ["เรียบ แล้วลอยตอนชี้", "ปกติแบนมีแค่เส้นขอบ ชี้แล้วค่อยลอยขึ้นมีเงา"],
];
/** ของเดิม คัดสไตล์จริงมาจาก src/styles.css ไม่ใช่แบบให้เลือก */
const before = [
  ["เดิม", "ปุ่มบนเว็บจริงตอนนี้ รุ่น 0.2.1", "old"],
  ["ที่เพิ่งลอง", "แบบที่บอกว่าสามมิติแปลก ๆ", "tried"],
];
const panel = ([name, say, kind], i) => `
<section><h2>${kind ? `<b class="was">${name}</b>` : `<b>${i + 1}</b> ${name}`}</h2><p>${say}</p>
<div class="panel ${kind ?? `s${i + 1}`}">
  <div class="g two">${b("เปลี่ยนรูป", "image-up", "t1")}${b("ครอปรูป", "crop", "t2")}</div>
  <div class="g">${b("ปรับสีและแสงเงา", "sun-moon", "t3")}</div>
  <div class="g">${b("ล้างทั้งหมด เริ่มใหม่", "eraser", "t4")}</div>
  <h3>กระดาษ</h3>
  <div class="g four">${b("A5", "", "t1")}${b("A4", "", "on t2")}${b("A3", "", "t3")}${b("จัตุรัส", "square", "t4")}</div>
  <div class="g three">${b("ตามรูป", "image", "on t1")}${b("ตั้ง", "rectangle-vertical", "t2")}${b("นอน", "rectangle-horizontal", "t3")}</div>
  <div class="g play"><button class="b m">${icon("pause")}หยุด</button>${b("", "rotate-ccw", "t1", false)}${b("", "skip-forward", "t2", false)}${b("", "volume-2", "t3", false)}</div>
  <div class="g"><button class="b m">${icon("pencil-line")}วาดใหม่ตามค่าที่ปรับ</button></div>
  <h3>แต่ละสถานะ</h3>
  <div class="g five">${[["ปกติ", "t2"], ["ชี้", "hv t2"], ["กด", "dn t2"], ["เลือก", "on t2"], ["กดไม่ได้", "off"]].map(([n, c]) => b(n, "", c)).join("")}</div>
</div></section>`;
const css = `
@font-face{font-family:Sarabun;font-weight:400;src:url(/node_modules/@fontsource/sarabun/files/sarabun-thai-400-normal.woff2)format("woff2");unicode-range:U+0E00-0E7F}
@font-face{font-family:Sarabun;font-weight:500;src:url(/node_modules/@fontsource/sarabun/files/sarabun-thai-500-normal.woff2)format("woff2");unicode-range:U+0E00-0E7F}
@font-face{font-family:Sarabun;font-weight:600;src:url(/node_modules/@fontsource/sarabun/files/sarabun-thai-600-normal.woff2)format("woff2");unicode-range:U+0E00-0E7F}
@font-face{font-family:Sarabun;font-weight:400;src:url(/node_modules/@fontsource/sarabun/files/sarabun-latin-400-normal.woff2)format("woff2");unicode-range:U+0000-00FF}
@font-face{font-family:Sarabun;font-weight:500;src:url(/node_modules/@fontsource/sarabun/files/sarabun-latin-500-normal.woff2)format("woff2");unicode-range:U+0000-00FF}
@font-face{font-family:Sarabun;font-weight:600;src:url(/node_modules/@fontsource/sarabun/files/sarabun-latin-600-normal.woff2)format("woff2");unicode-range:U+0000-00FF}
*{box-sizing:border-box}body{margin:0;padding:24px;background:#eceded;color:#23262b;font:15px/1.6 Sarabun,sans-serif}
main{display:grid;grid-template-columns:repeat(auto-fit,330px);gap:26px 22px;justify-content:start;max-width:1738px;margin:auto}
h1.next{margin-top:34px!important}h1{margin:0 auto 14px;max-width:1738px;font-size:22px}h2{margin:0;font-size:18px;font-weight:600}h2 b{display:inline-grid;place-items:center;width:28px;height:28px;margin-right:4px;border-radius:50%;background:#23262b;color:#fff;font-size:15px}
section>p{margin:2px 0 8px;color:#5b5f66;font-size:14px;min-height:45px}
h3{margin:14px 0 6px;font-size:14px;font-weight:600}
.panel{padding:16px;background:#fff;border:1px solid #d9dadd}
.g{display:grid;gap:6px;margin-bottom:6px}.two{grid-template-columns:1fr 1fr}.three{grid-template-columns:1.2fr 1fr 1fr}.four{grid-template-columns:1fr 1fr 1fr 1.9fr}.five{grid-template-columns:1fr 1fr 1fr 1fr 1.35fr}.play{grid-template-columns:1fr 40px 40px 40px}
.b{background-origin:border-box!important;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:36px;padding:4px 8px;border:1px solid transparent;border-radius:8px;background:#fff;color:#23262b;font:500 15px/1.6 Sarabun,sans-serif;white-space:nowrap;cursor:pointer;transition:background-color .15s,box-shadow .15s,filter .15s,color .15s}
.five .b{font-size:14px;padding:4px 2px}
.off{cursor:not-allowed}
h2 b.was{width:auto;padding:0 12px;border-radius:99px;background:#5b5f66}
.old,.tried{--accent:#9c2f2f;--text:#23262b;--panel:#fff}
.old .b,.tried .b{border-color:color-mix(in oklab,var(--text) 16%,var(--panel));background-color:var(--panel)}
.old .b:hover,.old .hv,.tried .b:hover,.tried .hv{background-color:color-mix(in oklab,var(--accent) 12%,var(--panel));border-color:color-mix(in oklab,var(--accent) 45%,var(--panel))}
.old .dn,.old .b:active,.tried .dn,.tried .b:active{background-color:color-mix(in oklab,var(--accent) 20%,var(--panel))}
.old .on,.tried .on{background-color:color-mix(in oklab,var(--accent) 14%,var(--panel));border-color:var(--accent);color:color-mix(in oklab,var(--accent) 80%,var(--text))}
.tried .b{background-image:linear-gradient(rgb(255 255 255/.7),transparent 45%,color-mix(in oklab,var(--accent) 15%,transparent));box-shadow:inset 0 1px 0 rgb(255 255 255/.75),inset 0 -1px 0 color-mix(in oklab,var(--accent) 14%,transparent),0 1px 2px color-mix(in oklab,var(--text) 20%,transparent)}
.tried .on,.tried .dn,.tried .b:active{background-image:linear-gradient(color-mix(in oklab,var(--accent) 22%,transparent),color-mix(in oklab,var(--accent) 3%,transparent) 60%,rgb(255 255 255/.3));box-shadow:inset 0 1px 3px color-mix(in oklab,var(--accent) 38%,transparent)}
.old .m,.old .m:hover{border-color:var(--accent);background:var(--accent);color:#fff}.old .m:hover{background:color-mix(in oklab,var(--accent) 84%,black)}
.tried .m,.tried .m:hover{border-color:color-mix(in oklab,var(--accent) 82%,black);background:linear-gradient(rgb(255 255 255/.2),transparent 50%,rgb(0 0 0/.2)),var(--accent);box-shadow:inset 0 1px 0 rgb(255 255 255/.3),0 1px 3px color-mix(in oklab,var(--accent) 45%,transparent);color:#fff}
.old .off,.old .off:hover,.tried .off,.tried .off:hover{background-image:none!important}
/* สีชุดเดียวกับแป้นตัวอักษร */
.b{--a:#fbf3f2;--b:#ecc9c6;--line:#c98f8b;--red:#9c2f2f;--deep:#6f1d20}
.on{color:var(--red)}
/* 1 */
.s1 .b{border-color:var(--line);background:linear-gradient(var(--a),var(--b));box-shadow:0 1px 1px rgb(35 38 43/.22)}
.s1 .b:hover,.s1 .hv{border-color:var(--red);background:linear-gradient(#f6e3e1,#e3b3af)}
.s1 .dn,.s1 .b:active{border-color:var(--red);background:linear-gradient(#dfb0ac,#edccc9);box-shadow:none}
.s1 .on{border-color:var(--red);background:linear-gradient(#d9a29e,#efd0cd);box-shadow:inset 0 1px 2px rgb(111 29 32/.35)}
.s1 .m{border-color:var(--deep);background:linear-gradient(#b14543,#86282a);color:#fff}.s1 .m:hover{background:linear-gradient(#9f3b3a,#732022)}
/* 2 */
.s2 .b{background:linear-gradient(var(--a),var(--b))}
.s2 .b:hover,.s2 .hv{background:linear-gradient(#f6e0de,#e2aeaa)}.s2 .dn,.s2 .b:active{background:linear-gradient(#ecc9c6,#d99b96)}
.s2 .on{background:linear-gradient(#c96f6b,#a83c3b);color:#fff}
.s2 .m{background:linear-gradient(#a83a39,#7a2224);color:#fff}.s2 .m:hover{background:linear-gradient(#953130,#681b1d)}
/* 3 */
.s3 .b{background:linear-gradient(90deg,var(--a),#e6b8b4)}
.s3 .b:hover,.s3 .hv{background:linear-gradient(90deg,#f5dedc,#d99c97)}.s3 .dn,.s3 .b:active{background:linear-gradient(90deg,#eac5c2,#cb837e)}
.s3 .on{background:linear-gradient(90deg,#cf7f7b,#9c2f2f);color:#fff}
.s3 .m{background:linear-gradient(90deg,#b34846,#6f1d20);color:#fff}.s3 .m:hover{background:linear-gradient(90deg,#9d3b3a,#5d1619)}
/* 4 */
.s4 .t1{background:#fbf0ef}.s4 .t2{background:#f5dddb}.s4 .t3{background:#edc7c4}.s4 .t4{background:#e2aeaa}
.s4 .b:hover,.s4 .hv{filter:brightness(.94) saturate(1.3)}.s4 .dn,.s4 .b:active{filter:brightness(.86) saturate(1.35)}
.s4 .on{background:var(--red);color:#fff}.s4 .m{background:var(--deep);color:#fff}
/* 5 */
.s5 .g{gap:8px;margin-bottom:11px}.s5 .b{border-color:var(--line);background:#f9e9e7;box-shadow:0 4px 0 var(--line)}
.s5 .b:hover,.s5 .hv{border-color:#b56a66;background:#f3d8d5;box-shadow:0 4px 0 #b56a66}
.s5 .dn,.s5 .b:active{translate:0 4px;background:#ecc9c6;box-shadow:none}
.s5 .on{translate:0 3px;border-color:var(--red);background:#e3b1ad;box-shadow:0 1px 0 var(--red)}
.s5 .m{border-color:var(--deep);background:#a83635;box-shadow:0 4px 0 var(--deep);color:#fff}.s5 .m:hover{border-color:#5b1517;background:#962d2d;box-shadow:0 4px 0 #5b1517}
/* 6 */
.s6{background:#f4e4e2}.s6 .g{gap:12px;margin-bottom:12px}.s6 .b{border-radius:14px;background:#f4e4e2;box-shadow:4px 4px 9px #d3b9b6,-4px -4px 9px #fff}
.s6 .b:hover,.s6 .hv{color:var(--red);box-shadow:5px 5px 12px #c6a7a3,-5px -5px 12px #fff}
.s6 .dn,.s6 .b:active,.s6 .on{box-shadow:inset 3px 3px 7px #d0b3b0,inset -3px -3px 7px #fff}.s6 .on{color:var(--red);font-weight:600}
.s6 .m{background:linear-gradient(145deg,#b04040,#862729);color:#fff}.s6 .m:hover{color:#fff;background:linear-gradient(145deg,#9b3535,#731e20)}
/* 7 */
.s7{background:radial-gradient(circle at 12% 8%,#e9a7a2,transparent 48%),radial-gradient(circle at 92% 38%,#dd8e8b,transparent 46%),radial-gradient(circle at 20% 92%,#e8aaa4,transparent 50%),#f6dedb}
.s7 .b{border-radius:12px;border-color:rgb(255 255 255/.85);background:rgb(255 255 255/.45);box-shadow:0 3px 10px rgb(111 29 32/.15);backdrop-filter:blur(8px)}
.s7 .b:hover,.s7 .hv{background:rgb(255 255 255/.75)}.s7 .dn,.s7 .b:active{background:rgb(255 255 255/.25);box-shadow:none}
.s7 .on{border-color:rgb(255 255 255/.55);background:rgb(156 47 47/.75);color:#fff}
.s7 .m{border-color:rgb(255 255 255/.4);background:rgb(111 29 32/.9);color:#fff}.s7 .m:hover{background:rgb(90 20 23/.95)}
/* 8 */
.s8 .b{border-radius:99px;border-color:#d8a5a1;background:linear-gradient(rgb(255 255 255/.85),rgb(255 255 255/.25) 48%,transparent 52%),linear-gradient(#f3d4d1,#e6b3af);box-shadow:0 2px 5px rgb(156 47 47/.2)}
.s8 .b:hover,.s8 .hv{border-color:#bd716c;background:linear-gradient(rgb(255 255 255/.75),rgb(255 255 255/.2) 48%,transparent 52%),linear-gradient(#ebbfbb,#d9958f)}
.s8 .dn,.s8 .b:active{background:linear-gradient(#d18984,#e6b3af);box-shadow:none}
.s8 .on{border-color:var(--red);background:linear-gradient(rgb(255 255 255/.45),rgb(255 255 255/.1) 48%,transparent 52%),linear-gradient(#c05a56,#a43a39);color:#fff}
.s8 .m{border-color:var(--deep);background:linear-gradient(rgb(255 255 255/.4),rgb(255 255 255/.08) 48%,transparent 52%),linear-gradient(#a23534,#7a2224);color:#fff}.s8 .m:hover{background:linear-gradient(rgb(255 255 255/.32),rgb(255 255 255/.05) 48%,transparent 52%),linear-gradient(#8f2c2c,#661a1c)}
/* 9 */
.s9 .g{gap:9px;margin-bottom:10px}
/* เลือกแล้ว กดแล้วจม ปล่อยแล้วเด้งคืน */
.s9 .b{transition:translate .38s linear(0,.55 12%,1.24 28%,1.3 34%,.9 54%,.95 62%,1.04 76%,1),box-shadow .38s linear(0,.55 12%,1.24 28%,1.3 34%,.9 54%,.95 62%,1.04 76%,1),background-color .12s}.s9 .b:active{transition-duration:.05s}
.s9 .b{border:1.5px solid var(--deep);border-radius:3px;background:#fdf6f5;box-shadow:3px 3px 0 #d79f9b}
.s9 .b:hover,.s9 .hv{background:#f5dddb;box-shadow:3px 3px 0 var(--red)}.s9 .dn,.s9 .b:active{translate:3px 3px;background:#ecc9c6;box-shadow:none}
.s9 .on{translate:2px 2px;background:#e3b1ad;box-shadow:1px 1px 0 var(--deep);color:var(--deep)}
.s9 .m{background:var(--red);box-shadow:3px 3px 0 #d79f9b;color:#fff}.s9 .m:hover{background:#842425}
/* 10 */
.s10 .b{border-color:#dcb3b0;background:#fff}
.s10 .b:hover,.s10 .hv{translate:0 -2px;border-color:var(--line);background:linear-gradient(var(--a),var(--b));box-shadow:0 5px 12px rgb(156 47 47/.25)}
.s10 .dn,.s10 .b:active{translate:0;background:var(--b);box-shadow:none}
.s10 .on{border-color:var(--red);background:#f5dddb}
.s10 .m{border-color:var(--red);background:var(--red);color:#fff}.s10 .m:hover{background:linear-gradient(#ab3a39,#86282a)}
.panel .off,.panel .off:hover{background:#efefef;color:#8d9096;border-color:#dcdcdf;box-shadow:none;filter:none;translate:none}
`;
// ฝังฟอนต์ในไฟล์ เปิดที่ไหนก็หน้าตาเหมือนกัน
const inside = css.replace(/url\((\/node_modules[^)]+)\)/g, (_, u) => `url(data:font/woff2;base64,${readFileSync("D:/typewriter-art" + u).toString("base64")})`);
writeFileSync("D:/typewriter-art/docs/mockups/buttons.html", `<!doctype html><html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ปุ่ม 10 แบบ</title><style>${inside}</style><h1>ของเดิมไว้เทียบ</h1><main>${before.map(panel).join("")}</main><h1 class="next">10 แบบให้เลือก</h1><main>${styles.map(panel).join("")}</main></html>`);
