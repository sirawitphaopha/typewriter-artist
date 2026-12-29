//! คนวาด เลือกทีละครั้งว่าจะพิมพ์ตัวอะไร ตรงไหน ให้ภาพใกล้รูปจริงขึ้นมากที่สุด
//!
//! ตัวอักษรทุกตัวตั้งตรงและขนาดเท่ากัน วางตรงไหนก็ได้และทับกันได้
//! ความต่างจากรูปวัดสองแบบพร้อมกัน แบบคมบอกว่าเส้นตรงที่ไหม แบบเบลอบอกว่าแสงเงาถูกไหม

use crate::{
    font::Font,
    grid::{Grid, LAYERS},
    keys::Keys,
    paper::Paper,
    rng::Rng,
};

/// การเคาะแป้นหนึ่งครั้ง x y คือมุมซ้ายบนของช่องพิมพ์
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Strike {
    pub x: u16,
    pub y: u16,
    pub glyph: u8,
    /// น้ำหนักมือ 0 ถึง 255
    pub force: u8,
}

/// น้ำหนักมือที่ใช้พิมพ์แต่ละครั้ง
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Hand {
    /// สุ่มแบบคนพิมพ์ ไม่เกี่ยวกับภาพ
    Random,
    /// คิดจากสูตรว่าหนักเท่าไหร่ภาพถึงใกล้รูปที่สุด เบาสุดได้เท่าที่บอก
    Fit(f32),
    /// มีแค่หนักเต็มที่กับเบา เพราะคนคุมมือได้แค่นั้น
    Two(f32),
}

impl Hand {
    /// ภาพใกล้ขึ้น f × push − f² × cost เมื่อพิมพ์หนัก f คืนค่าที่ดีที่สุดกับน้ำหนักนั้น
    fn best(self, push: f32, cost: f32) -> (f32, f32) {
        let at = |f: f32| f * push - f * f * cost;
        match self {
            Self::Random => (at(HAND), HAND),
            Self::Fit(low) => {
                let f = (push / (2.0 * cost).max(1e-6)).clamp(low, 1.0);
                (at(f), f)
            }
            Self::Two(low) if at(low) > at(1.0) => (at(low), low),
            Self::Two(_) => (at(1.0), 1.0),
        }
    }
}

#[derive(Clone, Copy, Debug)]
pub struct Taste {
    /// 0 เน้นเส้น 1 เน้นแสงเงา
    pub tone: f32,
    /// 0 เลือกตัวที่ดีที่สุดเสมอ 1 ยอมใช้ตัวที่รองลงมามากขึ้น ตัวอักษรจึงหลากหลาย
    pub variety: f32,
    pub limit: usize,
    pub seed: u32,
    pub hand: Hand,
    /// มีค่าคือวางได้เฉพาะตำแหน่งที่คนพิมพ์ตามได้จริง
    pub grid: Option<Grid>,
}

/// เกณฑ์ลดลงทีละขั้น ครั้งที่มีผลมากจึงถูกพิมพ์ก่อน
const DECAY: f32 = 0.82;
const FLOOR: f32 = 0.1;
/// หนึ่งช่องลองกี่จุด และแต่ละจุดลองกี่ตัวอักษร
const PROBES: usize = 7;
const TRIES: usize = 32;
/// น้ำหนักมือเฉลี่ยที่ใช้ตอนคิด ตรงกับช่วงที่สุ่มจริง 190 ถึง 255
const HAND: f32 = 0.87;
/// ช่องพิมพ์ใหญ่ได้ไม่เกินนี้ นับเป็นก้อนละสี่พิกเซล
const PACKS: usize = 128;

struct Block {
    x: usize,
    y: usize,
    best: f32,
    pick: Strike,
    stale: bool,
}

/// ที่ลองแล้วหนึ่งที่ ตัวอะไร มุมซ้ายบนอยู่ไหน ภาพใกล้ขึ้นเท่าไหร่
#[derive(Clone, Copy)]
struct Try {
    gain: f32,
    glyph: usize,
    x: usize,
    y: usize,
}

/// แต่ละตำแหน่งของเครื่องจริงพิมพ์ไปแล้วกี่ครั้ง
struct Spots {
    hits: Vec<u8>,
    /// หนึ่งแถวมีกี่ตำแหน่ง
    cols: usize,
}

impl Spots {
    fn new(grid: Option<Grid>, paper_w: usize, paper_h: usize) -> Self {
        let Some(g) = grid else { return Self { hits: Vec::new(), cols: 1 } };
        let cols = paper_w * 2 / usize::from(g.cell) + 2;
        let rows = (paper_h as f32 * 2.0 / g.line) as usize + 2;
        Self { hits: vec![0; cols * rows], cols }
    }

