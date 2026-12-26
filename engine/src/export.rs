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

/// น้ำหนักมือแบ่งเป็นกี่ระดับในไฟล์
const LEVELS: u32 = 4;

pub fn svg(strikes: &[Strike], font: &Font, sheet: &Sheet) -> Result<String, String> {
    sheet.check()?;
    let Sheet { w, h, mm_w, mm_h, ink, .. } = sheet;
    let mut out = String::with_capacity(strikes.len() * 44 + 60_000);
    let bad = |e: std::fmt::Error| e.to_string();
    write!(
        out,
        "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"{mm_w}mm\" height=\"{mm_h}mm\" viewBox=\"0 0 {w} {h}\"><style>"
    )
    .map_err(bad)?;
    for n in 0..LEVELS {
        write!(out, ".f{n}{{opacity:{:.2}}}", 0.78 + 0.07 * n as f32).map_err(bad)?;
    }
    out.push_str("</style><defs>");
    for (i, g) in font.glyphs.iter().enumerate() {
        write!(out, "<path id=\"g{i}\" d=\"{}\"/>", g.path).map_err(bad)?;
    }
    out.push_str("</defs>");
    if let Some(c) = &sheet.paper {
        write!(out, "<rect width=\"{w}\" height=\"{h}\" fill=\"{c}\"/>").map_err(bad)?;
    }
    write!(out, "<g fill=\"{ink}\">").map_err(bad)?;
    for s in strikes {
        let level = level(s.force);
        write!(out, "<use href=\"#g{}\" x=\"{}\" y=\"{}\" class=\"f{level}\"/>", s.glyph, s.x, s.y).map_err(bad)?;
    }
    out.push_str("</g></svg>");
    Ok(out)
}

fn level(force: u8) -> u32 {
    (u32::from(force).saturating_sub(190) * LEVELS / 66).min(LEVELS - 1)
}

/// หน้าเว็บที่เป็นข้อความจริงทุกบรรทัด จัดกระดาษหนึ่งรอบคือข้อความหนึ่งชั้น วางซ้อนกันจนเป็นภาพ
/// `font_url` คือที่อยู่ฟอนต์ ปกติเป็นแบบฝังมาในไฟล์
pub fn html(strikes: &[Strike], font: &Font, pitch: Pitch, sheet: &Sheet, font_url: &str) -> Result<String, String> {
    sheet.check()?;
    if font_url.contains(['"', '<', ')']) {
        return Err("ที่อยู่ฟอนต์มีอักขระที่ใช้ไม่ได้".into());
    }
    let bad = |e: std::fmt::Error| e.to_string();
    let paper = sheet.paper.as_deref().unwrap_or("transparent");
    let mut out = String::with_capacity(strikes.len() * 12 + font_url.len() + 2000);
    write!(
        out,
        "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>Typewriter art</title><style>\
         @font-face{{font-family:Typist;src:url(\"{font_url}\")}}html,body{{margin:0;background:{paper}}}\
         #p{{position:relative;width:{}px;height:{}px;overflow:hidden;color:{};\
         font:{:.4}px/{}px Typist,monospace;font-variant-ligatures:none;font-kerning:none}}\
         #p i{{position:absolute;white-space:pre;font-style:normal;opacity:.88}}</style></head><body><div id=\"p\">",
        sheet.w, sheet.h, sheet.ink, font.em, font.tile_h
    )
    .map_err(bad)?;
    for ((top, left), text) in lines(strikes, font, pitch) {
        write!(out, "<i style=\"top:{top}px;left:{left}px\">").map_err(bad)?;
        for c in text.trim_end().chars() {
            match c {
                '&' => out.push_str("&amp;"),
                '<' => out.push_str("&lt;"),
                c => out.push(c),
            }
        }
        out.push_str("</i>");
    }
    out.push_str("</div></body></html>");
    Ok(out)
}

/// รวมครั้งที่อยู่แถวเดียวกันและห่างกันพอดีช่องเป็นข้อความหนึ่งบรรทัด จุดที่พิมพ์ทับแยกเป็นอีกบรรทัดที่เดียวกัน
fn lines(strikes: &[Strike], font: &Font, pitch: Pitch) -> Vec<((u16, u16), String)> {
    let mut rows: BTreeMap<(u16, u16), Vec<Vec<char>>> = BTreeMap::new();
    for s in strikes {
        let col = usize::from(s.x / pitch.cell);
        let layers = rows.entry((s.y, s.x % pitch.cell)).or_default();
        let free = layers.iter().position(|l| l.get(col).is_none_or(|c| *c == ' '));
        let at = free.unwrap_or_else(|| {
            layers.push(Vec::new());
            layers.len() - 1
        });
        let layer = &mut layers[at];
        if layer.len() <= col {
            layer.resize(col + 1, ' ');
        }
        layer[col] = font.glyphs[usize::from(s.glyph)].ch;
    }
    rows.into_iter().flat_map(|(at, ls)| ls.into_iter().map(move |l| (at, l.into_iter().collect()))).collect()
}
