//! ประตูที่หน้าเว็บเรียก ข้อมูลการพิมพ์ส่งเป็นเลขสี่ตัวต่อครั้ง x y ตัวอักษร น้ำหนักมือ

use crate::{
    artist::{Artist, Hand, Strike, Taste},
    export::{self, Sheet},
    font::Font,
    grid::{self, Grid},
    keys::{COUNT, Keys},
    like::{Page, curve},
    photo::{Area, Look, brush, darkness},
    plan::{Pitch, Way, order},
    tint::{Tint, grey, mix, shift},
};
use wasm_bindgen::prelude::*;

static FONT: &[u8] = include_bytes!("../../src/fonts/CourierPrime.ttf");

fn bad(e: String) -> JsError {
    JsError::new(&e)
}

fn unpack(raw: &[u16]) -> Result<Vec<Strike>, JsError> {
    raw.chunks(4)
        .map(|c| match *c {
            [x, y, g, f] if usize::from(g) < COUNT && f < 256 => Ok(Strike { x, y, glyph: g as u8, force: f as u8 }),
            _ => Err(bad("ข้อมูลการพิมพ์ไม่ครบหรือผิดรูป".into())),
        })
        .collect()
}

/// ค่าที่หน้าเว็บส่งมา เรียงตามนี้
/// ช่องกว้างกี่พิกเซล · สว่าง คอนทราสต์ เส้น แสงเงาเฉพาะที่ เข้มสุด เงา หลากหลาย · ดูความต่างสี แดง เขียว น้ำเงิน ·
/// แบบน้ำหนักมือ (0 สุ่ม 1 ตามภาพ 2 หนักกับเบา) เบาสุด · เพดานต่อหนึ่งตัว · ระยะบรรทัดเครื่องจริง (0 คือวางอิสระ) ·
/// ส่วนมืด ส่วนกลาง ส่วนสว่าง
const KNOBS: usize = 19;
/// พิมพ์ได้มากสุดกี่ครั้งต่อหนึ่งภาพ ตัวเล็กจิ๋วเต็ม A3 ยังไม่ถึง
const LIMIT: usize = 1_000_000;

fn finite(v: &[f32]) -> Result<(), JsError> {
    if v.iter().all(|v| v.is_finite()) {
        Ok(())
    } else {
        Err(bad("ค่าที่ปรับต้องเป็นตัวเลข".into()))
    }
}

/// แผนที่ความเข้มของทั้งแผ่น กับส่วนที่มีรูป
struct Goal {
    want: Vec<f32>,
    w: usize,
    h: usize,
    area: Area,
}

fn goal(rgba: &[u8], sheet: &[u32], knobs: &[f32; KNOBS], paint: &[u8]) -> Result<Goal, JsError> {
    let &[w, h, x, y, aw, ah] = sheet else {
        return Err(bad("ขนาดกระดาษไม่ครบ".into()));
    };
    finite(knobs)?;
    let [_, bright, contrast, edges, local, depth, _, _, split, red, green, blue, _, _, _, _, tones @ ..] = *knobs;
    let [w, h] = [w, h].map(|v| v as usize);
    let area = Area { x: x as usize, y: y as usize, w: aw as usize, h: ah as usize };
    let look = Look { bright, contrast, edges, local, depth, tones };
    let mut want = darkness(rgba, w, h, area, look, Tint { split, lean: [red, green, blue] }).map_err(bad)?;
    brush(&mut want, paint, look.deepest()).map_err(bad)?;
    Ok(Goal { want, w, h, area })
}

fn all_knobs(knobs: &[f32]) -> Result<[f32; KNOBS], JsError> {
    <[f32; KNOBS]>::try_from(knobs).map_err(|_| bad("ค่าที่ส่งมาไม่ครบ".into()))
}

/// ความเข้มที่ตัววาดตั้งใจจะทำให้ได้ เป็นรูปขาวดำทั้งแผ่น `paint` คือรอยแปรงที่ระบายเอง ว่างคือไม่มี
#[wasm_bindgen]
pub fn want_photo(rgba: &[u8], sheet: &[u32], knobs: &[f32], paint: &[u8]) -> Result<Vec<u8>, JsError> {
    let goal = goal(rgba, sheet, &all_knobs(knobs)?, paint)?;
    Ok(goal.want.iter().map(|v| ((1.0 - v) * 255.0).round() as u8).flat_map(|v| [v, v, v, 255]).collect())
}

#[wasm_bindgen]
pub struct Studio {
    artist: Artist,
    goal: Goal,
}