    /// ตรงนี้ยังพิมพ์ทับได้อีกไหม นอกแผ่นคือไม่ได้
    fn room(&self, (col, row): (usize, usize)) -> bool {
        self.hits.get(row * self.cols + col).is_some_and(|n| *n < LAYERS)
    }

    fn hit(&mut self, (col, row): (usize, usize)) {
        if let Some(n) = self.hits.get_mut(row * self.cols + col) {
            *n += 1;
        }
    }
}

pub struct Artist {
    font: Font,
    paper: Paper,
    paper_w: usize,
    paper_h: usize,
    blocks: Vec<Block>,
    cols: usize,
    order: Vec<usize>,
    cursor: usize,
    /// รอบแรกดูไปแล้วกี่ช่อง
    looked: usize,
    /// มีผลอย่างน้อยเท่านี้ถึงพิมพ์
    bar: f32,
    quiet: bool,
    done: bool,
    taste: Taste,
    rng: Rng,
    keys: Keys,
    spots: Spots,
    pub strikes: Vec<Strike>,
}

pub fn force(level: u8) -> f32 {
    f32::from(level) / 255.0
}

fn level(force: f32) -> u8 {
    (force * 255.0).round().clamp(1.0, 255.0) as u8
}

impl Artist {
    /// `want` คือความเข้มที่อยากได้ของทั้งแผ่น ขนาด `paper_w` × `paper_h`
    pub fn new(
        font: Font,
        want: impl AsRef<[f32]>,
        (paper_w, paper_h): (usize, usize),
        taste: Taste,
        keys: Keys,
    ) -> Result<Self, String> {
        if want.as_ref().len() != paper_w * paper_h {
            return Err("ขนาดแผนที่ความเข้มไม่ตรงกับกระดาษ".into());
        }
        let small = paper_w < font.tile_w || paper_h < font.tile_h;
        if small || paper_w > 60_000 || paper_h > 60_000 || font.row * font.tile_h > PACKS {
            return Err(format!("กระดาษ {paper_w} × {paper_h} เล็กหรือใหญ่เกินไป"));
        }
        if keys.last() >= font.glyphs.len() {
            return Err("เปิดตัวอักษรที่ฟอนต์นี้ไม่มี".into());
        }
        let hand = match taste.hand {
            Hand::Random => Hand::Random,
            Hand::Fit(low) if low.is_finite() => Hand::Fit(low.clamp(0.05, 1.0)),
            Hand::Two(low) if low.is_finite() => Hand::Two(low.clamp(0.05, 1.0)),
            _ => return Err("น้ำหนักมือต้องเป็นตัวเลข".into()),
        };
        let (blocks, cols) = split(paper_w, paper_h, &font);
        let taste = Taste { tone: taste.tone.clamp(0.0, 1.0), variety: taste.variety.clamp(0.0, 1.0), hand, ..taste };
        Ok(Self {
            paper: Paper::new(&font, want, (paper_w, paper_h), taste.tone),
            order: (0..blocks.len()).collect(),
            blocks,
            cols,
            cursor: usize::MAX,
            looked: 0,
            bar: f32::MAX,
            quiet: false,
            done: taste.limit == 0,
            rng: Rng::new(taste.seed),
            taste,
            keys,
            spots: Spots::new(taste.grid, paper_w, paper_h),
            strikes: Vec::with_capacity(taste.limit.min(1 << 20)),
            font,
            paper_w,
            paper_h,
        })
    }

    /// วาดเสร็จแล้ว คืนแรมของกระดาษ วาดต่อไม่ได้อีก
    pub fn finish(&mut self) {
        self.done = true;
        self.paper.clear();
    }

    pub fn font(&self) -> &Font {
        &self.font
    }

    /// วาดต่อโดยคิดไม่เกิน `count` ช่อง แล้วคืนว่ายังมีงานเหลือไหม
    pub fn work(&mut self, count: usize) -> bool {
        let mut spent = 0;
        while !self.done && spent < count {
            if self.looked < self.blocks.len() {
                // รอบแรก ดูทุกช่องก่อน จะได้รู้ว่าครั้งที่มีผลมากที่สุดอยู่ตรงไหน
                self.think(self.looked);
                self.looked += 1;
                spent += 1;
                continue;
            }
            if self.cursor >= self.order.len() {
                self.next_round();
                continue;
            }
            let id = self.order[self.cursor];
            self.cursor += 1;
            if self.blocks[id].best < self.bar {
                continue;
            }
            let kept = !self.blocks[id].stale || self.still_good(id);
            if !kept || !self.can(self.blocks[id].pick) {
                spent += 1;
                self.think(id);
            }
            if self.blocks[id].best >= self.bar {
                self.strike(id);
            }
        }
        !self.done
    }

