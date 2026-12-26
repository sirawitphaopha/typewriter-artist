// สร้างหน้าอธิบายเป็นเว็บแยก ใช้แชร์เป็นลิงก์ได้โดยไม่ต้องเปิดเซิร์ฟเวอร์
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  plugins: [react({ include: /\/src\/explain\/[A-Z].+\.tsx$/ })],
  build: {
    target: "es2023",
    outDir: "dist/explain",
    rollupOptions: { input: "explain.html" },
    assetsInlineLimit: 0,
    modulePreload: false,
  },
});
