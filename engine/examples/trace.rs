//! ดึงข้อมูลจริงจากตัววาดไปใช้ในหน้าอธิบายวิธีทำงาน
//! trace <รูป rgba ดิบ> <กว้าง> <สูง> <ไฟล์ json>

use std::fmt::Write;
use typist::{artist::*, develop::Develop, font::Font, keys::Keys, photo::*, tint::Tint};

const FONT: &[u8] = include_bytes!("../../src/fonts/CourierPrime.ttf");

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let a: Vec<String> = std::env::args().collect();
    let (w, h): (usize, usize) = (a[2].parse()?, a[3].parse()?);
    let rgba = std::fs::read(&a[1])?;
    let look = Look {
        bright: 0.5,
        contrast: 0.5,
        edges: 0.6,
        local: 0.3,
        depth: 0.7,
        tones: [0.5; 3],
        develop: Develop::NONE,
    };
    let want = darkness(&rgba, w, h, Area { x: 0, y: 0, w, h }, look, Tint::OFF)?;
    let taste = Taste { tone: 0.6, variety: 0.5, limit: 200_000, seed: 7, hand: Hand::Random, grid: None };
    let font = Font::load(FONT, None, 10.0)?;
    let mut out = format!("{{\"w\":{w},\"h\":{h},\"tileW\":{},\"tileH\":{},\"glyphs\":[", font.tile_w, font.tile_h);
    for (i, g) in font.glyphs.iter().enumerate() {
        write!(out, "{}{:?}", if i > 0 { "," } else { "" }, g.path)?;
    }
    out.push_str("],\"want\":[");
    for (i, v) in want.iter().enumerate() {
        write!(out, "{}{}", if i > 0 { "," } else { "" }, (v * 99.0).round())?;
    }
    out.push_str("],\"strikes\":[");
    let mut artist = Artist::new(font, &want, (w, h), taste, Keys::all())?;
    while artist.work(5000) {}
    for (i, s) in artist.strikes.iter().enumerate() {
        write!(out, "{}{},{},{},{}", if i > 0 { "," } else { "" }, s.x, s.y, s.glyph, s.force)?;
    }
    out.push_str("]}");
    println!("{} ครั้ง", artist.strikes.len());
    std::fs::write(&a[4], out)?;
    Ok(())
}
