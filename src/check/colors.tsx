// ตรวจธีมสีกับโหมดมืด ตัวหนังสือต้องอ่านออกทุกแบบ
import { FIRST_TONES, read, type Tones } from "../lib/keep";
import { THEMES } from "../lib/themes";
import type { Test } from "./steps";
import { all, button, must, press, solid, wait } from "./tools";

const mixer = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
/** ความสว่างตามสูตร WCAG ให้ผืนผ้าใบแปลงสีเป็นตัวเลข */
const bright = (...layers: string[]) => {
  for (const c of layers) {
    mixer.fillStyle = c;
    mixer.fillRect(0, 0, 1, 1);
  }
  const [r, g, b] = [...mixer.getImageData(0, 0, 1, 1).data].map((v) =>
    v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
/** ตัวหนังสือบนปุ่มทุกปุ่มต้องอ่านออก สีปุ่มค่อย ๆ เปลี่ยน ระหว่างนั้นสีตัวกับพื้นสวนกันได้ จึงดูซ้ำจนนิ่ง จางจริงก็ยังตก */
async function readable(when: string) {
  for (let i = 0; i < 10; i++)
    try {
      return clear(when);
    } catch {
      await wait(150);
    }
  clear(when);
}
function clear(when: string) {
  const panel = getComputedStyle(document.querySelector("aside")!).backgroundColor;
  for (const e of all("aside h1, aside .btn:enabled, .btn-main:enabled, header .btn:enabled")) {
    const name = (e as HTMLElement).innerText.trim();
    if (!name) continue;
    const { color, backgroundColor } = getComputedStyle(e);
    const [a, b] = [bright(panel, backgroundColor, color), bright(panel, backgroundColor)].sort((x, y) => y - x);
    const ratio = (a! + 0.05) / (b! + 0.05);
    must(ratio >= 4.5, `${when} ${name} ตัวหนังสือจางไป ${ratio.toFixed(2)} สี ${color} พื้น ${backgroundColor}`);
  }
}

export const colors: Test[] = [
  [
    "ธีมทุกธีมเปลี่ยนสีเว็บและเครื่อง ตัวหนังสืออ่านออก เลือกสีเครื่องแยกได้",
    async () => {
      const kept = () => read<Tones>("tones", FIRST_TONES);
      const pick = async (group: string, name: string) =>
        press(name, document.querySelector(`[role=group][aria-label='${group}']`)!);
      const app = document.querySelector<HTMLElement>("[data-app]")!;
      const box = () => document.querySelector<HTMLElement>("[data-pop]");
      const opener = button("เลือกธีมสี")!;
      must(!box() && !button(THEMES[3]!.name), "ยังไม่กดปุ่ม รายการธีมต้องไม่อยู่ในแผง");
      for (const at of ["start", "end"] as const) {
        opener.scrollIntoView({ block: at });
        await wait(100);
        await press("เลือกธีมสี");
        await wait(100);
        const r = box()!.getBoundingClientRect();
        const side = opener.closest("aside")!.getBoundingClientRect().right;
        must(r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth, `ปุ่มอยู่ ${at} กล่องธีมล้นจอ`);
        must(r.left >= side, `ปุ่มอยู่ ${at} กล่องธีมทับแผงซ้าย`);
        must(solid(box()!), "พื้นกล่องธีมโปร่งใส");
        if (at === "end") break;
        dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
        await wait(60);
        must(!box(), "กด Esc แล้วกล่องธีมต้องปิด");
      }
      for (const x of THEMES) {
        await pick("ธีมของเว็บ", x.name);
        await wait(200); // สีปุ่มค่อย ๆ เปลี่ยน
        const now = kept();
        must(app.style.getPropertyValue("--accent") === x.accent && now.body === x.body, `ธีม ${x.name} สีไม่ครบ`);
        must(!!app.dataset.dark === x.say.startsWith("โหมดมืด"), `ธีม ${x.name} โหมดมืดไม่ตรง`);
        await readable(x.name);
      }
      must(box(), "เลือกธีมแล้วกล่องต้องยังเปิดให้ลองต่อ");
      await press("โหมดมืด");
      must(!app.dataset.dark && kept().accent === "#1a1a1a", "ปิดโหมดมืดต้องกลับไปธีมสว่างที่ใช้ล่าสุด");
      const away = async () => {
        document.querySelector("main, canvas")!.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
        await wait(60);
        must(!box(), "กดนอกกล่องแล้วกล่องต้องปิด");
      };
      await away();
      must(!button("เครื่องสีเขียวมินต์"), "ยังไม่กดปุ่ม สีเครื่องต้องไม่อยู่ในแผง");
      await press("สีเครื่องพิมพ์ดีด");
      await wait(100);
      const b = box()!.getBoundingClientRect();
      must(b.top >= 0 && b.bottom <= innerHeight && solid(box()!), "กล่องสีเครื่องล้นจอหรือพื้นโปร่งใส");
      await pick("สีเครื่องพิมพ์ดีด", "เครื่องสีเขียวมินต์");
      must(button("สีเครื่องพิมพ์ดีด")!.innerText.includes("เขียวมินต์"), "ปุ่มต้องบอกสีเครื่องที่ใช้อยู่");
      await away();
      await press("เลือกธีมสี");
      await pick("ธีมของเว็บ", "กรมท่า");
      must(kept().body === "#9cc7b4" && kept().screen === "#e6e9f1", "เลือกสีเครื่องเองแล้ว เปลี่ยนธีมสีเครื่องต้องอยู่เดิม");
      await away();
      await press("สีเครื่องพิมพ์ดีด");
      await press("ให้เครื่องสีตามธีม");
      must(kept().body === "#1f2a55", "กลับไปตามธีมแล้วสีเครื่องต้องเป็นของธีมนั้น");
      await away();
      await press("คืนสีตั้งต้น");
      must(kept().body === FIRST_TONES.body && !kept().own, "คืนสีตั้งต้นไม่ครบ");
    },
  ],
  [
    "ปุ่มโหมดมืดยาวเท่าปุ่มสองภาษารวมกัน",
    async () => {
      const edge = (n: string) => button(n)!.getBoundingClientRect();
      for (const [lang, name] of [
        ["English", "Dark mode"],
        ["ไทย", "โหมดมืด"],
      ] as const) {
        await press(lang);
        await wait(300);
        const [th, en, dark] = [edge("ไทย"), edge("English"), edge(name)];
        // ปุ่มที่กดค้างอยู่จมลงไปทางขวาล่างเล็กน้อย
        const near = Math.abs(dark.left - th.left) < 4 && Math.abs(dark.right - en.right) < 4;
        must(near, `${lang} กว้างไม่เท่า ${th.left} ถึง ${en.right} กับ ${dark.left} ถึง ${dark.right}`);
      }
    },
  ],
  [
    "โหมดมืด ตัวหนังสืออ่านออกทุกปุ่ม สลับกลับแล้วได้สีที่แต่งไว้คืน",
    async () => {
      const accent = document.querySelector<HTMLInputElement>('input[type=color][aria-label="ปุ่มและแถบเลื่อน"]')!;
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      const was = accent.value;
      set.call(accent, "#1f5f8b");
      accent.dispatchEvent(new Event("input", { bubbles: true }));
      await wait(100);
      await press("โหมดมืด");
      await wait(400);
      must(document.querySelector("[data-dark]"), "กดแล้วไม่มืด");
      await readable("โหมดมืด");
      await press("โหมดมืด");
      await wait(100);
      must(!document.querySelector("[data-dark]") && accent.value === "#1f5f8b", `สีที่แต่งไว้หาย ได้ ${accent.value}`);
      set.call(accent, was);
      accent.dispatchEvent(new Event("input", { bubbles: true }));
    },
  ],
];
