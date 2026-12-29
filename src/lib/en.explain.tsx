// ฉบับอังกฤษของหน้าอธิบายวิธีทำงาน กติกาเดียวกับ en.tsx
export const EXPLAIN: Record<string, string> = {
  เปลี่ยนรูปให้เป็นภาพพิมพ์ดีด: "How a photo becomes typewriter art",
  "ทั้งภาพมีแต่ตัวอักษรบนแป้นพิมพ์ ขนาดเท่ากันและตั้งตรงทุกตัว โปรแกรมเลือกทีละครั้งว่าจะเคาะตัวไหน ตรงไหน แล้วภาพจะใกล้รูปจริงขึ้นมากที่สุด":
    "The whole picture is made of ordinary keyboard characters, all the same size and all upright. One strike at a time, the program picks which key to hit and where, so that each one brings the page closest to the photo.",
  "อยากดูทีละฟังก์ชัน เปิด[สไลด์เคลื่อนไหวทุกฟังก์ชัน](slides.html) หรือ[ไปหน้าวาดภาพ](./)":
    "Want it feature by feature? See the [animated slides](slides.html), or [go draw a picture](./).",
  "ลากแถบใต้ภาพ ดูว่าภาพค่อย ๆ ขึ้นมายังไง ประภาคารนี้ใช้ 4,256 ครั้ง":
    "Drag the slider to watch the picture appear. This lighthouse takes 4,256 strikes.",
  เปิดข้อมูลไม่ได้: "Couldn’t load the data",
  "กำลังเปิดข้อมูล…": "Loading…",
  "ประภาคารที่ค่อย ๆ พิมพ์ขึ้นด้วยตัวอักษร": "A lighthouse appearing letter by letter",
  "พิมพ์ไปแล้ว {n} ครั้ง": "{n} strikes so far",
  แปลงรูปเป็นแผนที่ความเข้ม: "Turn the photo into a map of darkness",
  รูปสีถูกกวาดเป็นแผนที่ความเข้มขาวดำ: "A color photo being swept into a black-and-white darkness map",
  "ส่วนมืดที่สุดตั้งใจไม่ให้ดำสนิท จะได้ยังเห็นว่าเป็นตัวอักษร ส่วนที่ขาวจริงปล่อยเป็นกระดาษเปล่า":
    "The darkest areas deliberately stop short of solid black, so you can still see letters in them. True white stays bare paper.",
  มองตัวอักษรเป็นตราปั๊ม: "Think of letters as rubber stamps",
  "ตัวอักษร 94 ตัวเรียงใหม่จากหมึกน้อยไปหมึกมาก": "The 94 characters, sorted from least ink to most",
  "ตัวอักษร 94 ตัวคือตราปั๊ม 94 อัน แต่ละอันมีหมึกไม่เท่ากัน จุดกับขีดเหมาะกับที่สว่าง `@` กับ `M` เหมาะกับที่มืด":
    "The 94 characters are 94 stamps, each carrying a different amount of ink. Dots and dashes suit the light areas. `@` and `M` suit the dark ones.",
  "รูปทรงก็มีผล `_` ใช้ทำเส้นนอน `|` ใช้ทำเส้นตั้ง โปรแกรมไม่ได้ถูกสอนเรื่องนี้ มันได้คะแนนดีเอง":
    "Shape matters too: `_` makes horizontals, `|` makes verticals. Nobody taught the program that. Those letters simply score better there.",
  "ลองวาง ให้คะแนน แล้วค่อยพิมพ์": "Try it, score it, then type it",
  "ลองวางตัวอักษรหลายตัว ให้คะแนน แล้วพิมพ์ตัวที่ดีที่สุด": "Trying several letters, scoring them, and typing the best one",
  "แต่ละช่องลองเจ็ดจุด จุดละ 32 ตัวอักษร คะแนนคือภาพใกล้รูปจริงขึ้นเท่าไหร่ถ้าพิมพ์ลงไป":
    "Each cell tries seven spots with 32 letters at each. The score is how much closer to the photo the page would get.",
  "ตัวที่ดีที่สุดถูกขยับทีละพิกเซลจนไม่มีทางไหนดีกว่าเดิม แล้วลองครบทั้ง 94 ตัวตรงจุดนั้นอีกครั้งก่อนพิมพ์":
    "The winner is nudged a pixel at a time until nothing is better. Then all 94 letters get one more try at that exact spot before it’s typed.",
  "คะแนนในภาพคำนวณในหน้านี้ด้วยสูตรของตัววาด ปัดให้ง่ายลงเล็กน้อย":
    "Scores here are computed live on this page with the engine’s formula, slightly simplified.",
  เรียงลำดับใหม่ให้เหมือนคนพิมพ์: "Reorder it the way a person would type",
  "ตารางช่องพิมพ์เลื่อนไปแต่ละรอบ แล้วพิมพ์เฉพาะตัวที่ลงช่องพอดี":
    "The typing grid shifts between passes, and only letters that land on it are typed",
  "เครื่องพิมพ์ดีดพิมพ์ได้เฉพาะจุดที่ลงช่องพอดี อยากพิมพ์เยื้องออกไปนิดเดียว ต้องดึงกระดาษมาจัดใหม่":
    "A typewriter can only hit spots on its grid. To type just slightly off, you have to pull the paper and set it again.",
  มองใกล้ดูเส้น: "Up close, lines",
  มองไกลดูแสงเงา: "From afar, light",
  "มองใกล้เห็นว่าเส้นตรงที่ไหม มองไกลเห็นว่าแสงเงาถูกไหม คะแนนคิดรวมทั้งสองแบบ":
    "Up close you check whether lines sit in the right place. From afar you check whether light and shadow are right. The score combines both.",
  "ตรงขอบให้น้ำหนักกับมองใกล้ พื้นเรียบแทบไม่สนว่าหมึกลงตรงจุดไหน ขอแค่มองไกลแล้วเข้มเท่ากัน ฟ้าจึงเป็นตัวอักษรกระจายห่าง ๆ ได้":
    "Edges lean on the close-up view. Flat areas hardly care where the ink lands as long as they look equally dark from a distance, which is why the sky can be scattered letters.",
  ถอยออกไปมองจากไกล: "Step back",
  ที่อยากได้: "What we want",
  ที่พิมพ์ได้: "What got typed",
  "ทุกช่องแข่งกันทั้งแผ่น ใครได้คะแนนถึงเกณฑ์ได้พิมพ์ก่อน หมดแล้วลดเกณฑ์ลงทีละ 18% วนไปจนไม่มีครั้งไหนคุ้มอีก แถบความเหมือนในโปรแกรมจึงแค่ตัดรายการให้สั้นลง ไม่ต้องวาดใหม่":
    "Every cell on the page competes. Anything above the bar gets typed. When nothing is left, the bar drops 18% and it goes around again until no strike is worth it. That’s why the Match slider only trims the list and never needs a redraw.",
  "พิมพ์ไป {n}%": "{n}% typed",
  "{n} ครั้ง": "{n} strikes",
  โปรแกรมนี้: "This program",
  "ตรงไหนก็ได้ ทีละพิกเซล": "Anywhere, to the pixel",
  ได้: "Yes",
  "เลือกครั้งที่คุ้มที่สุดก่อน แล้วขยับหาจุดที่ดีกว่า": "Takes the best strike first, then nudges it into place",
  สี่ชั้นเยื้องกัน: "Four offset layers",
  "งานวิจัยปี 2021 ค้นหาแบบ simulated annealing": "A 2021 paper, searches with simulated annealing",
  ตามช่องของพิมพ์ดีด: "On the typewriter grid",
  ได้ใบคำสั่งไปพิมพ์เองกับเครื่องจริง: "Gives you instructions to type it on a real machine",
  ตรงไหนก็ได้: "Anywhere",
  "วิธีคิดคล้ายเรา แต่ใช้สามเหลี่ยมกับวงกลมแทนตัวอักษร": "Same idea as ours, with triangles and circles instead of letters",
  "primitive ที่เขียนใหม่ด้วย Rust": "primitive, rewritten in Rust",
  ตารางช่องละตัว: "One letter per cell",
  ไม่ได้: "No",
  "ASCII art แบบทั่วไป ใช้เป็นเครตได้": "Classic ASCII art, usable as a crate",
  "ASCII art แบบทั่วไป ใช้ผ่านคำสั่ง": "Classic ASCII art, from the command line",
  แสดงรูปในหน้าต่างคำสั่ง: "Shows pictures in a terminal",
  "มีคนทำแล้ว แต่ยังไม่เจอเครต Rust ที่ทำแบบนี้": "Others have done this, but we haven’t found a Rust crate that does",
  "สองเจ้าที่ทำภาพพิมพ์ดีดโดยตรงเขียนด้วย Python เครต Rust ที่เจอเป็น ASCII art แบบตาราง พิมพ์ทับกันไม่ได้ ค้นเมื่อ 27 ธ.ค. 2569 อาจมีเจ้าอื่นที่ยังไม่เจอ":
    "The two projects aimed squarely at typewriter art are in Python. The Rust crates we found make grid ASCII art with no overstriking. Searched on December 27, 2026; there may be others we missed.",
  ชื่อ: "Name",
  ภาษา: "Language",
  วางตัวอักษร: "Placement",
  พิมพ์ทับ: "Overstrikes",
  จุดเด่น: "What stands out",
  "อ่านต่อ [Algorithmic Typewriter Art](https://graphicsinterface.org/proceedings/gi2021/gi2021-13/) งานวิจัยที่ใกล้กับเรามากที่สุด และ [Structure-based ASCII Art](https://history.siggraph.org/?p=105594) ปี 2010 ที่เลือกตัวอักษรจากรูปทรงของเส้น":
    "Further reading: [Algorithmic Typewriter Art](https://graphicsinterface.org/proceedings/gi2021/gi2021-13/), the closest research to ours, and [Structure-based ASCII Art](https://history.siggraph.org/?p=105594) from 2010, which picks characters by the shape of the line.",
  หน้าจอ: "Screen",
  "รับรูป แถบปรับ และปุ่มทั้งหมด": "Takes the photo, the sliders and every button",
  เธรดแยก: "Worker thread",
  "ทำงานหนักข้างหลัง หน้าจอจึงไม่ค้าง": "Does the heavy lifting in the background so the screen never freezes",
  ล่ามที่เครื่องมือสร้างให้: "A generated interpreter",
  "แปลงค่าไปมาระหว่าง JavaScript กับ Rust": "Carries values between JavaScript and Rust",
  ตัววาด: "Drawing engine",
  "Rust เป็น WebAssembly": "Rust as WebAssembly",
  "คิดว่าจะเคาะตัวไหน ตรงไหน": "Decides which key to hit, and where",
  ส่งรูปกับค่าที่ตั้งไว้: "Sends the photo and settings",
  ส่งต่อให้ทำข้างหลัง: "Hands the work to the background",
  "แปลเป็นข้อมูลที่ Rust อ่านได้": "Translates it into data Rust can read",
  คิดจนได้รายการเคาะแป้น: "Works out the full list of strikes",
  "พิมพ์ให้ดูด้วย three.js": "Types it out with three.js",
  ส่งรายการกลับหน้าจอ: "Sends the list back to the screen",
  "แปลรายการกลับเป็นตัวเลขของ JavaScript": "Translates the list back into JavaScript numbers",
  ข้างในโปรแกรมใครทำอะไร: "Who does what inside",
  "`typist.js` คือล่าม หน้าเว็บพูดภาษา JavaScript ส่วนตัววาดเขียนด้วย Rust สองฝั่งคุยกันตรง ๆ ไม่ได้ เครื่องมือชื่อ wasm-bindgen สร้างไฟล์นี้ให้ใหม่ทุกครั้งที่แปลง Rust จึงไม่ต้องแก้เอง":
    "`typist.js` is the interpreter. The page speaks JavaScript and the engine is written in Rust, so they can’t talk directly. A tool called wasm-bindgen regenerates this file every time the Rust is compiled, so nobody edits it by hand.",
  หยุดภาพเคลื่อนไหว: "Pause animation",
  เล่นภาพเคลื่อนไหว: "Play animation",
  บนกระดาษตอนนี้: "On paper now",
  "พิมพ์ {c} ลงตรงนี้": "Type {c} here",
  "ลองวาง {c}": "Try {c}",
  "ขยับ {c} ทีละพิกเซล": "Nudge {c} a pixel at a time",
  "ภาพใกล้รูปจริงขึ้น {n} คะแนน": "{n} points closer to the photo",
  "ภาพแย่ลง {n} คะแนน": "{n} points worse",
  "จัดกระดาษรอบที่ {n} พิมพ์ได้ {count} ตัว": "Paper setting {n}: {count} letters typed",
};
