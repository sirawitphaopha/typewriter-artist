// ตรวจเสียงปุ่มบนเว็บ
import { played, press as pressSound } from "../scene/keyclick";
import { openAll, type Test } from "./steps";
import { button, must, slide } from "./tools";

export const clicks: Test[] = [
  [
    "กดปุ่มมีเสียงแป้นทั้งกดและปล่อย ปุ่มที่กดไม่ได้เงียบ เลื่อนแถบสุดซ้ายแล้วเงียบทั้งเว็บ",
    async () => {
      await openAll();
      const tap = (e: Element) => {
        const before = { ...played };
        for (const type of ["pointerdown", "pointerup"]) e.dispatchEvent(new PointerEvent(type, { bubbles: true }));
        return [played.down - before.down, played.up - before.up].join();
      };
      const on = button("สุ่มใหม่")!;
      await slide("เสียงปุ่มบนเว็บ", 0.5);
      must(tap(on) === "1,1" && tap(on.querySelector("svg")!) === "1,1", "กดปุ่มหนึ่งครั้งต้องมีเสียงกดหนึ่ง เสียงปล่อยหนึ่ง");
      must(tap(document.querySelector("aside h1")!) === "0,0", "กดตัวหนังสือต้องไม่มีเสียง");
      on.disabled = true;
      must(tap(on) === "0,0", "ปุ่มที่กดไม่ได้ต้องเงียบ");
      on.disabled = false;
      const [d, u] = (["down", "up"] as const).map((k) => pressSound(48_000, 7, k, "small"));
      const top = (v: Float32Array) => v.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
      must(top(d!) > 0.9 && top(u!) > 0.3 && top(u!) < top(d!), "เสียงปล่อยต้องเบากว่าเสียงกด");
      await slide("เสียงปุ่มบนเว็บ", 0);
      must(tap(on) === "0,0", "ปิดเสียงปุ่มแล้วต้องเงียบ");
      await slide("เสียงปุ่มบนเว็บ", 0.5);
    },
  ],
];
