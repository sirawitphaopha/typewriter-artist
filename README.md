# วาดภาพด้วยพิมพ์ดีด

ใส่รูปหนึ่งรูป แล้วเครื่องพิมพ์ดีด 3 มิติพิมพ์รูปนั้นออกมาด้วยตัวอักษรบนแป้นพิมพ์ อังกฤษ 94 ตัว ไทย 83 ตัว หรือปนกัน ทุกตัวตั้งตรงและขนาดเท่ากัน หน้าเว็บมีภาษาไทยกับอังกฤษ

รุ่นล่าสุด 0.2.0 (27 ธ.ค. 2569)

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
| วิธีเลือกว่าจะพิมพ์ตัวไหน ตรงไหน หนักแค่ไหน | `engine/src/artist.rs` |
| แปลงสีเป็นขาวดำ | `engine/src/tint.rs` |
| ปรับแสงเงาของรูปก่อนวาด | `engine/src/photo.rs` |
| ตัวอักษรที่ใช้ได้กับเพดานต่อหนึ่งตัว | `engine/src/keys.rs` |
| วัดความเหมือน | `engine/src/like.rs` ระดับอยู่ `src/lib/level.tsx` |
| ตำแหน่งที่พิมพ์ตามได้จริง | `engine/src/grid.rs` ใบคำสั่งอยู่ `src/lib/guide.tsx` |
| ลำดับการพิมพ์ | `engine/src/plan.rs` |
| ไฟล์ SVG กับ HTML | `engine/src/export.rs` |
| เนื้อหมึก | `src/lib/inkmaker.tsx` สีกับการปั๊ม `src/lib/ink.tsx` |
| รูปทรงเครื่องพิมพ์ดีด | `blender/` แล้วสร้างไฟล์ใหม่ตามหัวข้อข้างล่าง |
| เครื่องขยับยังไง | `src/scene/machine.tsx` ผิวโลหะ `skin.tsx` การพิมพ์ `stage.tsx` กล้องกับแสง `view.tsx` |
| เสียง | `src/scene/sound.tsx` ตัวสร้างเสียง `src/vendor/platen/` |
| หน้าจอ | `src/ui/` |
| สไลด์ทุกฟังก์ชัน (`/slides.html`) | `src/slides/` |
| หน้าอธิบายวิธีทำงาน (`/explain.html`) | `src/explain/` |
| หน้าปรับสีและแสงเงา | `src/ui/ToneBox.tsx` สูตรสีอยู่ `engine/src/tint.rs` แสงเงาอยู่ `photo.rs` แปรง `src/lib/brush.tsx` |
| ตัวอักษรไทย แป้นเกษมณี | `src/lib/letters.tsx` หน้าแป้น `src/scene/keys.tsx` |
| เก็บงานไว้เปิดต่อครั้งหน้า | `src/lib/vault.tsx` |
| ข้อมูลที่ติดไปกับไฟล์ส่งออก | `src/lib/label.tsx` |
| ใบคำสั่งบนกระดาษ A4 | `src/ui/GuidePaper.tsx` สไตล์อยู่ท้าย `src/styles.css` |
| ภาษาของหน้าเว็บ | `src/lib/lang.tsx` ฉบับอังกฤษ `en.tsx` `en.slides.tsx` `en.explain.tsx` |
| ขนาดกระดาษ ขนาดตัว แถบปรับ ค่าสำเร็จรูป | `src/lib/paper.tsx` ค่าตั้งต้น `src/lib/recipe.tsx` |

## สร้างเครื่องพิมพ์ดีดใหม่

```powershell
& "D:/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup -P blender/machine.py
```

ได้ `src/scene/model/machine.glb` ใช้ราว 21 วินาที · ดูหน้าตาเร็ว ๆ ใช้ `blender/preview.py` แทน

## ตรวจ

| แก้อะไร | รันอะไร |
|---|---|
| Rust | `cargo test --release` กับ `cargo clippy --all-targets` ใน `engine` แล้ว `npm run wasm` |
| หน้าเว็บ | `npm run check` แล้วเปิด http://localhost:3920/?check=1 รอราวแปดนาที ผลอยู่บนชื่อแท็บ เลือกเฉพาะข้อเติม `&only=คำในชื่อข้อ` หลายคำคั่นด้วย `\|` · ข้อสุดท้ายฟ้องเองถ้ามีปุ่มหรือแถบไหนไม่มีใครลอง |
| เสียง | `npm install` ใน `ear` แล้ว `node ear/listen.mjs` ตัวฟัง YAMNet ตอบว่าแต่ละเสียงฟังเป็นอะไร |
| สไลด์ | http://localhost:3920/slides.html?check=1 ราวหนึ่งนาที |

โค้ดทุกไฟล์ใช้นามสกุล `.tsx` เพราะ IDM ดัก `.ts` ไปโหลดเป็นวิดีโอ

ข้อความใหม่บนจอเขียนภาษาไทยใน `t("…")` แล้วเติมคู่อังกฤษในไฟล์ `en` ลืมเติมแล้วตัวตรวจฟ้อง

## เครดิต

- ฟอนต์ Courier Prime สัญญา SIL Open Font License อยู่ `src/fonts/CourierPrime-LICENSE.txt`
- ฟอนต์ไทย Tlwg Typist 0.7.4 ของกลุ่ม TLWG สัญญา GPL 2 พร้อมข้อยกเว้นให้ฝังในเอกสารได้ อยู่ `src/fonts/TlwgTypist-LICENSE.txt`
- ฟอนต์ของใบคำสั่งบนกระดาษ TH Sarabun New 1.35 ของ SIPA สัญญา GPL 2 ขึ้นไป อยู่ `src/fonts/THSarabunNew.woff2`
- ไอคอน Lucide สัญญา ISC
- เสียงและแบบใบคำสั่งพิมพ์มาจาก [Platen](https://github.com/winchxyz/platen) สัญญา MIT อยู่ `src/vendor/platen/LICENSE.txt` เสียงเคาะแป้น เตาผิง และนาฬิกาเขียนใหม่เองใน `src/scene/clack.tsx` กับ `beds.tsx`
- ตัวฟังเสียงตอนตรวจ YAMNet ของ Google สัญญา Apache 2.0 กับเสียงพิมพ์ดีดจริงจาก Wikimedia Commons ใช้ในเครื่องเท่านั้น ไม่ติดไปกับเว็บ