    /// ดูรูปรอบแรกไปแล้วกี่ส่วน 1 คือครบแล้วและเริ่มพิมพ์
    pub fn looked(&self) -> f32 {
        self.looked as f32 / self.blocks.len() as f32
    }

    fn next_round(&mut self) {
        if self.bar == f32::MAX {
            self.bar = self.blocks.iter().map(|b| b.best).fold(0.0, f32::max) * DECAY;
        } else if self.quiet {
            self.bar *= DECAY;
        }
        if self.bar < FLOOR {
            self.done = true;
            return;
        }
        self.quiet = true;
        self.cursor = 0;
        self.rng.shuffle(&mut self.order);
    }

    /// ตัวที่เลือกไว้ยังคุ้มพิมพ์อยู่ไหมหลังรอบข้างเปลี่ยนไป เช็กตัวเดียวเร็วกว่าคิดใหม่ทุกตัวมาก
    fn still_good(&mut self, id: usize) -> bool {
        let s = self.blocks[id].pick;
        let (gain, force) = self.press(s.x.into(), s.y.into(), s.glyph.into());
        self.blocks[id].best = gain;
        if self.taste.hand != Hand::Random {
            self.blocks[id].pick.force = level(force);
        }
        gain >= self.bar
    }

    /// ตัวนี้ยังไม่ถึงเพดาน และตรงนี้ยังพิมพ์ทับได้อีกไหม
    fn can(&self, s: Strike) -> bool {
        self.keys.open(s.glyph) && self.taste.grid.is_none_or(|g| self.spots.room(g.spot(s)))
    }

    /// หาครั้งที่ดีที่สุดของช่องนี้
    fn think(&mut self, id: usize) {
        let (bx, by) = (self.blocks[id].x, self.blocks[id].y);
        if !self.paper.wants(bx, by) {
            self.blocks[id].best = 0.0;
            self.blocks[id].stale = false;
            return;
        }
        let keys = self.keys.ready();
        if let Some(grid) = self.taste.grid {
            self.think_on(id, grid, &keys);
            return;
        }
        let (max_x, max_y) = (self.paper_w - self.font.tile_w, self.paper_h - self.font.tile_h);
        // ก้าวที่หารจำนวนตัวไม่ลงตัว จะได้ไม่วนมาเจอตัวเดิม
        let leap = if keys.len().is_multiple_of(37) { 1 } else { 37 };
        // ที่หนึ่งกับที่สอง gain ตรงนี้คูณโชคไปแล้ว
        let mut top = Try { gain: 0.0, glyph: keys[0].into(), x: bx.min(max_x), y: by.min(max_y) };
        let mut second = top;
        for _ in 0..PROBES {
            let x = (bx + self.rng.below(self.font.tile_w)).min(max_x);
            let y = (by + self.rng.below(self.font.tile_h)).min(max_y);
            // แต่ละจุดลองแค่บางตัว จุดที่ชนะค่อยลองครบทุกตัวทีหลัง
            let first = self.rng.below(keys.len());
            for k in 0..TRIES.min(keys.len()) {
                let glyph = usize::from(keys[(first + k * leap) % keys.len()]);
                let gain = self.gain(x, y, glyph) * self.luck();
                if gain > top.gain {
                    second = top;
                    top = Try { gain, glyph, x, y };
                }
            }
        }
        let (a, b) = (self.climb(top), self.climb(second));
        let Try { mut glyph, x, y, .. } = if b.gain > a.gain { b } else { a };
        let mut score = self.gain(x, y, glyph) * self.luck();
        for g in keys.into_iter().map(usize::from) {
            let other = self.gain(x, y, g) * self.luck();
            if other > score {
                (score, glyph) = (other, g);
            }
        }
        let (best, fit) = self.press(x, y, glyph);
        let force = if self.taste.hand == Hand::Random { 190 + self.rng.below(66) as u8 } else { level(fit) };
        let block = &mut self.blocks[id];
        block.best = best;
        block.pick = Strike { x: x as u16, y: y as u16, glyph: glyph as u8, force };
        block.stale = false;
    }

