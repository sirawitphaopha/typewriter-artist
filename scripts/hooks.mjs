// หลัง npm install ให้ git ใช้ตัวเตือนก่อน commit ใน .githooks คนที่โหลดโค้ดมาแบบ ZIP ไม่มี git ก็ข้ามไป
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

if (existsSync(".git"))
  try {
    execFileSync("git", ["config", "core.hooksPath", ".githooks"], { stdio: "ignore" });
  } catch {
    console.log("ตั้งตัวเตือนก่อน commit ไม่ได้ ใช้งานอย่างอื่นได้ตามปกติ");
  }
