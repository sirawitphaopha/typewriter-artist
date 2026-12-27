// ใครเคยทำเรื่องคล้ายกัน ค้นวันที่ 27 ธ.ค. 2569
import { t } from "../lib/lang";
import { Rich } from "./anim";

const LIST = [
  { name: "โปรแกรมนี้", lang: "Rust", place: "ตรงไหนก็ได้ ทีละพิกเซล", over: "ได้", how: "เลือกครั้งที่คุ้มที่สุดก่อน แล้วขยับหาจุดที่ดีกว่า" },
  {
    name: "typewriter-art",
    url: "https://github.com/juleskuehn/typewriter-art",
    lang: "Python",
    place: "สี่ชั้นเยื้องกัน",
    over: "ได้",
    how: "งานวิจัยปี 2021 ค้นหาแบบ simulated annealing",
  },
  {
    name: "Typo_graphics",
    url: "https://github.com/RichysHub/Typo_graphics",
    lang: "Python",
    place: "ตามช่องของพิมพ์ดีด",
    over: "ได้",
    how: "ได้ใบคำสั่งไปพิมพ์เองกับเครื่องจริง",
  },
  {
    name: "primitive",
    url: "https://github.com/fogleman/primitive",
    lang: "Go",
    place: "ตรงไหนก็ได้",
    over: "ได้",
    how: "วิธีคิดคล้ายเรา แต่ใช้สามเหลี่ยมกับวงกลมแทนตัวอักษร",
  },
  {
    name: "purrmitive",
    url: "https://docs.rs/crate/purrmitive",
    lang: "Rust",
    place: "ตรงไหนก็ได้",
    over: "ได้",
    how: "primitive ที่เขียนใหม่ด้วย Rust",
  },
  {
    name: "rascii_art",
    url: "https://docs.rs/rascii_art",
    lang: "Rust",
    place: "ตารางช่องละตัว",
    over: "ไม่ได้",
    how: "ASCII art แบบทั่วไป ใช้เป็นเครตได้",
  },
  {
    name: "artem",
    url: "https://docs.rs/crate/artem",
    lang: "Rust",
    place: "ตารางช่องละตัว",
    over: "ไม่ได้",
    how: "ASCII art แบบทั่วไป ใช้ผ่านคำสั่ง",
  },
  {
    name: "Chafa",
    url: "https://github.com/hpjansson/chafa",
    lang: "C",
    place: "ตารางช่องละตัว",
    over: "ไม่ได้",
    how: "แสดงรูปในหน้าต่างคำสั่ง",
  },
];

export function Others() {
  return (
    <section className="band others">
      <h2>{t("มีคนทำแล้ว แต่ยังไม่เจอเครต Rust ที่ทำแบบนี้")}</h2>
      <p>
        <Rich>
          {
            "สองเจ้าที่ทำภาพพิมพ์ดีดโดยตรงเขียนด้วย Python เครต Rust ที่เจอเป็น ASCII art แบบตาราง พิมพ์ทับกันไม่ได้ ค้นเมื่อ 27 ธ.ค. 2569 อาจมีเจ้าอื่นที่ยังไม่เจอ"
          }
        </Rich>
      </p>
      <table>
        <thead>
          <tr>
            {["ชื่อ", "ภาษา", "วางตัวอักษร", "พิมพ์ทับ", "จุดเด่น"].map((h) => (
              <th key={h}>{t(h)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {LIST.map((r) => (
            <tr key={r.name} className={r.url ? "" : "ours"}>
              <td>{r.url ? <a href={r.url}>{r.name}</a> : <b>{t(r.name)}</b>}</td>
              <td data-l={t("ภาษา")}>{r.lang}</td>
              <td data-l={t("วางตัวอักษร")}>{t(r.place)}</td>
              <td data-l={t("พิมพ์ทับ")}>{t(r.over)}</td>
              <td data-l={t("จุดเด่น")}>{t(r.how)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        <Rich>
          {
            "อ่านต่อ [Algorithmic Typewriter Art](https://graphicsinterface.org/proceedings/gi2021/gi2021-13/) งานวิจัยที่ใกล้กับเรามากที่สุด และ [Structure-based ASCII Art](https://history.siggraph.org/?p=105594) ปี 2010 ที่เลือกตัวอักษรจากรูปทรงของเส้น"
          }
        </Rich>
      </p>
    </section>
  );
}
