//! คนวาด เลือกทีละครั้งว่าจะพิมพ์ตัวอะไร ตรงไหน ให้ภาพใกล้รูปจริงขึ้นมากที่สุด
//!
//! ตัวอักษรทุกตัวตั้งตรงและขนาดเท่ากัน วางตรงไหนก็ได้และทับกันได้
//! ความต่างจากรูปวัดสองแบบพร้อมกัน แบบคมบอกว่าเส้นตรงที่ไหม แบบเบลอบอกว่าแสงเงาถูกไหม

use crate::{
    font::{Font, Glyph},
    grid::{Grid, LAYERS},
    keys::Keys,
    photo::{blur, gauss},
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

/// ความฟุ้งของตาที่มองจากไกล เป็นพิกเซล
const SIGMA: f32 = 2.4;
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

/// หน้าต่างเล็กที่ตัวอักษรทุกตัวใช้คิดคะแนนร่วมกัน
struct View([[[f32; 4]; 3]; PACKS]);

pub struct Artist {
    font: Font,
    /// กว้างและสูงรวมขอบกันล้นรอบกระดาษ
    w: usize,
    h: usize,
    pad: usize,
    paper_w: usize,
    paper_h: usize,
    ink: Vec<f32>,
    rest: Vec<f32>,
    /// ส่วนที่ยังขาด เบลอสองรอบ
    haze: Vec<f32>,
    /// ตรงนี้เป็นเส้นหรือพื้นเรียบ พื้นเรียบไม่ต้องสนว่าหมึกลงตรงจุดไหน ขอแค่เข้มเท่ากัน
    focus: Vec<f32>,
    kernel: Vec<f32>,
    spread: Vec<f32>,
    blocks: Vec<Block>,
    cols: usize,
    order: Vec<usize>,
    cursor: usize,
    bar: f32,
    quiet: bool,
    done: bool,
    taste: Taste,
    rng: Rng,
    keys: Keys,
    /// แต่ละตำแหน่งของเครื่องจริงพิมพ์ไปแล้วกี่ครั้ง แถวละ `spots.1` ตำแหน่ง
    spots: (Vec<u8>, usize),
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
        want: &[f32],
        (paper_w, paper_h): (usize, usize),
        taste: Taste,
        keys: Keys,
    ) -> Result<Self, String> {
        if want.len() != paper_w * paper_h {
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
        let spots = taste.grid.map_or((Vec::new(), 1), |g| {
            let wide = paper_w * 2 / usize::from(g.cell) + 2;
            (vec![0; wide * ((paper_h as f32 * 2.0 / g.line) as usize + 2)], wide)
        });
        let kernel = gauss(SIGMA * std::f32::consts::SQRT_2);
        let pad = kernel.len() / 2 + 1;
        let (w, h) = (paper_w + pad * 2, paper_h + pad * 2);
        let mut rest = vec![0.0; w * h];
        for (y, row) in want.chunks_exact(paper_w).enumerate() {
            let from = (y + pad) * w + pad;
            rest[from..from + paper_w].copy_from_slice(row);
        }
        let (blocks, cols) = split(paper_w, paper_h, &font);
        Ok(Self {
            ink: vec![0.0; w * h],
            focus: focus(&rest, w, h),
            haze: blur(&rest, w, h, SIGMA * std::f32::consts::SQRT_2),
            rest,
            kernel,
            spread: font.glyphs.iter().map(|g| spread(g, font.tile_w, font.tile_h)).collect(),
            order: (0..blocks.len()).collect(),
            blocks,
            cols,
            cursor: usize::MAX,
            bar: f32::MAX,
            quiet: false,
            done: taste.limit == 0,
            rng: Rng::new(taste.seed),
            taste: Taste { tone: taste.tone.clamp(0.0, 1.0), variety: taste.variety.clamp(0.0, 1.0), hand, ..taste },
            keys,
            spots,
            strikes: Vec::with_capacity(taste.limit.min(1 << 20)),
            font,
            w,
            h,
            pad,
            paper_w,
            paper_h,
        })
    }

    pub fn font(&self) -> &Font {
        &self.font
    }

    /// วาดต่อโดยคิดไม่เกิน `count` ช่อง แล้วคืนว่ายังมีงานเหลือไหม
    pub fn work(&mut self, count: usize) -> bool {
        let mut spent = 0;
        while !self.done && spent < count {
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

    fn next_round(&mut self) {
        if self.bar == f32::MAX {
            // รอบแรก คิดทุกช่องก่อน จะได้รู้ว่าครั้งที่มีผลมากที่สุดอยู่ตรงไหน
            for id in 0..self.blocks.len() {
                self.think(id);
            }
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
        let (gain, force) = self.press(&self.view(s.x.into(), s.y.into()), s.glyph.into());
        self.blocks[id].best = gain;
        if self.taste.hand != Hand::Random {
            self.blocks[id].pick.force = level(force);
        }
        gain >= self.bar
    }

    /// ตัวนี้ยังไม่ถึงเพดาน และตรงนี้ยังพิมพ์ทับได้อีกไหม
    fn can(&self, s: Strike) -> bool {
        self.keys.open(s.glyph) && self.taste.grid.is_none_or(|g| self.room(g.spot(s)))
    }

    fn room(&self, (col, row): (usize, usize)) -> bool {
        self.spots.0.get(row * self.spots.1 + col).is_some_and(|n| *n < LAYERS)
    }

    /// หาครั้งที่ดีที่สุดของช่องนี้
    fn think(&mut self, id: usize) {
        let (bx, by) = (self.blocks[id].x, self.blocks[id].y);
        if !self.wants(bx, by) {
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
        let mut top = (0.0_f32, usize::from(keys[0]), bx.min(max_x), by.min(max_y));
        let mut second = top;
        for _ in 0..PROBES {
            let x = (bx + self.rng.below(self.font.tile_w)).min(max_x);
            let y = (by + self.rng.below(self.font.tile_h)).min(max_y);
            let view = self.view(x, y);
            // แต่ละจุดลองแค่บางตัว จุดที่ชนะค่อยลองครบทุกตัวทีหลัง
            let first = self.rng.below(keys.len());
            for k in 0..TRIES.min(keys.len()) {
                let g = usize::from(keys[(first + k * leap) % keys.len()]);
                let score = self.gain(&view, g) * self.luck();
                if score > top.0 {
                    second = top;
                    top = (score, g, x, y);
                }
            }
        }
        let a = self.climb(top.1, top.2, top.3);
        let b = self.climb(second.1, second.2, second.3);
        let (_, mut glyph, x, y) = if b.0 > a.0 { b } else { a };
        let view = self.view(x, y);
        let mut score = self.gain(&view, glyph) * self.luck();
        for g in keys.into_iter().map(usize::from) {
            let other = self.gain(&view, g) * self.luck();
            if other > score {
                (score, glyph) = (other, g);
            }
        }
        let (best, fit) = self.press(&view, glyph);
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
        let mut top = (0.0_f32, 0.0_f32, self.blocks[id].pick);
        for row in rows.skip_while(|r| grid.y(*r) < by).take_while(|r| grid.y(*r) < by + th) {
            for col in cols.clone().take_while(|c| grid.x(*c) < bx + tw) {
                let (x, y) = (grid.x(col), grid.y(row));
                if x + tw > self.paper_w || y + th > self.paper_h || !self.room((col, row)) {
                    continue;
                }
                let view = self.view(x, y);
                for g in keys {
                    let (gain, fit) = self.press(&view, usize::from(*g));
                    let score = gain * self.luck();
                    if score > top.0 {
                        let force = if self.taste.hand == Hand::Random { 220 } else { level(fit) };
                        top = (score, gain, Strike { x: x as u16, y: y as u16, glyph: *g, force });
                    }
                }
            }
        }
        let block = &mut self.blocks[id];
        (block.best, block.pick, block.stale) = (top.1, top.2, false);
    }

    /// สุ่มให้ตัวที่ผลใกล้กันมีโอกาสถูกเลือก ตัวอักษรจะได้ไม่ซ้ำแต่ตัวเดิม
    fn luck(&mut self) -> f32 {
        1.0 - self.taste.variety * 0.35 * self.rng.unit()
    }

    /// ขยับทีละพิกเซลจนไม่มีทางไหนดีกว่าเดิม
    fn climb(&self, g: usize, x: usize, y: usize) -> (f32, usize, usize, usize) {
        let (max_x, max_y) = (self.paper_w - self.font.tile_w, self.paper_h - self.font.tile_h);
        let mut at = (self.gain(&self.view(x, y), g), g, x, y);
        for _ in 0..6 {
            let (x, y) = (at.2, at.3);
            let before = at.0;
            for (nx, ny) in [(x.wrapping_sub(1), y), (x + 1, y), (x, y.wrapping_sub(1)), (x, y + 1)] {
                if nx <= max_x && ny <= max_y {
                    let gain = self.gain(&self.view(nx, ny), g);
                    if gain > at.0 {
                        at = (gain, g, nx, ny);
                    }
                }
            }
            if at.0 <= before {
                break;
            }
        }
        at
    }

    /// น้ำหนักของความต่างแบบคมกับแบบเบลอ
    fn weights(&self) -> (f32, f32) {
        (1.0 - self.taste.tone * 0.9, 0.25 + self.taste.tone)
    }

    /// ตัดเฉพาะบริเวณช่องพิมพ์ออกมา ตัวอักษรทุกตัวใช้ก้อนเดียวกัน
    fn view(&self, x: usize, y: usize) -> View {
        let mut v = View([[[0.0; 4]; 3]; PACKS]);
        let (tw, th) = (self.font.tile_w, self.font.tile_h);
        let (sharp, soft) = self.weights();
        for (row, out) in v.0.chunks_exact_mut(self.font.row).take(th).enumerate() {
            let from = (y + self.pad + row) * self.w + x + self.pad;
            let span = from..from + tw;
            let ink = self.ink[span.clone()].iter().zip(&self.rest[span.clone()]);
            let line = ink.zip(self.haze[span.clone()].iter().zip(&self.focus[span]));
            for (i, ((ink, rest), (haze, focus))) in line.enumerate() {
                let room = 1.0 - ink;
                let sharp = sharp * focus;
                let pack = &mut out[i / 4];
                pack[0][i % 4] = 2.0 * room * (sharp * rest + soft * haze);
                pack[1][i % 4] = sharp * room * room;
                pack[2][i % 4] = room;
            }
        }
        v
    }

    /// ภาพใกล้รูปจริงขึ้นเท่าไหร่ถ้าพิมพ์ตัวนี้ตรงนี้ ติดลบคือแย่ลง
    fn gain(&self, view: &View, g: usize) -> f32 {
        self.press(view, g).0
    }

    /// ผลกับน้ำหนักมือที่ได้ผลนั้น
    fn press(&self, view: &View, g: usize) -> (f32, f32) {
        // คิดทีละสี่พิกเซลพร้อมกัน
        let mut sum = [[0.0_f32; 4]; 3];
        for (ink, pack) in self.font.glyphs[g].tile.iter().zip(&view.0) {
            for k in 0..4 {
                sum[0][k] += ink[k] * pack[0][k];
                sum[1][k] += ink[k] * ink[k] * pack[1][k];
                sum[2][k] += ink[k] * pack[2][k];
            }
        }
        let [push, cost, fresh] = sum.map(|s| s.iter().sum::<f32>());
        self.taste.hand.best(push, cost + self.weights().1 * self.spread[g] * fresh * fresh)
    }

    /// บริเวณนี้ยังขาดหมึกอยู่ไหม ที่ขาวอยู่แล้วไม่ต้องเสียเวลาคิด
    fn wants(&self, x: usize, y: usize) -> bool {
        (0..self.font.tile_h * 2).step_by(2).any(|row| {
            let from = (y + row + self.pad).min(self.h - 1) * self.w + x + self.pad;
            let to = (from + self.font.tile_w * 2).min(self.haze.len());
            self.haze[from..to].iter().zip(&self.rest[from..to]).any(|(a, b)| *a > 0.012 || *b > 0.2)
        })
    }

    fn strike(&mut self, id: usize) {
        let s = self.blocks[id].pick;
        let (px, py) = (usize::from(s.x) + self.pad, usize::from(s.y) + self.pad);
        let tw = self.font.tile_w;
        let mut added = vec![0.0_f32; tw * self.font.tile_h];
        for d in &self.font.glyphs[usize::from(s.glyph)].dots {
            let at = (py + usize::from(d.dy)) * self.w + px + usize::from(d.dx);
            let more = d.ink * force(s.force) * (1.0 - self.ink[at]);
            self.ink[at] += more;
            self.rest[at] -= more;
            added[usize::from(d.dy) * tw + usize::from(d.dx)] = more;
        }
        self.settle(&added, px, py);
        self.strikes.push(s);
        self.keys.hit(s.glyph);
        if let Some(g) = self.taste.grid {
            let (col, row) = g.spot(s);
            if let Some(n) = self.spots.0.get_mut(row * self.spots.1 + col) {
                *n += 1;
            }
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

    /// หักหมึกที่เพิ่งลงออกจากส่วนที่ยังขาดแบบเบลอ
    fn settle(&mut self, added: &[f32], px: usize, py: usize) {
        let tw = self.font.tile_w;
        let r = self.kernel.len() / 2;
        let wide = tw + r * 2;
        let mut mid = vec![0.0_f32; wide * self.font.tile_h];
        for (row, out) in added.chunks_exact(tw).zip(mid.chunks_exact_mut(wide)) {
            for (x, v) in row.iter().enumerate().filter(|(_, v)| **v > 0.0) {
                for (o, k) in out[x..].iter_mut().zip(&self.kernel) {
                    *o += v * k;
                }
            }
        }
        for (y, row) in mid.chunks_exact(wide).enumerate() {
            for (k, weight) in self.kernel.iter().enumerate() {
                let from = (py + y + k - r) * self.w + px - r;
                if from + wide <= self.w * self.h {
                    for (o, v) in self.haze[from..from + wide].iter_mut().zip(row) {
                        *o -= v * weight;
                    }
                }
            }
        }
    }
}

/// แผนที่ว่าตรงไหนมีเส้น 0.04 คือพื้นเรียบ 1 คือขอบชัด
fn focus(want: &[f32], w: usize, h: usize) -> Vec<f32> {
    let soft = blur(want, w, h, 1.6);
    let edge: Vec<f32> = want.iter().zip(&soft).map(|(a, b)| (a - b).abs()).collect();
    blur(&edge, w, h, 1.6).iter().map(|v| (v * 14.0).clamp(0.04, 1.0)).collect()
}

/// พลังงานของตัวอักษรหลังเบลอ เทียบกับหมึกรวมยกกำลังสอง
fn spread(g: &Glyph, tw: usize, th: usize) -> f32 {
    let m = (SIGMA * 3.0).ceil() as usize;
    let (w, h) = (tw + m * 2, th + m * 2);
    let mut tile = vec![0.0; w * h];
    for d in &g.dots {
        tile[(usize::from(d.dy) + m) * w + usize::from(d.dx) + m] = d.ink;
    }
    let energy: f32 = blur(&tile, w, h, SIGMA).iter().map(|v| v * v).sum();
    energy / (g.mass * g.mass).max(1e-6)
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
