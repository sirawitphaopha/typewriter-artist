// เวลาที่ผ่านไป เดินเองทุกวินาทีแม้ตัวเลขอื่นยังไม่ขยับ
import { useEffect, useState } from "react";
import { t } from "../lib/lang";
import { span } from "../lib/span";

/** from คือเวลาเริ่มตาม performance.now */
export function Since({ from }: { from: number }) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    const id = setInterval(() => setNow(performance.now()), 250);
    return () => clearInterval(id);
  }, []);
  return <span className="tabular-nums">{t("ผ่านไป {time}", { time: span((now - from) / 1000) })}</span>;
}
