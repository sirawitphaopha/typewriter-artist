import { mkdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// รับภาพหน้าจอจากโครมมาเก็บเป็นไฟล์ ใช้ตอนตรวจงานเท่านั้น ไม่ติดไปกับเว็บที่ build
function devshot() {
  const dir = "D:/dev/tmp/tw/shots";
  return {
    name: "devshot",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/api/devshot", (req, res) => {
        const parts = [];
        req.on("data", (c) => parts.push(c));
        req.on("end", () => {
          const name = basename(new URL(req.url, "http://x").searchParams.get("name") ?? "shot.bin");
          mkdirSync(dir, { recursive: true });
          const body = Buffer.concat(parts);
          writeFileSync(join(dir, name), body);
          res.setHeader("content-type", "application/json");
          res.end(JSON.stringify({ name, bytes: body.length }));
        });
      });
    },
  };
}

export default defineConfig({
  base: "./",
  // โค้ดทุกไฟล์ใช้นามสกุล .tsx เพราะ IDM ดัก .ts ไปโหลดเป็นวิดีโอ จึงต้องบอกว่าไฟล์ไหนเป็นหน้าจอจริง
  plugins: [react({ include: /\/src\/(ui\/.+|(explain|slides)\/[A-Z].+|App|main)\.tsx$/ }), tailwindcss(), devshot()],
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
    chunkSizeWarningLimit: 1200,
    rollupOptions: { input: ["index.html", "explain.html", "slides.html"] },
  },
});
