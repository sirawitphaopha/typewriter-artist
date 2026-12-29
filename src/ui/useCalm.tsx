// ค่าที่เปลี่ยนรัว ๆ รอมือหยุดก่อนค่อยส่งต่อ ใช้กับงานที่คิดหนัก
import { useEffect, useState } from "react";

export function useCalm<V>(value: V, ms: number) {
  const [calm, setCalm] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setCalm(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return calm;
}
