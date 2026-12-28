//! กระดาษที่กำลังพิมพ์ จำว่าตรงไหนยังขาดหมึกเท่าไหร่ และบอกว่าพิมพ์ตัวนี้ตรงนี้แล้วภาพใกล้รูปขึ้นแค่ไหน
//!
//! ตัววาดถามคะแนนหลายล้านครั้งต่อภาพ ค่าที่ใช้คิดคะแนนจึงคำนวณเก็บไว้ทุกจุด แล้วแก้เฉพาะรอบ ๆ ตัวที่เพิ่งพิมพ์

use crate::{
    font::{Font, Glyph},
    photo::{blur, gauss},
};

/// ความฟุ้งของตาที่มองจากไกล เป็นพิกเซล
const SIGMA: f32 = 2.4;

/// หมึกสี่จุดที่อยู่ติดกันของตัวอักษร คิดพร้อมกันได้ เก็บเฉพาะที่มีหมึก
struct Pack {
    /// ห่างจากมุมซ้ายบนของตัวอักษรกี่จุดบนกระดาษ
    at: usize,
    ink: [f32; 4],
}

/// ผลของการพิมพ์หนึ่งตัวเต็มแรง ยังไม่คิดน้ำหนักมือ
pub struct Press {
    /// ภาพใกล้ขึ้นเท่าไหร่
    pub push: f32,
    /// หมึกเกินแล้วเสียเท่าไหร่
    pub cost: f32,
}

pub struct Paper {
    /// กว้างและสูงรวมขอบกันล้นรอบกระดาษ
    w: usize,
    h: usize,
    pad: usize,
    tile_w: usize,
    tile_h: usize,
    /// หมึกที่ลงไปแล้ว
    ink: Vec<f32>,
    /// ผลดีของหมึกที่จุดนี้ ผลเสียคิดสดจากหมึกกับเส้น เก็บไว้ด้วยแล้วกินแรมเพิ่มอีกสองแผ่น
    push: Vec<f32>,
    rest: Vec<f32>,
    /// ส่วนที่ยังขาด เบลอสองรอบ
    haze: Vec<f32>,
    /// ตรงนี้เป็นเส้นหรือพื้นเรียบ พื้นเรียบไม่ต้องสนว่าหมึกลงตรงจุดไหน ขอแค่เข้มเท่ากัน
    sharp: Vec<f32>,
    /// น้ำหนักของความต่างแบบเบลอ
    soft: f32,
    kernel: Vec<f32>,
    packs: Vec<Vec<Pack>>,
    spread: Vec<f32>,
}

impl Paper {
    /// `want` คือความเข้มที่อยากได้ของทั้งแผ่น กว้าง `paper_w` · `tone` 0 เน้นเส้น 1 เน้นแสงเงา
    pub fn new(font: &Font, want: impl AsRef<[f32]>, (paper_w, paper_h): (usize, usize), tone: f32) -> Self {
        let kernel = gauss(SIGMA * std::f32::consts::SQRT_2);
        let pad = kernel.len() / 2 + 1;
        let (w, h) = (paper_w + pad * 2, paper_h + pad * 2);
        let mut rest = vec![0.0; w * h];
        for (y, row) in want.as_ref().chunks_exact(paper_w).enumerate() {
            let from = (y + pad) * w + pad;
            rest[from..from + paper_w].copy_from_slice(row);
        }
        drop(want); // กระดาษตัวจิ๋วแผ่นละหลายสิบล้านจุด ของที่ลอกมาแล้วต้องคืนแรมก่อนขั้นถัดไป
        let hard = 1.0 - tone * 0.9;
        let mut sharp = focus(&rest, w, h);
        sharp.iter_mut().for_each(|v| *v *= hard);
        let haze = blur(&rest, w, h, SIGMA * std::f32::consts::SQRT_2);
        let mut paper = Self {
            ink: vec![0.0; w * h],
            push: vec![0.0; w * h],
            haze,
            rest,
            sharp,
            soft: 0.25 + tone,
            kernel,
            packs: font.glyphs.iter().map(|g| packs(g, font.row, w)).collect(),
            spread: font.glyphs.iter().map(|g| spread(g, font.tile_w, font.tile_h)).collect(),
            w,
            h,
            pad,
            tile_w: font.tile_w,
            tile_h: font.tile_h,
        };
        paper.refresh(0, w * h);
        paper
    }

    /// คิดค่าที่ใช้ให้คะแนนใหม่ ตั้งแต่จุดที่ `from` ไป `count` จุด
    fn refresh(&mut self, from: usize, count: usize) {
        let span = from..from + count;
        let gap = self.rest[span.clone()].iter().zip(&self.haze[span.clone()]).zip(&self.sharp[span.clone()]);
        for ((push, ink), ((rest, haze), sharp)) in self.push[span.clone()].iter_mut().zip(&self.ink[span]).zip(gap) {
            *push = 2.0 * (1.0 - ink) * (sharp * rest + self.soft * haze);
        }
    }

