// คำแปลของข้อความผิดพลาดที่มาจากตัววาด (engine/src) ตัวตรวจอ่านไฟล์ Rust แล้วฟ้องถ้าขาดคู่
const PAPER = "The paper size is incomplete";
export const FAULTS_EN: Record<string, string> = {
  ขนาดแผนที่ความเข้มไม่ตรงกับกระดาษ: "The darkness map doesn’t match the paper",
  เปิดตัวอักษรที่ฟอนต์นี้ไม่มี: "A letter you turned on isn’t in this font",
  น้ำหนักมือต้องเป็นตัวเลข: "Touch has to be a number",
  กระดาษไม่มีขนาด: "The paper has no size",
  ที่อยู่ฟอนต์ไม่ครบ: "A font is missing from the file",
  ที่อยู่ฟอนต์มีอักขระที่ใช้ไม่ได้: "The font address has characters that can’t be used",
  ความกว้างตัวอักษรต้องมากกว่าศูนย์: "Letters need a width above zero",
  ระยะช่องของเครื่องพิมพ์ดีดจริงไม่ถูกต้อง: "The typewriter’s spacing isn’t valid",
  มีตัวอักษรที่ไม่อยู่บนแป้น: "There’s a letter that isn’t on the keyboard",
  ต้องเปิดตัวอักษรไว้อย่างน้อยหนึ่งตัว: "Keep at least one letter turned on",
  เพดานต่อหนึ่งตัวต้องเป็นตัวเลข: "The limit per letter has to be a number",
  รอยแปรงขนาดไม่ตรงกับกระดาษ: "The brush strokes don’t match the paper",
  ตำแหน่งรูปอยู่นอกกระดาษ: "The photo sits outside the paper",
  ระยะห่างของช่องพิมพ์ต้องมากกว่าศูนย์: "Letter spacing has to be above zero",
  ข้อมูลการพิมพ์ไม่ครบหรือผิดรูป: "The typing data is incomplete or damaged",
  ค่าที่ปรับต้องเป็นตัวเลข: "Every setting has to be a number",
  ขนาดกระดาษไม่ครบ: PAPER,
  ค่าที่ส่งมาไม่ครบ: "Some settings are missing",
  ไม่รู้จักแบบน้ำหนักมือ: "Unknown kind of touch",
  ค่าสีไม่ครบ: "Some color settings are missing",
  ขนาดรูปไม่ตรง: "The photo size doesn’t match",
  "ภาพนี้มีตัวไทย ต้องใช้ฟอนต์ไทยด้วย": "This picture has Thai letters, so it needs a Thai font too",
};

/** ข้อความที่มีค่าอยู่ข้างใน `{}` คือค่าตามลำดับ เขียนแบบเดียวกับใน Rust */
const SHAPES: [string, string][] = [
  ["กระดาษ {} × {} เล็กหรือใหญ่เกินไป", "Paper of {} × {} is too small or too big"],
  ["ค่าปรับแสงเงาไม่ครบ ได้ {} ค่า", "Some light settings are missing, only {} arrived"],
  ["สี {} ต้องเขียนแบบ #rrggbb", "Color {} has to be written as #rrggbb"],
  ["อ่านไฟล์ฟอนต์ไม่ได้ {}", "Couldn’t read the font file: {}"],
  ["ฟอนต์ไม่มีตัว {}", "The font has no {}"],
  ["ตัว {} ไม่มีเส้น", "The letter {} has no outline"],
  ["ขนาดรูปไม่ตรง ได้ {} ไบต์ กระดาษ {} × {}", "The photo doesn’t fit: {} bytes for paper of {} × {}"],
];
const READY = SHAPES.map(([th, en]) => {
  const shape = th.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replaceAll("{}", "(.+?)");
  return [new RegExp(`^${shape}$`), en] as const;
});
/** ฉบับอังกฤษของข้อความที่มีค่าอยู่ข้างใน ไม่รู้จักคืนว่าง */
export function faultOf(th: string) {
  for (const [shape, en] of READY) {
    const got = shape.exec(th);
    if (!got) continue;
    let i = 0;
    return en.replace(/\{\}/g, () => got[++i]!);
  }
}
