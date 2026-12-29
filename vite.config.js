import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { SHOTS } from "./scripts/shots.mjs";

// รับภาพหน้าจอจากโครมมาเก็บเป็นไฟล์ ใช้ตอนตรวจงานเท่านั้น ไม่ติดไปกับเว็บที่ build
const MOST = 200e6; // ไบต์
function devshot() {
  return {
    name: "devshot",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/api/devshot", (req, res) => {
        const no = (code, why) => {
          res.statusCode = code;
          res.end(why);
        };
        // เว็บอื่นที่เปิดอยู่ในเบราว์เซอร์เดียวกันสั่งเขียนไฟล์ลงเครื่องไม่ได้
        if (req.method !== "POST" || req.headers.origin !== `http://${req.headers.host}`)
          return no(403, "not this page");
        const name = basename(new URL(req.url, "http://x").searchParams.get("name") ?? "shot.bin");
        if (!/^[^.][^<>:"|?*]*$/.test(name)) return no(400, "bad name");
        const parts = [];
        let size = 0;
        req.on("data", (c) => {
          size += c.length;
          if (size <= MOST) parts.push(c);
        });
        req.on("end", () => {
          if (size > MOST) return no(413, "too big");
          try {
            mkdirSync(SHOTS, { recursive: true });
            writeFileSync(join(SHOTS, name), Buffer.concat(parts));
          } catch (e) {
            return no(500, String(e));
          }
          res.setHeader("content-type", "application/json");
          res.end(JSON.stringify({ name, bytes: size, dir: SHOTS }));
        });
      });
    },
  };
}

// สัญญาของฟอนต์ เสียง และตัวเปิดโมเดล ต้องไปกับเว็บด้วย ของแพ็กเกจ npm ที่เหลือ vite รวมให้ใน licenses/packages.md
const LICENSES = {
  "typewriter-artist-MIT.txt": "LICENSE-MIT",
  "typewriter-artist-and-draco-Apache-2.0.txt": "LICENSE-APACHE",
  "courier-prime.txt": "src/fonts/CourierPrime-LICENSE.txt",
  "tlwg.txt": "src/fonts/thai/TLWG-LICENSE.txt",
  "ps-pimpdeed.txt": "src/fonts/thai/PIMPDEED-LICENSE.txt",
  "lgpl-2.1.txt": "src/fonts/thai/LGPL-2.1.txt",
  "sov-muekmod.txt": "src/fonts/thai/MUEKMOD-LICENSE.txt",
  "th-sarabun-new.txt": "src/fonts/THSarabunNew-LICENSE.txt",
  "sarabun.txt": "node_modules/@fontsource/sarabun/LICENSE",
  "platen.txt": "src/vendor/platen/LICENSE.txt",
};
function licenses() {
  return {
    name: "licenses",
    apply: "build",
    generateBundle() {
      for (const [name, from] of Object.entries(LICENSES))
        this.emitFile({ type: "asset", fileName: `licenses/${name}`, source: readFileSync(from) });
    },
  };
}

export default defineConfig({
  base: "./",
  // โค้ดทุกไฟล์ใช้นามสกุล .tsx เพราะ IDM ดัก .ts ไปโหลดเป็นวิดีโอ จึงต้องบอกว่าไฟล์ไหนเป็นหน้าจอจริง
  plugins: [
    react({ include: /\/src\/(ui\/.+|(explain|slides)\/[A-Z].+|App|main)\.tsx$/ }),
    tailwindcss(),
    devshot(),
    licenses(),
  ],
  server: {
    port: 3920,
    strictPort: true,
    host: "127.0.0.1",
    // ของที่คอมไพล์ออกมาใน pkg ต้องเฝ้า ไม่งั้นคอมไพล์ตัววาดใหม่แล้วหน้าเว็บยังได้ของเก่าปนของใหม่
    watch: { ignored: [/engine[\\/]target[\\/](?!pkg)/, "**/reference/**"] },
  },
  worker: { format: "es" },
  build: {
    target: "es2023",
    license: { fileName: "licenses/packages.md" },
    chunkSizeWarningLimit: 1200,
    rollupOptions: { input: ["index.html", "explain.html", "slides.html"] },
  },
});