#[wasm_bindgen]
impl Studio {
    /// `sheet` คือ กระดาษกว้าง สูง แล้ว x y กว้าง สูง ของรูปบนกระดาษ · `keys` คือเลขตัวอักษรที่เปิดไว้ · `thai` คือไฟล์ฟอนต์ไทย
    #[wasm_bindgen(constructor)]
    pub fn new(
        rgba: &[u8],
        sheet: &[u32],
        knobs: &[f32],
        paint: &[u8],
        keys: &[u8],
        seed: u32,
        thai: Option<Box<[u8]>>,
    ) -> Result<Studio, JsError> {
        let knobs = all_knobs(knobs)?;
        let goal = goal(rgba, sheet, &knobs, paint)?;
        let [cell, _, _, _, _, _, tone, variety, _, _, _, _, hand, light, cap, line, ..] = knobs;
        let hand = match hand as u8 {
            0 => Hand::Random,
            1 => Hand::Fit(light),
            2 => Hand::Two(light),
            _ => return Err(bad("ไม่รู้จักแบบน้ำหนักมือ".into())),
        };
        let grid = if line > 0.0 { Some(Grid::new(cell as u16, line).map_err(bad)?) } else { None };
        let taste = Taste { tone, variety, limit: LIMIT, seed, hand, grid };
        let font = Font::load(FONT, thai.as_deref(), cell).map_err(bad)?;
        let keys = Keys::new(keys, cap).map_err(bad)?;
        let artist = Artist::new(font, &goal.want, (goal.w, goal.h), taste, keys).map_err(bad)?;
        Ok(Studio { artist, goal })
    }
    /// ความเหมือนเมื่อพิมพ์ไปแล้วเท่ากับแต่ละเลขใน `marks`
    pub fn like(&self, marks: &[u32]) -> Vec<f32> {
        let page = Page { want: &self.goal.want, w: self.goal.w, h: self.goal.h, area: self.goal.area };
        curve(page, self.artist.font(), &self.artist.strikes, marks)
    }
    /// วาดต่ออีกช่วงหนึ่ง คืนว่ายังไม่เสร็จใช่ไหม
    pub fn work(&mut self, count: usize) -> bool {
        self.artist.work(count)
    }
    /// ดูรูปรอบแรกไปแล้วกี่ส่วน 1 คือเริ่มพิมพ์แล้ว
    pub fn looked(&self) -> f32 {
        self.artist.looked()
    }
    pub fn count(&self) -> usize {
        self.artist.strikes.len()
    }
    pub fn strikes(&self) -> Vec<u16> {
        self.artist.strikes.iter().flat_map(|s| [s.x, s.y, u16::from(s.glyph), u16::from(s.force)]).collect()
    }
}

/// เส้นของตัวอักษรทุกตัว คั่นด้วยขึ้นบรรทัดใหม่ บรรทัดแรกคือขนาดช่อง กว้าง สูง มี `thai` แล้วได้ตัวไทยต่อท้าย
#[wasm_bindgen]
pub fn glyphs(cell: f32, thai: Option<Box<[u8]>>) -> Result<String, JsError> {
    let font = Font::load(FONT, thai.as_deref(), cell).map_err(bad)?;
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

/// ลำดับของแบบพิมพ์ตามได้จริง
#[wasm_bindgen]
pub fn real_sequence(raw: &[u16], cell: u16, line: f32) -> Result<Vec<u32>, JsError> {
    Ok(grid::order(&unpack(raw)?, Grid::new(cell, line).map_err(bad)?))
}

/// รูปขาวดำที่ได้จากส่วนผสมสีนี้ ไว้ให้ดูก่อนวาด `tint` คือ ดูความต่างสี แดง เขียว น้ำเงิน
#[wasm_bindgen]
pub fn grey_photo(rgba: &[u8], w: usize, tint: &[f32]) -> Result<Vec<u8>, JsError> {
    finite(tint)?;
    let &[split, red, green, blue] = tint else { return Err(bad("ค่าสีไม่ครบ".into())) };
    let h = rgba.len() / 4 / w.max(1);
    if w == 0 || h == 0 || rgba.len() != w * h * 4 {
        return Err(bad("ขนาดรูปไม่ตรง".into()));
    }
    let all = Area { x: 0, y: 0, w, h };
    let blend = mix(rgba, w, all, Tint { split, lean: [red, green, blue] });
    let mut light = grey(rgba, w, all, &blend);
    if let Some(shift) = shift(rgba, w, all, &blend) {
        light.iter_mut().zip(shift).for_each(|(v, s)| *v = (*v + s).clamp(0.0, 1.0));
    }
    let pixel = |(px, v): (&[u8; 4], f32)| {
        let v = (v * 255.0).round() as u8;
        [v, v, v, px[3]]
    };
    Ok(rgba.as_chunks::<4>().0.iter().zip(light).flat_map(pixel).collect())
}

/// `size` คือ ช่อง บรรทัด แล้ว กว้าง สูง เป็นพิกเซล แล้วตามด้วยมิลลิเมตร · `paper` ว่างคือพื้นหลังโล่ง
/// มี `urls` คือ HTML ที่ใช้ฟอนต์ตามนั้น ไม่มีคือ SVG
#[wasm_bindgen]
pub fn document(
    raw: &[u16],
    size: &[f32],
    ink: String,
    paper: Option<String>,
    urls: Option<Vec<String>>,
    thai: Option<Box<[u8]>>,
) -> Result<String, JsError> {
    let &[cell, line, w, h, mm_w, mm_h] = size else {
        return Err(bad("ขนาดกระดาษไม่ครบ".into()));
    };
    let sheet = Sheet { w: w as usize, h: h as usize, mm_w, mm_h, ink, paper };
    let font = Font::load(FONT, thai.as_deref(), cell).map_err(bad)?;
    let strikes = unpack(raw)?;
    if strikes.iter().any(|s| usize::from(s.glyph) >= font.glyphs.len()) {
        return Err(bad("ภาพนี้มีตัวไทย ต้องใช้ฟอนต์ไทยด้วย".into()));
    }
    match urls {
        Some(urls) => {
            let pitch = Pitch::new(cell as u16, line as u16).map_err(bad)?;
            export::html(&strikes, &font, pitch, &sheet, &urls)
        }
        None => export::svg(&strikes, &font, &sheet),
    }
    .map_err(bad)
}
