// หน้าอธิบายว่ารูปกลายเป็นภาพพิมพ์ดีดได้ยังไง
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { stamp } from "../lib/ink";
import { LANGS, setLang, t, useLang, useTitle } from "../lib/lang";
import { Film, Rich } from "./anim";
import { H, load, search, sheet, W, type World, ZOOM } from "./data";
import { Others } from "./Others";
import { Parts } from "./Parts";
import { mapFilm, setupFilm, stampFilm, tryFilm, tryLong } from "./scenes";

export function Explain() {
  const speak = useLang();
  useTitle("เปลี่ยนรูปให้เป็นภาพพิมพ์ดีด");
  const [world, setWorld] = useState<World | null>(null);
  const [bad, setBad] = useState("");
  useEffect(() => {
    Promise.all([
      load(),
      document.fonts.load('400 20px "Courier Prime"'),
      document.fonts.load("600 16px Sarabun", "ก"),
    ]).then(
      ([w]) => setWorld(w),
      (e: Error) => setBad(e.message),
    );
  }, []);
  return (
    <main>
      <header className="band top">
        <div>
          <p className="langs" role="group" aria-label={t("ภาษาของหน้าเว็บ")}>
            {LANGS.map((l) => (
              <button key={l.id} type="button" aria-pressed={speak === l.id} onClick={() => setLang(l.id)}>
                {l.name}
              </button>
            ))}
          </p>
          <h1>{t("เปลี่ยนรูปให้เป็นภาพพิมพ์ดีด")}</h1>
          <p>
            <Rich>
              {
                "ทั้งภาพมีแต่ตัวอักษรบนแป้นพิมพ์ ขนาดเท่ากันและตั้งตรงทุกตัว โปรแกรมเลือกทีละครั้งว่าจะเคาะตัวไหน ตรงไหน แล้วภาพจะใกล้รูปจริงขึ้นมากที่สุด"
              }
            </Rich>
          </p>
          <p>
            <Rich>{"อยากดูทีละฟังก์ชัน เปิด[สไลด์เคลื่อนไหวทุกฟังก์ชัน](slides.html)"}</Rich>
          </p>
          <p>
            <Rich>{"ลากแถบใต้ภาพ ดูว่าภาพค่อย ๆ ขึ้นมายังไง ประภาคารนี้ใช้ 4,256 ครั้ง"}</Rich>
          </p>
        </div>
        {world ? <Hero world={world} /> : <p role="status">{bad ? `${t("เปิดข้อมูลไม่ได้")} ${bad}` : t("กำลังเปิดข้อมูล…")}</p>}
      </header>
      <div className="ribbon" aria-hidden="true" />
      {world && <Steps world={world} />}
      <Parts />
      <Others />
    </main>
  );
}

function Hero({ world }: { world: World }) {
  const el = useRef<HTMLCanvasElement>(null);
  const shown = useRef(0);
  const [n, setN] = useState(0);
  const [auto, setAuto] = useState(true);
  useEffect(() => {
    if (!auto) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const id = setTimeout(() => setN(world.count));
      return () => clearTimeout(id);
    }
    let frame = 0;
    const from = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - from) / 9000);
      setN(Math.round(world.count * p * p));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [auto, world]);
  useEffect(() => {
    const x = el.current?.getContext("2d");
    if (!x) return;
    if (n < shown.current || shown.current === 0) {
      x.globalAlpha = 1;
      x.fillStyle = "#fff";
      x.fillRect(0, 0, x.canvas.width, x.canvas.height);
      shown.current = 0;
    }
    for (; shown.current < n; shown.current++) stamp(x, world.stamps, world.raw, shown.current);
  }, [n, world]);
  return (
    <figure className="hero">
      <canvas ref={el} width={W * ZOOM} height={H * ZOOM} role="img" aria-label={t("ประภาคารที่ค่อย ๆ พิมพ์ขึ้นด้วยตัวอักษร")} />
      <label htmlFor="typed">{t("พิมพ์ไปแล้ว {n} ครั้ง", { n: n.toLocaleString() })}</label>
      <input
        id="typed"
        type="range"
        min={0}
        max={world.count}
        value={n}
        onChange={(e) => {
          setAuto(false);
          setN(Number(e.target.value));
        }}
      />
    </figure>
  );
}

function Step({
  title,
  film,
  flip,
  children,
}: {
  title: string;
  film: ReactNode;
  flip?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={`band step ${flip ? "flip" : ""}`}>
      <div className="words">
        <h2>{title}</h2>
        {children}
      </div>
      {film}
    </section>
  );
}

