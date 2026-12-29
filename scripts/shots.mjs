// โฟลเดอร์ที่ตัวตรวจเก็บภาพกับเสียง ตั้งเองได้ด้วยตัวแปร SHOTS ไม่ตั้งคือโฟลเดอร์ชั่วคราวของเครื่อง
import { tmpdir } from "node:os";
import { join } from "node:path";

export const SHOTS = process.env.SHOTS || join(tmpdir(), "typewriter-art-shots");
