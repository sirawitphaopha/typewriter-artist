//! ประตูที่หน้าเว็บเรียก ข้อมูลการพิมพ์ส่งเป็นเลขสี่ตัวต่อครั้ง x y ตัวอักษร น้ำหนักมือ

use crate::{
    artist::{Artist, Strike, Taste},
    export::{self, Sheet},
    font::Font,
    photo::{Area, Look, darkness},
    plan::{Pitch, Way, order},
};
use wasm_bindgen::prelude::*;

static FONT: &[u8] = include_bytes!("../../src/fonts/CourierPrime.ttf");

fn bad(e: String) -> JsError {
    JsError::new(&e)
}

fn unpack(raw: &[u16]) -> Result<Vec<Strike>, JsError> {
    raw.chunks(4)
        .map(|c| match *c {
            [x, y, g, f] if g < 94 && f < 256 => Ok(Strike { x, y, glyph: g as u8, force: f as u8 }),
            _ => Err(bad("ข้อมูลการพิมพ์ไม่ครบหรือผิดรูป".into())),
        })
        .collect()
}

#[wasm_bindgen]
pub struct Studio {
    artist: Artist,
}

#[wasm_bindgen]
impl Studio {
    /// `area` คือ x y กว้าง สูง ของรูปบนกระดาษ
    /// `knobs` คือ สว่าง คอนทราสต์ เส้น แสงเงาเฉพาะที่ เข้มสุด เงา หลากหลาย
    #[wasm_bindgen(constructor)]
    pub fn new(
        rgba: &[u8],
        w: usize,
        h: usize,
        area: &[u32],
        cell: f32,
        knobs: &[f32],
        seed: u32,
    ) -> Result<Studio, JsError> {
        let (&[x, y, aw, ah], &[bright, contrast, edges, local, depth, tone, variety]) = (area, knobs) else {
            return Err(bad("ค่าที่ส่งมาไม่ครบ".into()));
        };
        if knobs.iter().any(|v| !v.is_finite()) {
            return Err(bad("ค่าที่ปรับต้องเป็นตัวเลข".into()));
        }
        let area = Area { x: x as usize, y: y as usize, w: aw as usize, h: ah as usize };
        let want = darkness(rgba, w, h, area, Look { bright, contrast, edges, local, depth }).map_err(bad)?;
        let taste = Taste { tone, variety, limit: 200_000, seed };
        let font = Font::load(FONT, cell).map_err(bad)?;
        Ok(Studio { artist: Artist::new(font, &want, w, h, taste).map_err(bad)? })
    }
    /// วาดต่ออีกช่วงหนึ่ง คืนว่ายังไม่เสร็จใช่ไหม
    pub fn work(&mut self, count: usize) -> bool {
        self.artist.work(count)
    }
    pub fn count(&self) -> usize {
        self.artist.strikes.len()
    }
    pub fn strikes(&self) -> Vec<u16> {
        self.artist.strikes.iter().flat_map(|s| [s.x, s.y, u16::from(s.glyph), u16::from(s.force)]).collect()
    }
}

/// เส้นของตัวอักษร 94 ตัว คั่นด้วยขึ้นบรรทัดใหม่ บรรทัดแรกคือขนาดช่อง กว้าง สูง
#[wasm_bindgen]
pub fn glyphs(cell: f32) -> Result<String, JsError> {
    let font = Font::load(FONT, cell).map_err(bad)?;
    let mut out = format!("{} {}", font.tile_w, font.tile_h);
    for g in &font.glyphs {
        out.push('\n');
        out.push_str(&g.path);
    }
    Ok(out)
}

#[wasm_bindgen]
pub fn sequence(raw: &[u16], cell: u16, line: u16, top_down: bool) -> Result<Vec<u32>, JsError> {
    let way = if top_down { Way::TopDown } else { Way::MainFirst };
    Ok(order(&unpack(raw)?, Pitch::new(cell, line).map_err(bad)?, way))
}

/// `size` คือ กว้าง สูง เป็นพิกเซล แล้วตามด้วยมิลลิเมตร · `paper` ว่างคือพื้นหลังโล่ง · มี `font_url` คือ HTML ไม่มีคือ SVG
#[wasm_bindgen]
pub fn document(
    raw: &[u16],
    cell: u16,
    line: u16,
    size: &[f32],
    ink: String,
    paper: Option<String>,
    font_url: Option<String>,
) -> Result<String, JsError> {
    let &[w, h, mm_w, mm_h] = size else { return Err(bad("ขนาดกระดาษไม่ครบ".into())) };
    let sheet = Sheet { w: w as usize, h: h as usize, mm_w, mm_h, ink, paper };
    let font = Font::load(FONT, f32::from(cell)).map_err(bad)?;
    let strikes = unpack(raw)?;
    match font_url {
        Some(url) => export::html(&strikes, &font, Pitch::new(cell, line).map_err(bad)?, &sheet, &url),
        None => export::svg(&strikes, &font, &sheet),
    }
    .map_err(bad)
}