    /// วาดเสร็จแล้ว คืนแรมของทุกแผ่น
    pub fn clear(&mut self) {
        for map in [&mut self.ink, &mut self.push, &mut self.rest, &mut self.haze, &mut self.sharp] {
            *map = Vec::new();
        }
    }

    /// ผลของการพิมพ์ตัว `g` โดยมุมซ้ายบนอยู่ที่ x y
    pub fn press(&self, x: usize, y: usize, g: usize) -> Press {
        let from = (y + self.pad) * self.w + x + self.pad;
        let mut sum = [[0.0_f32; 4]; 3];
        for p in &self.packs[g] {
            // ตัวอักษรอยู่ในกระดาษเสมอ และขอบกันล้นกว้างกว่าหนึ่งชุด จึงไม่มีชุดไหนตกขอบ
            let four =
                |map: &[f32]| map.get(from + p.at..).and_then(|m| m.first_chunk::<4>()).copied().unwrap_or_default();
            let (push, sharp, ink) = (four(&self.push), four(&self.sharp), four(&self.ink));
            let room = ink.map(|v| 1.0 - v);
            for k in 0..4 {
                sum[0][k] += p.ink[k] * push[k];
                sum[1][k] += p.ink[k] * p.ink[k] * (sharp[k] * room[k] * room[k]);
                sum[2][k] += p.ink[k] * room[k];
            }
        }
        let [push, cost, fresh] = sum.map(|s| s.iter().sum::<f32>());
        Press { push, cost: cost + self.soft * self.spread[g] * fresh * fresh }
    }

    /// บริเวณสองช่องตัวอักษรจากตรงนี้ยังขาดหมึกอยู่ไหม ที่ขาวอยู่แล้วไม่ต้องเสียเวลาคิด
    pub fn wants(&self, x: usize, y: usize) -> bool {
        (0..self.tile_h * 2).step_by(2).any(|row| {
            let from = (y + row + self.pad).min(self.h - 1) * self.w + x + self.pad;
            let to = (from + self.tile_w * 2).min(self.haze.len());
            self.haze[from..to].iter().zip(&self.rest[from..to]).any(|(a, b)| *a > 0.012 || *b > 0.2)
        })
    }

    /// ลงหมึกของตัวนี้ที่ x y ด้วยน้ำหนักมือ `force`
    pub fn ink(&mut self, glyph: &Glyph, (x, y): (usize, usize), force: f32) {
        let (px, py) = (x + self.pad, y + self.pad);
        let mut added = vec![0.0_f32; self.tile_w * self.tile_h];
        for d in &glyph.dots {
            let at = (py + usize::from(d.dy)) * self.w + px + usize::from(d.dx);
            let more = d.ink * force * (1.0 - self.ink[at]);
            self.ink[at] += more;
            self.rest[at] -= more;
            added[usize::from(d.dy) * self.tile_w + usize::from(d.dx)] = more;
        }
        self.settle(&added, px, py);
    }

    /// หักหมึกที่เพิ่งลงออกจากส่วนที่ยังขาดแบบเบลอ
    fn settle(&mut self, added: &[f32], px: usize, py: usize) {
        let r = self.kernel.len() / 2;
        let wide = self.tile_w + r * 2;
        let mut mid = vec![0.0_f32; wide * self.tile_h];
        for (row, out) in added.chunks_exact(self.tile_w).zip(mid.chunks_exact_mut(wide)) {
            for (x, v) in row.iter().enumerate().filter(|(_, v)| **v > 0.0) {
                for (o, k) in out[x..].iter_mut().zip(&self.kernel) {
                    *o += v * k;
                }
            }
        }
        // ขอบกันล้นกว้างกว่ารัศมีเบลอ ทุกแถวจึงอยู่ในแผ่นเสมอ
        for (y, row) in mid.chunks_exact(wide).enumerate() {
            for (k, weight) in self.kernel.iter().enumerate() {
                let from = (py + y + k - r) * self.w + px - r;
                for (o, v) in self.haze[from..from + wide].iter_mut().zip(row) {
                    *o -= v * weight;
                }
            }
        }
        for y in py - r..py + self.tile_h + r {
            self.refresh(y * self.w + px - r, wide);
        }
    }
}

/// หมึกของตัวอักษรชุดละสี่จุด `row` คือหนึ่งแถวมีกี่ชุด `w` คือกระดาษกว้างกี่จุด
fn packs(g: &Glyph, row: usize, w: usize) -> Vec<Pack> {
    let some = g.tile.iter().enumerate().filter(|(_, ink)| **ink != [0.0; 4]);
    some.map(|(i, ink)| Pack { at: i / row * w + i % row * 4, ink: *ink }).collect()
}

/// แผนที่ว่าตรงไหนมีเส้น 0.04 คือพื้นเรียบ 1 คือขอบชัด
fn focus(want: &[f32], w: usize, h: usize) -> Vec<f32> {
    let mut edge = blur(want, w, h, 1.6);
    edge.iter_mut().zip(want).for_each(|(b, a)| *b = (a - *b).abs());
    let mut line = blur(&edge, w, h, 1.6);
    line.iter_mut().for_each(|v| *v = (*v * 14.0).clamp(0.04, 1.0));
    line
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
