//! วัดว่าภาพที่พิมพ์เหมือนรูปแค่ไหน ด้วยคะแนนโครงภาพมาตรฐาน (SSIM)
//!
//! ย่อภาพลงให้หนึ่งตัวอักษรเหลือสองจุดก่อนเทียบ เหมือนถอยออกมาดูจากไกล ไม่งั้นลายของตัวอักษรเองจะนับเป็นความผิด

use crate::{
    artist::{Strike, force},
    font::Font,
    photo::{Area, blur},
};

/// หน้าต่างที่ใช้เทียบ และขยับทีละกี่จุด
const WINDOW: usize = 8;
const STRIDE: usize = 4;

/// กระดาษที่จะเอาไปวัด
#[derive(Clone, Copy, Debug)]
pub struct Page<'a> {
    pub want: &'a [f32],
    pub w: usize,
    pub h: usize,
    /// วัดเฉพาะตรงที่มีรูป ขอบขาวเหมือนอยู่แล้วจึงไม่นับ
    pub area: Area,
}

/// รูปที่อยากได้ ย่อไว้พร้อมเทียบ เก็บแผ่นเล็กแผ่นเดียว ไม่ต้องถือรูปเต็มไว้ตลอดการวาด
pub struct Mark {
    want: Vec<f32>,
    w: usize,
    h: usize,
    area: Area,
    step: usize,
    gw: usize,
    gh: usize,
}

impl Mark {
    pub fn new(page: Page, font: &Font) -> Self {
        let step = ((font.cell / 2.0).round() as usize).max(1);
        let Page { want, w, h, area } = page;
        let (gw, gh) = (area.w.div_ceil(step), area.h.div_ceil(step));
        let mut mark = Self { want: Vec::new(), w, h, area, step, gw, gh };
        mark.want = mark.far(want);
        mark
    }

    /// ความเหมือนเมื่อพิมพ์ไปแล้ว `marks` ครั้ง 1 คือเหมือนทุกอย่าง `marks` ต้องเรียงจากน้อยไปมาก
    pub fn curve(&self, font: &Font, strikes: &[Strike], marks: &[u32]) -> Vec<f32> {
        let mut ink = vec![0.0_f32; self.w * self.h];
        let mut at = 0;
        marks
            .iter()
            .map(|mark| {
                let to = (*mark as usize).clamp(at, strikes.len());
                for s in &strikes[at..to] {
                    stamp(&mut ink, (self.w, self.h), font, *s);
                }
                at = to;
                ssim(&self.want, &self.far(&ink), self.gw, self.gh)
            })
            .collect()
    }

    /// ภาพที่เห็นจากไกล หนึ่งตัวอักษรเหลือสองจุด
    fn far(&self, map: &[f32]) -> Vec<f32> {
        let (a, step) = (self.area, self.step);
        let mut out = vec![0.0; self.gw * self.gh];
        for (i, o) in out.iter_mut().enumerate() {
            let (x0, y0) = (i % self.gw * step, i / self.gw * step);
            let (x1, y1) = ((x0 + step).min(a.w), (y0 + step).min(a.h));
            for y in y0..y1 {
                let from = (a.y + y) * self.w + a.x;
                *o += map[from + x0..from + x1].iter().sum::<f32>();
            }
            *o /= ((x1 - x0) * (y1 - y0)) as f32;
        }
        blur(&out, self.gw, self.gh, 1.0)
    }
}

fn stamp(ink: &mut [f32], (w, h): (usize, usize), font: &Font, s: Strike) {
    for d in &font.glyphs[usize::from(s.glyph)].dots {
        let (x, y) = (usize::from(s.x) + usize::from(d.dx), usize::from(s.y) + usize::from(d.dy));
        if x < w && y < h {
            let p = &mut ink[y * w + x];
            *p += d.ink * force(s.force) * (1.0 - *p);
        }
    }
}

fn ssim(a: &[f32], b: &[f32], w: usize, h: usize) -> f32 {
    const C1: f32 = 0.0001;
    const C2: f32 = 0.0009;
    let (ww, wh) = (WINDOW.min(w), WINDOW.min(h));
    let n = (ww * wh) as f32;
    let (mut sum, mut count) = (0.0, 0.0);
    for y0 in (0..=h - wh).step_by(STRIDE) {
        for x0 in (0..=w - ww).step_by(STRIDE) {
            let mut s = [0.0_f32; 5];
            for y in y0..y0 + wh {
                let row = y * w + x0..y * w + x0 + ww;
                for (p, q) in a[row.clone()].iter().zip(&b[row]) {
                    for (t, v) in s.iter_mut().zip([*p, *q, p * p, q * q, p * q]) {
                        *t += v;
                    }
                }
            }
            let [ma, mb, aa, bb, ab] = s.map(|v| v / n);
            let (va, vb, both) = ((aa - ma * ma).max(0.0), (bb - mb * mb).max(0.0), ab - ma * mb);
            sum += (2.0 * ma * mb + C1) * (2.0 * both + C2) / ((ma * ma + mb * mb + C1) * (va + vb + C2));
            count += 1.0;
        }
    }
    (sum / count).clamp(0.0, 1.0)
}
