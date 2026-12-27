//! ตัวอักษรบนก้านพิมพ์ดีด อ่านเส้นจากไฟล์ฟอนต์ แล้วทำเป็นตราปั๊มขนาดเท่ากันทุกตัว

use ttf_parser::{Face, GlyphId, OutlineBuilder};

/// ตัวอักษรทุกตัวที่พิมพ์ได้จากแป้นพิมพ์อังกฤษ ไม่รวมเว้นวรรค
pub const KEYS: std::ops::RangeInclusive<char> = '!'..='~';
/// ตัวอักษรไทยทุกตัวบนแป้นเกษมณี ต่อท้ายตัวอังกฤษ เลขของตัวอังกฤษจึงเท่าเดิมเสมอ
pub const THAI: [std::ops::RangeInclusive<char>; 4] =
    ['\u{e01}'..='\u{e3a}', '\u{e3f}'..='\u{e3f}', '\u{e40}'..='\u{e4d}', '\u{e50}'..='\u{e59}'];
/// ซอยหนึ่งพิกเซลเป็นกี่เส้น ใช้คำนวณขอบตัวอักษรให้เรียบ
const SUB: usize = 8;

/// จุดหนึ่งจุดของตราปั๊ม
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Dot {
    pub dx: u16,
    pub dy: u16,
    pub ink: f32,
}

#[derive(Clone, Debug)]
pub struct Glyph {
    pub ch: char,
    /// แป้นที่เคาะแล้วแคร่ไม่เลื่อน สระบน สระล่าง และวรรณยุกต์
    pub still: bool,
    /// เส้นขอบแบบ SVG หน่วยเดียวกับพิกเซลที่ใช้วาด จุดเริ่มอยู่มุมซ้ายบนของช่อง
    pub path: String,
    pub dots: Vec<Dot>,
    /// หมึกเต็มช่องเรียงแถวละ `Font::row` ใช้คิดคะแนนทีละสี่พิกเซล
    pub tile: Vec<[f32; 4]>,
    /// หมึกรวมทั้งตัว
    pub mass: f32,
}

#[derive(Clone, Debug)]
pub struct Font {
    pub glyphs: Vec<Glyph>,
    /// ความกว้างหนึ่งช่องพิมพ์ เป็นพิกเซล
    pub cell: f32,
    /// ขนาดฟอนต์อังกฤษที่ทำให้หนึ่งช่องกว้างเท่า cell
    pub em: f32,
    /// ฟอนต์ไทยต้องใหญ่กว่าฟอนต์อังกฤษกี่เท่าถึงกว้างหนึ่งช่องเท่ากัน ไม่มีคือไม่ได้เปิดฟอนต์ไทย
    pub thai: Option<f32>,
    /// เบราว์เซอร์วางเส้นฐานห่างกลางบรรทัดเท่านี้
    pub middle: f32,
    /// ระยะจากขอบบนของช่องถึงเส้นฐาน
    pub base: f32,
    pub tile_w: usize,
    pub tile_h: usize,
    /// หนึ่งแถวของ `tile` มีกี่ก้อน ก้อนละสี่พิกเซล
    pub row: usize,
}

struct Pen {
    scale: f32,
    base: f32,
    /// เลื่อนไปทางขวาเท่านี้ ฟอนต์วาดสระบนไว้หลังเส้นเริ่ม เพราะตั้งใจให้ทับตัวก่อนหน้า
    left: f32,
    path: String,
    lines: Vec<[f32; 4]>,
    start: (f32, f32),
    at: (f32, f32),
}

impl Pen {
    fn map(&self, x: f32, y: f32) -> (f32, f32) {
        (self.left + x * self.scale, self.base - y * self.scale)
    }
    fn line(&mut self, to: (f32, f32)) {
        self.lines.push([self.at.0, self.at.1, to.0, to.1]);
        self.at = to;
    }
    fn say(&mut self, cmd: char, pts: &[(f32, f32)]) {
        self.path.push(cmd);
        for (i, p) in pts.iter().enumerate() {
            if i > 0 {
                self.path.push(' ');
            }
            self.path.push_str(&format!("{:.2} {:.2}", p.0, p.1));
        }
    }
}

