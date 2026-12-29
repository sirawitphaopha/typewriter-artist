//! ส่งออกเป็น SVG และ HTML ที่เก็บตัวอักษรจริง ขยายแล้วไม่แตก

use crate::{artist::Strike, font::Font, plan::Pitch};
use std::{collections::BTreeMap, fmt::Write};

/// กระดาษ สี และขนาดจริง
#[derive(Clone, Debug)]
pub struct Sheet {
    pub w: usize,
    pub h: usize,
    pub mm_w: f32,
    pub mm_h: f32,
    pub ink: String,
    /// ไม่มีสีคือพื้นหลังโล่ง
    pub paper: Option<String>,
}

impl Sheet {
    fn check(&self) -> Result<(), String> {
        for c in [Some(&self.ink), self.paper.as_ref()].into_iter().flatten() {
            let hex = c.strip_prefix('#').unwrap_or_default();
            if hex.len() != 6 || !hex.bytes().all(|b| b.is_ascii_hexdigit()) {
                return Err(format!("สี {c} ต้องเขียนแบบ #rrggbb"));
            }
        }
        if self.w == 0 || self.h == 0 {
            return Err("กระดาษไม่มีขนาด".into());
        }
        Ok(())
    }
}

/// น้ำหนักมือแบ่งเป็นกี่ระดับในไฟล์ ละเอียดจนตาแยกจากค่าจริงไม่ออก
const LEVELS: u8 = 64;

/// กฎสีของทุกระดับ ระดับละบรรทัดสั้น ๆ
fn shades(out: &mut String, tag: &str) -> std::fmt::Result {
    (0..LEVELS).try_for_each(|n| write!(out, "{tag}.f{n}{{opacity:{:.3}}}", (f32::from(n) * 4.0 + 2.0) / 255.0))
}

fn level(force: u8) -> u8 {
    force / 4
}

pub fn svg(strikes: &[Strike], font: &Font, sheet: &Sheet) -> Result<String, String> {
    sheet.check()?;
    let mut out = String::with_capacity(strikes.len() * 44 + 60_000);
    write_svg(&mut out, strikes, font, sheet).map_err(|e| e.to_string())?;
    Ok(out)
}

fn write_svg(out: &mut String, strikes: &[Strike], font: &Font, sheet: &Sheet) -> std::fmt::Result {
    let Sheet { w, h, mm_w, mm_h, ink, .. } = sheet;
    write!(
        out,
        "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"{mm_w}mm\" height=\"{mm_h}mm\" viewBox=\"0 0 {w} {h}\"><style>"
    )?;
    shades(out, "")?;
    out.push_str("</style><defs>");
    // ใส่เฉพาะเส้นของตัวที่ภาพนี้ใช้
    let mut used = vec![false; font.glyphs.len()];
    for s in strikes {
        if let Some(u) = used.get_mut(usize::from(s.glyph)) {
            *u = true;
        }
    }
    for (i, g) in font.glyphs.iter().enumerate().filter(|(i, _)| used[*i]) {
        write!(out, "<path id=\"g{i}\" d=\"{}\"/>", g.path)?;
    }
    out.push_str("</defs>");
    if let Some(c) = &sheet.paper {
        write!(out, "<rect width=\"{w}\" height=\"{h}\" fill=\"{c}\"/>")?;
    }
    write!(out, "<g fill=\"{ink}\">")?;
    for s in strikes {
        let level = level(s.force);
        write!(out, "<use href=\"#g{}\" x=\"{}\" y=\"{}\" class=\"f{level}\"/>", s.glyph, s.x, s.y)?;
    }
    out.push_str("</g></svg>");
    Ok(())
}

/// หน้าเว็บที่เป็นข้อความจริงทุกบรรทัด จัดกระดาษหนึ่งรอบคือข้อความหนึ่งชั้น วางซ้อนกันจนเป็นภาพ
/// `fonts` คือที่อยู่ฟอนต์อังกฤษ ตามด้วยฟอนต์ไทยถ้าใช้ ปกติเป็นแบบฝังมาในไฟล์
pub fn html(strikes: &[Strike], font: &Font, pitch: Pitch, sheet: &Sheet, fonts: &[String]) -> Result<String, String> {
    sheet.check()?;
    if fonts.len() != 1 + usize::from(font.thai.is_some()) {
        return Err("ที่อยู่ฟอนต์ไม่ครบ".into());
    }
    if fonts.iter().any(|url| url.contains(['"', '<', ')'])) {
        return Err("ที่อยู่ฟอนต์มีอักขระที่ใช้ไม่ได้".into());
    }
    let mut out = String::with_capacity(strikes.len() * 12 + fonts.iter().map(String::len).sum::<usize>() + 2000);
    write_html(&mut out, strikes, font, pitch, sheet, fonts).map_err(|e| e.to_string())?;
    Ok(out)
}