function Steps({ world }: { world: World }) {
  const found = useMemo(() => search(world, 1500, [226, 194, 42, 42]), [world]);
  const films = useMemo(
    () => ({ map: mapFilm(world), stamps: stampFilm(world), tries: tryFilm(world, found), setup: setupFilm(world) }),
    [found, world],
  );
  return (
    <>
      <Step
        title={t("แปลงรูปเป็นแผนที่ความเข้ม")}
        film={<Film draw={films.map} long={8.4} still={5} ratio={W / H} label={t("รูปสีถูกกวาดเป็นแผนที่ความเข้มขาวดำ")} />}
      >
        <p>
          <Rich>
            {
              "หมึกมีสีเดียว จึงต้องแปลงสีเป็นความเข้ม โปรแกรมดูก่อนว่าสีไหนในรูปต่างกัน แล้วเลือกส่วนผสมที่ทำให้สีต่างกันได้เทาต่างกัน จากนั้นเร่งเส้นขอบกับแสงเงาให้ชัดขึ้น"
            }
          </Rich>
        </p>
        <p>
          <Rich>{"ส่วนมืดที่สุดตั้งใจไม่ให้ดำสนิท จะได้ยังเห็นว่าเป็นตัวอักษร ส่วนที่ขาวจริงปล่อยเป็นกระดาษเปล่า"}</Rich>
        </p>
      </Step>
      <Step
        flip
        title={t("มองตัวอักษรเป็นตราปั๊ม")}
        film={
          <Film
            draw={films.stamps}
            long={9.4}
            still={5}
            ratio={1.5}
            label={t("ตัวอักษร 94 ตัวเรียงใหม่จากหมึกน้อยไปหมึกมาก")}
          />
        }
      >
        <p>
          <Rich>{"ตัวอักษร 94 ตัวคือตราปั๊ม 94 อัน แต่ละอันมีหมึกไม่เท่ากัน จุดกับขีดเหมาะกับที่สว่าง `@` กับ `M` เหมาะกับที่มืด"}</Rich>
        </p>
        <p>
          <Rich>{"รูปทรงก็มีผล `_` ใช้ทำเส้นนอน `|` ใช้ทำเส้นตั้ง โปรแกรมไม่ได้ถูกสอนเรื่องนี้ มันได้คะแนนดีเอง"}</Rich>
        </p>
      </Step>
      <Step
        title={t("ลองวาง ให้คะแนน แล้วค่อยพิมพ์")}
        film={
          <Film
            draw={films.tries}
            long={tryLong(found)}
            ratio={1.36}
            narrow={1.02}
            label={t("ลองวางตัวอักษรหลายตัว ให้คะแนน แล้วพิมพ์ตัวที่ดีที่สุด")}
          />
        }
      >
        <p>
          <Rich>{"แต่ละช่องลองเจ็ดจุด จุดละ 32 ตัวอักษร คะแนนคือภาพใกล้รูปจริงขึ้นเท่าไหร่ถ้าพิมพ์ลงไป"}</Rich>
        </p>
        <p>
          <Rich>{"ตัวที่ดีที่สุดถูกขยับทีละพิกเซลจนไม่มีทางไหนดีกว่าเดิม แล้วลองครบทั้ง 94 ตัวตรงจุดนั้นอีกครั้งก่อนพิมพ์"}</Rich>
        </p>
        <p className="note">
          <Rich>{"คะแนนในภาพคำนวณในหน้านี้ด้วยสูตรของตัววาด ปัดให้ง่ายลงเล็กน้อย"}</Rich>
        </p>
      </Step>
      <Blur world={world} />
      <Worth world={world} />
      <Step
        flip
        title={t("เรียงลำดับใหม่ให้เหมือนคนพิมพ์")}
        film={
          <Film
            draw={films.setup}
            long={10.2}
            still={3}
            ratio={0.86}
            label={t("ตารางช่องพิมพ์เลื่อนไปแต่ละรอบ แล้วพิมพ์เฉพาะตัวที่ลงช่องพอดี")}
          />
        }
      >
        <p>
          <Rich>{"เครื่องพิมพ์ดีดพิมพ์ได้เฉพาะจุดที่ลงช่องพอดี อยากพิมพ์เยื้องออกไปนิดเดียว ต้องดึงกระดาษมาจัดใหม่"}</Rich>
        </p>
        <p>
          <Rich>
            {
              "หมึกทับกันแล้วเข้มเท่าเดิม ไม่ว่าอันไหนลงก่อน จึงสลับลำดับได้ โปรแกรมรวมทุกตัวที่เยื้องเท่ากันไว้รอบเดียว ประภาคารนี้มีตำแหน่งเยื้องไม่ซ้ำกัน 170 แบบ พิมพ์ส่วนหลักให้ครบทุกแบบก่อน แล้ววนกลับมาลงเข้มอีกรอบ"
            }
          </Rich>
        </p>
      </Step>
    </>
  );
}