impl OutlineBuilder for Pen {
    fn move_to(&mut self, x: f32, y: f32) {
        let p = self.map(x, y);
        self.say('M', &[p]);
        self.start = p;
        self.at = p;
    }
    fn line_to(&mut self, x: f32, y: f32) {
        let p = self.map(x, y);
        self.say('L', &[p]);
        self.line(p);
    }
    fn quad_to(&mut self, x1: f32, y1: f32, x: f32, y: f32) {
        let (a, c, b) = (self.at, self.map(x1, y1), self.map(x, y));
        self.say('Q', &[c, b]);
        for i in 1..=6 {
            let t = i as f32 / 6.0;
            let u = 1.0 - t;
            self.line((u * u * a.0 + 2.0 * u * t * c.0 + t * t * b.0, u * u * a.1 + 2.0 * u * t * c.1 + t * t * b.1));
        }
    }
    fn curve_to(&mut self, x1: f32, y1: f32, x2: f32, y2: f32, x: f32, y: f32) {
        let (a, c, d, b) = (self.at, self.map(x1, y1), self.map(x2, y2), self.map(x, y));
        self.say('C', &[c, d, b]);
        for i in 1..=8 {
            let t = i as f32 / 8.0;
            let u = 1.0 - t;
            let (k0, k1, k2, k3) = (u * u * u, 3.0 * u * u * t, 3.0 * u * t * t, t * t * t);
            self.line((k0 * a.0 + k1 * c.0 + k2 * d.0 + k3 * b.0, k0 * a.1 + k1 * c.1 + k2 * d.1 + k3 * b.1));
        }
    }
    fn close(&mut self) {
        self.path.push('Z');
        self.line(self.start);
    }
}

/// ระบายในเส้นขอบแบบกฎ nonzero ได้ค่าหมึก 0 ถึง 1 ต่อพิกเซล
fn fill(lines: &[[f32; 4]], w: usize, h: usize) -> Vec<f32> {
    let mut out = vec![0.0_f32; w * h];
    let step = 1.0 / SUB as f32;
    let mut hits: Vec<(f32, i32)> = Vec::new();
    for sy in 0..h * SUB {
        let y = (sy as f32 + 0.5) * step;
        hits.clear();
        for &[x0, y0, x1, y1] in lines {
            if (y0 <= y) != (y1 <= y) {
                let x = x0 + (y - y0) / (y1 - y0) * (x1 - x0);
                hits.push((x, if y1 > y0 { 1 } else { -1 }));
            }
        }
        hits.sort_by(|a, b| a.0.total_cmp(&b.0));
        let mut wind = 0;
        for pair in hits.windows(2) {
            wind += pair[0].1;
            if wind != 0 {
                let row = &mut out[(sy / SUB) * w..(sy / SUB + 1) * w];
                span(row, pair[0].0, pair[1].0, step);
            }
        }
    }
    out
}

fn span(row: &mut [f32], from: f32, to: f32, weight: f32) {
    let (from, to) = (from.max(0.0), to.min(row.len() as f32));
    if to <= from {
        return;
    }
    for (x, v) in row.iter_mut().enumerate().take(to.ceil() as usize).skip(from as usize) {
        let part = to.min(x as f32 + 1.0) - from.max(x as f32);
        *v += part.max(0.0) * weight;
    }
}

/// ฟอนต์หนึ่งไฟล์ที่ย่อขยายให้หนึ่งช่องกว้างเท่ากันแล้ว
struct Source<'a> {
    face: Face<'a>,
    scale: f32,
}

