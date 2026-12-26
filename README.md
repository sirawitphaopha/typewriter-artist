# วาดภาพด้วยพิมพ์ดีด

ใส่รูปหนึ่งรูป แล้วเครื่องพิมพ์ดีด 3 มิติพิมพ์รูปนั้นออกมาด้วยตัวอักษรบนแป้นพิมพ์อังกฤษ 94 ตัว ทุกตัวตั้งตรงและขนาดเท่ากัน

รุ่นล่าสุด 0.1.0 (27 ธ.ค. 2569)

## เปิดใช้

```powershell
npm install
npm run wasm
npm run dev
```

แล้วเปิด http://localhost:3920

## โค้ดอยู่ตรงไหน

| อยากแก้ | ไปที่ |
|---|---|
| วิธีเลือกว่าจะพิมพ์ตัวไหน ตรงไหน | `engine/src/artist.rs` |
| ปรับแสงเงาของรูปก่อนวาด | `engine/src/photo.rs` |
| ลำดับการพิมพ์ | `engine/src/plan.rs` |
| ไฟล์ SVG กับ HTML | `engine/src/export.rs` |
| เครื่องพิมพ์ดีด 3 มิติ | `src/scene/` ตัวเครื่อง `machine.tsx` การพิมพ์ `stage.tsx` กล้องกับแสง `view.tsx` |
| หน้าจอ | `src/ui/` |
| หน้าอธิบายวิธีทำงาน (`/explain.html`) | `src/explain/` |
| ขนาดกระดาษ แถบปรับ ค่าสำเร็จรูป | `src/lib/paper.tsx` |

## ตรวจ

| แก้อะไร | รันอะไร |
|---|---|
| Rust | `cargo test --release` กับ `cargo clippy --all-targets` ใน `engine` แล้ว `npm run wasm` |
| หน้าเว็บ | `npm run check` แล้วเปิด http://localhost:3920/?check=1 รอราวหนึ่งนาทีครึ่ง ผลอยู่บนชื่อแท็บ |

โค้ดทุกไฟล์ใช้นามสกุล `.tsx` เพราะ IDM ดัก `.ts` ไปโหลดเป็นวิดีโอ

ฟอนต์ Courier Prime สัญญา SIL Open Font License อยู่ `src/fonts/CourierPrime-LICENSE.txt`