/** ขั้น 4 มองใกล้กับมองไกล */
function Blur({ world }: { world: World }) {
  const [far, setFar] = useState(0);
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const [a, b] = [...(el.current?.querySelectorAll("canvas") ?? [])];
    for (const [c, from] of [
      [a, world.want],
      [b, world.done],
    ] as const) {
      const x = c?.getContext("2d");
      if (!c || !x) continue;
      // ย่อแล้วขยายกลับ ได้ผลเหมือนถอยไปมองจากไกล ใช้ได้ทุกเบราว์เซอร์
      const k = 1 / (1 + far * 13);
      const tiny = sheet(Math.max(8, c.width * k), Math.max(8, c.height * k));
      tiny.imageSmoothingQuality = "high";
      tiny.drawImage(from, 0, 0, tiny.canvas.width, tiny.canvas.height);
      x.imageSmoothingQuality = "high";
      x.drawImage(tiny.canvas, 0, 0, c.width, c.height);
    }
  }, [far, world]);
  return (
    <section className="band dark blur">
      <div className="words">
        <h2>
          <span>{t("มองใกล้ดูเส้น")}</span> <span>{t("มองไกลดูแสงเงา")}</span>
        </h2>
        <p>
          <Rich>{"มองใกล้เห็นว่าเส้นตรงที่ไหม มองไกลเห็นว่าแสงเงาถูกไหม คะแนนคิดรวมทั้งสองแบบ"}</Rich>
        </p>
        <p>
          <Rich>
            {"ตรงขอบให้น้ำหนักกับมองใกล้ พื้นเรียบแทบไม่สนว่าหมึกลงตรงจุดไหน ขอแค่มองไกลแล้วเข้มเท่ากัน ฟ้าจึงเป็นตัวอักษรกระจายห่าง ๆ ได้"}
          </Rich>
        </p>
        <label htmlFor="far">{t("ถอยออกไปมองจากไกล")}</label>
        <input
          id="far"
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={far}
          onChange={(e) => setFar(Number(e.target.value))}
        />
      </div>
      <div className="two" ref={el}>
        {["ที่อยากได้", "ที่พิมพ์ได้"].map((n) => (
          <figure key={n}>
            <canvas width={630} height={810} role="img" aria-label={t(n)} />
            <figcaption>{t(n)}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

/** ครั้งที่คุ้มที่สุดมาก่อน */
function Worth({ world }: { world: World }) {
  const el = useRef<HTMLDivElement>(null);
  const shares = [0.05, 0.2, 0.5, 1];
  useEffect(() => {
    const page = sheet(W * ZOOM, H * ZOOM);
    let i = 0;
    [0.05, 0.2, 0.5, 1].forEach((s, k) => {
      for (; i < Math.round(world.count * s); i++) stamp(page, world.stamps, world.raw, i);
      const x = el.current?.querySelectorAll("canvas")[k]?.getContext("2d");
      if (x) {
        x.imageSmoothingQuality = "high";
        x.drawImage(page.canvas, 0, 0, 525, 675);
      }
    });
  }, [world]);
  return (
    <section className="band worth">
      <h2>{t("ครั้งที่คุ้มที่สุดมาก่อน")}</h2>
      <p>
        <Rich>
          {
            "ทุกช่องแข่งกันทั้งแผ่น ใครได้คะแนนถึงเกณฑ์ได้พิมพ์ก่อน หมดแล้วลดเกณฑ์ลงทีละ 18% วนไปจนไม่มีครั้งไหนคุ้มอีก แถบความเหมือนในโปรแกรมจึงแค่ตัดรายการให้สั้นลง ไม่ต้องวาดใหม่"
          }
        </Rich>
      </p>
      <div className="four" ref={el}>
        {shares.map((s) => (
          <figure key={s}>
            <canvas width={525} height={675} role="img" aria-label={t("พิมพ์ไป {n}%", { n: s * 100 })} />
            <figcaption>{t("{n} ครั้ง", { n: Math.round(world.count * s).toLocaleString() })}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