impl<'a> Source<'a> {
    fn open(data: &'a [u8], cell: f32) -> Result<Self, String> {
        let face = Face::parse(data, 0).map_err(|e| format!("อ่านไฟล์ฟอนต์ไม่ได้ {e}"))?;
        let id = face.glyph_index('M').ok_or("ฟอนต์ไม่มีตัว M")?;
        let advance = f32::from(face.glyph_hor_advance(id).ok_or("ฟอนต์ไม่บอกความกว้างตัวอักษร")?);
        if advance <= 0.0 || !cell.is_finite() || cell <= 0.0 {
            return Err("ความกว้างตัวอักษรต้องมากกว่าศูนย์".into());
        }
        Ok(Self { face, scale: cell / advance })
    }
    fn em(&self) -> f32 {
        self.scale * f32::from(self.face.units_per_em())
    }
    fn find(&self, ch: char) -> Result<Found<'_, 'a>, String> {
        let id = self.face.glyph_index(ch).ok_or_else(|| format!("ฟอนต์ไม่มีตัว {ch}"))?;
        let bb = self.face.glyph_bounding_box(id).ok_or_else(|| format!("ตัว {ch} ไม่มีเส้น"))?;
        let still = self.face.glyph_hor_advance(id) == Some(0);
        let [top, bottom] = [bb.y_max, bb.y_min].map(|y| f32::from(y) * self.scale);
        Ok(Found { from: self, ch, id, still, top, bottom })
    }
}

struct Found<'s, 'a> {
    from: &'s Source<'a>,
    ch: char,
    id: GlyphId,
    still: bool,
    top: f32,
    bottom: f32,
}

impl Font {
    /// ตัวนี้เคาะแล้วแคร่ไม่เลื่อนใช่ไหม
    pub fn still(&self, ch: char) -> bool {
        self.glyphs.iter().any(|g| g.still && g.ch == ch)
    }
    /// `cell` คือความกว้างหนึ่งช่องพิมพ์เป็นพิกเซล มี `thai` แล้วได้ตัวไทยต่อท้าย ช่องพิมพ์สูงขึ้นให้พอดีวรรณยุกต์
    pub fn load(data: &[u8], thai: Option<&[u8]>, cell: f32) -> Result<Self, String> {
        let main = Source::open(data, cell)?;
        let thai = thai.map(|d| Source::open(d, cell)).transpose()?;
        let mut raw = KEYS.map(|ch| main.find(ch)).collect::<Result<Vec<_>, _>>()?;
        if let Some(thai) = &thai {
            for ch in THAI.into_iter().flatten() {
                raw.push(thai.find(ch)?);
            }
        }
        let base = raw.iter().map(|g| g.top).fold(0.0, f32::max).ceil();
        let bottom = raw.iter().map(|g| g.bottom).fold(0.0, f32::min);
        let tile_w = cell.ceil() as usize;
        let tile_h = (base - bottom).ceil() as usize;
        let row = tile_w.div_ceil(4);
        let glyphs = raw
            .into_iter()
            .map(|g| {
                let left = if g.still { cell } else { 0.0 };
                let mut pen = Pen {
                    scale: g.from.scale,
                    base,
                    left,
                    path: String::new(),
                    lines: Vec::new(),
                    start: (0.0, 0.0),
                    at: (0.0, 0.0),
                };
                g.from.face.outline_glyph(g.id, &mut pen);
                let ink = fill(&pen.lines, tile_w, tile_h);
                let dots: Vec<Dot> = ink
                    .iter()
                    .enumerate()
                    .filter(|(_, v)| **v > 0.02)
                    .map(|(i, v)| Dot { dx: (i % tile_w) as u16, dy: (i / tile_w) as u16, ink: v.min(1.0) })
                    .collect();
                let mass = dots.iter().map(|d| d.ink).sum();
                let mut tile = vec![[0.0; 4]; row * tile_h];
                for d in &dots {
                    let (x, y) = (usize::from(d.dx), usize::from(d.dy));
                    tile[y * row + x / 4][x % 4] = d.ink;
                }
                Glyph { ch: g.ch, still: g.still, path: pen.path, dots, tile, mass }
            })
            .collect();
        let middle = (f32::from(main.face.ascender()) + f32::from(main.face.descender())) * main.scale / 2.0;
        let thai = thai.map(|t| t.em() / main.em());
        Ok(Self { glyphs, cell, em: main.em(), thai, middle, base, tile_w, tile_h, row })
    }
}