fn write_html(
    out: &mut String,
    strikes: &[Strike],
    font: &Font,
    pitch: Pitch,
    sheet: &Sheet,
    fonts: &[String],
) -> std::fmt::Result {
    let paper = sheet.paper.as_deref().unwrap_or("transparent");
    write!(
        out,
        "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>Typewriter art</title><style>\
         html,body{{margin:0;background:{paper}}}\
         #p{{position:relative;width:{}px;height:{}px;overflow:hidden;color:{};\
         font:{:.4}px/{}px Typist,monospace;font-variant-ligatures:none;font-kerning:none}}\
         #p i{{position:absolute;white-space:pre;font-style:normal;margin-top:{:.2}px}}\
         #p b{{font-weight:normal}}",
        sheet.w,
        sheet.h,
        sheet.ink,
        font.em,
        font.tile_h,
        // เบราว์เซอร์วางตัวไว้กลางบรรทัด เลื่อนให้เส้นฐานตรงกับที่ตัววาดคิดไว้
        font.base - font.tile_h as f32 / 2.0 - font.middle
    )?;
    let only = ["", ";unicode-range:U+E00-E7F"];
    for ((url, only), size) in fonts.iter().zip(only).zip([1.0, font.thai.unwrap_or(1.0)]) {
        let size = size * 100.0;
        write!(out, "@font-face{{font-family:Typist;src:url(\"{url}\"){only};size-adjust:{size:.3}%}}")?;
    }
    let loose = font.inset > 0.01;
    if loose || font.wide_marks {
        // ฟอนต์ไทยที่กว้างไม่เท่ากัน จัดทีละตัวให้อยู่กลางช่องเหมือนที่ตัววาดวาง เบราว์เซอร์ให้สระบนกว้างศูนย์เสมอ จึงวางชิดซ้ายของช่องตัวเอง
        let mark = if font.wide_marks { format!("display:inline-block;width:{}px", pitch.cell) } else { String::new() };
        write!(
            out,
            "#p s,#p u{{position:relative;text-decoration:none}}\
             #p s{{display:inline-block;width:{}px;text-align:center}}#p u{{left:-{:.3}px;{mark}}}",
            pitch.cell, font.inset
        )?;
        // ำ ไม่ต้องเลื่อน เบราว์เซอร์แยกวงกลมไปวางบนตัวหน้าให้เอง
        for (id, g) in font.glyphs.iter().enumerate().filter(|(_, g)| g.shift.abs() > 0.05 && g.ch != 'ำ') {
            let home = if g.still { -font.inset } else { 0.0 };
            write!(out, "#p .g{id}{{left:{:.3}px}}", home + g.shift)?;
        }
    }
    shades(out, "#p ")?;
    out.push_str("</style></head><body><div id=\"p\">");
    for ((top, left), text) in lines(strikes, font, pitch) {
        write!(out, "<i style=\"top:{top}px;left:{left}px\">")?;
        // ตัวที่หนักเท่ากันติดกันอยู่ป้ายเดียว เว้นวรรคไม่มีหมึกจึงใช้ป้ายไหนก็ได้
        let mut now = None;
        for (c, force) in text {
            if c != ' ' && now != Some(level(force)) {
                out.push_str(if now.is_some() { "</b>" } else { "" });
                write!(out, "<b class=f{}>", level(force))?;
                now = Some(level(force));
            }
            let mark = font.still(c);
            let wrap = match mark {
                true if loose || font.wide_marks => Some("u"),
                false if loose && c >= '\u{e00}' => Some("s"),
                // ช่องว่างหน้า ำ โดนเบราว์เซอร์จัดรวมกับวงกลมจนแคบลง ตัวข้างหลังเลื่อนตามทั้งบรรทัด แยกกล่องให้
                false if font.wide_marks && c == 'ำ' => Some("s"),
                _ => None,
            };
            if mark && !font.wide_marks {
                // สระบนกับวรรณยุกต์ทับช่องก่อนหน้าเสมอ เว้นหนึ่งช่องให้มันทับ จึงตรงที่ของมัน
                // ตัวคั่นที่มองไม่เห็น (ZWNJ) กันเบราว์เซอร์จับวรรณยุกต์ไปวางใหม่ตามตัวหน้า
                out.push(' ');
            }
            if let Some(tag) = wrap {
                match font.shifted(c).filter(|_| c != 'ำ') {
                    Some(id) => write!(out, "<{tag} class=g{id}>")?,
                    None => write!(out, "<{tag}>")?,
                }
            }
            if mark {
                out.push('\u{200c}');
            }
            match c {
                '&' => out.push_str("&amp;"),
                '<' => out.push_str("&lt;"),
                c => out.push(c),
            }
            if let Some(tag) = wrap {
                write!(out, "</{tag}>")?;
            }
        }
        out.push_str("</b></i>");
    }
    out.push_str("</div></body></html>");
    Ok(())
}

/// ข้อความหนึ่งชั้น ตัวอักษรกับน้ำหนักมือของแต่ละช่อง ช่องว่างคือเว้นวรรค
type Layer = Vec<(char, u8)>;

/// รวมครั้งที่อยู่แถวเดียวกันและห่างกันพอดีช่องเป็นข้อความหนึ่งบรรทัด จุดที่พิมพ์ทับแยกเป็นอีกบรรทัดที่เดียวกัน
fn lines(strikes: &[Strike], font: &Font, pitch: Pitch) -> Vec<((u16, u16), Layer)> {
    let mut rows: BTreeMap<(u16, u16), Vec<Layer>> = BTreeMap::new();
    for s in strikes {
        let col = usize::from(s.x / pitch.cell);
        let layers = rows.entry((s.y, s.x % pitch.cell)).or_default();
        let free = layers.iter().position(|l| l.get(col).is_none_or(|c| c.0 == ' '));
        let at = free.unwrap_or_else(|| {
            layers.push(Vec::new());
            layers.len() - 1
        });
        let layer = &mut layers[at];
        if layer.len() <= col {
            layer.resize(col + 1, (' ', 0));
        }
        layer[col] = (font.glyphs[usize::from(s.glyph)].ch, s.force);
    }
    rows.into_iter().flat_map(|(at, ls)| ls.into_iter().map(move |l| (at, l))).collect()
}