    /// แบบพิมพ์ตามได้จริง ตำแหน่งในช่องนี้มีไม่กี่จุด ลองครบทุกจุดทุกตัวได้เลย
    fn think_on(&mut self, id: usize, grid: Grid, keys: &[u8]) {
        let (bx, by) = (self.blocks[id].x, self.blocks[id].y);
        let (tw, th) = (self.font.tile_w, self.font.tile_h);
        let cols = (bx * 2).div_ceil(grid.cell.into())..;
        let rows = (by as f32 * 2.0 / grid.line) as usize..;
        // score คูณโชคแล้วใช้เลือก gain คือผลจริงใช้เทียบเกณฑ์
        let (mut top, mut best, mut pick) = (0.0_f32, 0.0_f32, self.blocks[id].pick);
        for row in rows.skip_while(|r| grid.y(*r) < by).take_while(|r| grid.y(*r) < by + th) {
            for col in cols.clone().take_while(|c| grid.x(*c) < bx + tw) {
                let (x, y) = (grid.x(col), grid.y(row));
                if x + tw > self.paper_w || y + th > self.paper_h || !self.spots.room((col, row)) {
                    continue;
                }
                for g in keys {
                    let (gain, fit) = self.press(x, y, usize::from(*g));
                    let score = gain * self.luck();
                    if score > top {
                        let force = if self.taste.hand == Hand::Random { 220 } else { level(fit) };
                        (top, best) = (score, gain);
                        pick = Strike { x: x as u16, y: y as u16, glyph: *g, force };
                    }
                }
            }
        }
        let block = &mut self.blocks[id];
        (block.best, block.pick, block.stale) = (best, pick, false);
    }

    /// สุ่มให้ตัวที่ผลใกล้กันมีโอกาสถูกเลือก ตัวอักษรจะได้ไม่ซ้ำแต่ตัวเดิม
    fn luck(&mut self) -> f32 {
        1.0 - self.taste.variety * 0.35 * self.rng.unit()
    }

    /// ขยับทีละพิกเซลจนไม่มีทางไหนดีกว่าเดิม
    fn climb(&self, from: Try) -> Try {
        let (max_x, max_y) = (self.paper_w - self.font.tile_w, self.paper_h - self.font.tile_h);
        let glyph = from.glyph;
        let mut at = Try { gain: self.gain(from.x, from.y, glyph), ..from };
        for _ in 0..6 {
            let Try { gain: before, x, y, .. } = at;
            for (nx, ny) in [(x.wrapping_sub(1), y), (x + 1, y), (x, y.wrapping_sub(1)), (x, y + 1)] {
                if nx <= max_x && ny <= max_y {
                    let gain = self.gain(nx, ny, glyph);
                    if gain > at.gain {
                        at = Try { gain, glyph, x: nx, y: ny };
                    }
                }
            }
            if at.gain <= before {
                break;
            }
        }
        at
    }

    /// ภาพใกล้รูปจริงขึ้นเท่าไหร่ถ้าพิมพ์ตัวนี้ตรงนี้ ติดลบคือแย่ลง
    fn gain(&self, x: usize, y: usize, g: usize) -> f32 {
        self.press(x, y, g).0
    }

    /// ผลกับน้ำหนักมือที่ได้ผลนั้น
    fn press(&self, x: usize, y: usize, g: usize) -> (f32, f32) {
        let p = self.paper.press(x, y, g);
        self.taste.hand.best(p.push, p.cost)
    }

    fn strike(&mut self, id: usize) {
        let s = self.blocks[id].pick;
        self.paper.ink(&self.font.glyphs[usize::from(s.glyph)], (s.x.into(), s.y.into()), force(s.force));
        self.strikes.push(s);
        self.keys.hit(s.glyph);
        if let Some(g) = self.taste.grid {
            self.spots.hit(g.spot(s));
        }
        self.quiet = false;
        self.done = self.strikes.len() >= self.taste.limit;
        let (bx, by) = (id % self.cols, id / self.cols);
        for y in by.saturating_sub(2)..=by + 2 {
            for x in bx.saturating_sub(2)..=(bx + 2).min(self.cols - 1) {
                if let Some(b) = self.blocks.get_mut(y * self.cols + x) {
                    b.stale = true;
                }
            }
        }
    }
}

fn split(paper_w: usize, paper_h: usize, font: &Font) -> (Vec<Block>, usize) {
    let (cols, rows) = (paper_w.div_ceil(font.tile_w), paper_h.div_ceil(font.tile_h));
    let blocks = (0..cols * rows)
        .map(|i| Block {
            x: i % cols * font.tile_w,
            y: i / cols * font.tile_h,
            best: f32::MAX,
            pick: Strike { x: 0, y: 0, glyph: 0, force: 255 },
            stale: true,
        })
        .collect();
    (blocks, cols)
}
