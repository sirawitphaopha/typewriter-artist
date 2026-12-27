//! แปลงสีเป็นขาวดำแบบดูความต่างสี
//!
//! สูตรมาตรฐานใช้ส่วนผสมแดง เขียว น้ำเงินตายตัว สีที่ต่างกันแต่สว่างเท่ากันจึงกลืนเป็นเทาเดียวกัน
//! ตรงนี้ดูคู่สีในรูปหลายพันคู่ แล้วหาส่วนผสมที่ทำให้คู่ที่ตาเห็นว่าต่างกันมาก กลายเป็นเทาที่ต่างกันมาก

use crate::{photo::Area, rng::Rng};

/// ส่วนผสมมาตรฐานที่ใช้กับรูปขาวดำ และใช้เมื่อปิดการดูความต่างสี
pub const LUMA: [f32; 3] = [0.299, 0.587, 0.114];
/// ย่อรูปเหลือกี่ช่องต่อด้านก่อนดูคู่สี
const GRID: usize = 56;
/// ลองส่วนผสมห่างกันทีละหนึ่งส่วนกี่
const STEPS: usize = 20;
/// ดึงเข้าหาส่วนผสมมาตรฐานเล็กน้อย รูปที่แทบไม่มีสีจะได้ไม่เพี้ยนไปสุดทาง
const PULL: f32 = 0.004;
/// เลื่อนแถบสีสุดทางแล้วสีนั้นขยับแรงแค่ไหน ฉากน้ำเงินเข้มเกือบดำต้องจางได้ถึงเทาอ่อน
const PUSH: f32 = 2.6;
/// สีจางกว่านี้ขยับไม่ถึงครึ่งของสีจัด
const FAINT: f32 = 0.14;
/// ต่างกันไม่เกินนี้ถือว่าเป็นพื้นเดียวกัน เกลี่ยให้เรียบได้
const SAME: f32 = 0.12;

#[derive(Clone, Copy, Debug)]
pub struct Tint {
    /// ดูความต่างสีแรงแค่ไหน 0 คือใช้ส่วนผสมมาตรฐาน 1 คือเต็มที่
    pub split: f32,
    /// ให้สีแดง เขียว น้ำเงินสว่างขึ้นหรือเข้มลง ช่วง 0 ถึง 1 ค่ากลางคือ 0.5
    pub lean: [f32; 3],
}

impl Tint {
    pub const OFF: Self = Self { split: 0.0, lean: [0.5; 3] };
}

/// สองจุดในรูปที่เอามาเทียบกัน
struct Pair {
    /// ต่างกันเท่าไหร่ในแต่ละสี
    d: [f32; 3],
    /// ตาเห็นว่าต่างกันเท่าไหร่ 0 ถึง 1
    seen: f32,
    /// สว่างกว่ากันทั้งสามสี ลำดับมืดสว่างจึงห้ามสลับ
    fixed: bool,
}

/// วิธีแปลงสีของรูปหนึ่งรูป
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Blend {
    /// ส่วนผสมแดง เขียว น้ำเงิน รวมกันได้ 1 เสมอ สีเทาจึงได้เทาเดิม
    pub by: [f32; 3],
    /// สีนั้นสว่างขึ้นหรือเข้มลงเท่าไหร่เมื่อเป็นสีนั้นล้วน
    pub push: [f32; 3],
}

impl Blend {
    fn plain(&self, c: [f32; 3]) -> f32 {
        c.iter().zip(self.by).map(|(v, by)| v * by).sum()
    }

    /// สว่างขึ้นหรือเข้มลงเท่าไหร่จากสีของจุดนี้ เทียบแต่ละสีกับอีกสองสีในจุดเดียวกัน ดำ เทา ขาวได้ศูนย์
    /// สีที่จางจนเกือบเทาขยับน้อยเป็นพิเศษ ผมดำที่มีเงาสีของฉากจึงไม่จางตามฉาก
    fn shift(&self, c: [f32; 3]) -> f32 {
        let own = |i: usize| (c[i] - (c[(i + 1) % 3] + c[(i + 2) % 3]) / 2.0).max(0.0);
        (0..3).map(|i| own(i) * own(i) / (own(i) + FAINT) * self.push[i]).sum()
    }
}

/// สีของทุกจุดในส่วนของรูป 0 ถึง 1
fn spots(rgba: &[u8], w: usize, a: Area) -> impl Iterator<Item = [f32; 3]> {
    (a.y..a.y + a.h).flat_map(move |y| {
        let row = &rgba[(y * w + a.x) * 4..(y * w + a.x + a.w) * 4];
        row.as_chunks::<4>().0.iter().map(|p| [p[0], p[1], p[2]].map(|v| f32::from(v) / 255.0))
    })
}

/// ความสว่างของทุกจุดในส่วนของรูป 0 ถึง 1 ยังไม่รวมแถบสีที่คนเลื่อน
pub fn grey(rgba: &[u8], w: usize, a: Area, blend: &Blend) -> Vec<f32> {
    spots(rgba, w, a).map(|c| blend.plain(c).clamp(0.0, 1.0)).collect()
}

/// แถบสีที่คนเลื่อนทำให้แต่ละจุดสว่างขึ้นหรือเข้มลงเท่าไหร่ ไม่ได้เลื่อนเลยได้ `None`
/// แยกจาก [`grey`] เพราะต้องบวกหลังยืดช่วงมืดสว่าง ไม่งั้นฉากที่มืดสุดในรูปจะถูกยืดกลับไปดำเหมือนเดิม
pub fn shift(rgba: &[u8], w: usize, a: Area, blend: &Blend) -> Option<Vec<f32>> {
    (blend.push != [0.0; 3]).then(|| calm(spots(rgba, w, a).map(|c| blend.shift(c)).collect(), a.w, a.h))
}

/// เกลี่ยรอยต่างเล็ก ๆ ให้เรียบ แต่ไม่ข้ามขอบที่ต่างกันมาก รูป JPEG เก็บสีเป็นตารางหยาบ เร่งสีแล้วตารางจะโผล่
fn calm(v: Vec<f32>, w: usize, h: usize) -> Vec<f32> {
    let r = (w.min(h) / 36).max(2);
    let pass = |src: &[f32], long: usize, step: usize, at: &dyn Fn(usize) -> (usize, usize)| -> Vec<f32> {
        (0..src.len())
            .map(|i| {
                let (from, along) = at(i);
                let (mut sum, mut all) = (0.0, 0.0);
                for k in along.saturating_sub(r)..(along + r + 1).min(long) {
                    let near = src[from + k * step];
                    let far = (near - src[i]) / SAME;
                    let weight = 1.0 / (1.0 + far * far * far * far);
                    sum += near * weight;
                    all += weight;
                }
                sum / all
            })
            .collect()
    };
    let mut v = v;
    for _ in 0..2 {
        v = pass(&v, w, 1, &|i| (i / w * w, i % w));
        v = pass(&v, h, w, &|i| (i % w, i / w));
    }
    v
}

/// วิธีแปลงสีของรูปนี้ ส่วนของรูปอยู่ในกระดาษแล้ว ผู้เรียกตรวจมาก่อน
pub fn mix(rgba: &[u8], w: usize, area: Area, tint: Tint) -> Blend {
    let split = tint.split.clamp(0.0, 1.0);
    let found = if split > 0.0 { best(&pairs(&shrink(rgba, w, area))) } else { LUMA };
    Blend {
        by: std::array::from_fn(|i| LUMA[i] + (found[i] - LUMA[i]) * split),
        push: tint.lean.map(|v| (v.clamp(0.0, 1.0) - 0.5) * 2.0 * PUSH),
    }
}

/// รูปเล็กที่แต่ละช่องเป็นสีเฉลี่ย ค่า 0 ถึง 1
fn shrink(rgba: &[u8], w: usize, a: Area) -> (Vec<[f32; 3]>, usize, usize) {
    let (gw, gh) = (a.w.min(GRID), a.h.min(GRID));
    let mut out = Vec::with_capacity(gw * gh);
    for gy in 0..gh {
        for gx in 0..gw {
            let (x0, x1) = (gx * a.w / gw, (gx + 1) * a.w / gw);
            let (y0, y1) = (gy * a.h / gh, (gy + 1) * a.h / gh);
            let mut sum = [0.0_f32; 3];
            for y in y0..y1 {
                let from = ((a.y + y) * w + a.x) * 4;
                for px in rgba[from + x0 * 4..from + x1 * 4].as_chunks::<4>().0 {
                    for (s, v) in sum.iter_mut().zip(px) {
                        *s += f32::from(*v);
                    }
                }
            }
            let n = ((x1 - x0) * (y1 - y0)) as f32 * 255.0;
            out.push(sum.map(|s| s / n));
        }
    }
    (out, gw, gh)
}

/// จับคู่ทุกช่องกับช่องใกล้ ๆ และช่องที่สุ่มมาจากทั้งรูป
fn pairs((cells, gw, gh): &(Vec<[f32; 3]>, usize, usize)) -> Vec<Pair> {
    let labs: Vec<[f32; 3]> = cells.iter().map(|c| lab(*c)).collect();
    let mut rng = Rng::new(1);
    let mut out = Vec::with_capacity(cells.len() * 4);
    for i in 0..cells.len() {
        let (x, y) = (i % gw, i / gw);
        let near = [(x + 2 < *gw).then_some(i + 2), (y + 2 < *gh).then_some(i + 2 * gw)];
        let far = [Some(rng.below(cells.len())), Some(rng.below(cells.len()))];
        for j in near.into_iter().chain(far).flatten() {
            let d: [f32; 3] = std::array::from_fn(|k| cells[i][k] - cells[j][k]);
            let seen = labs[i].iter().zip(&labs[j]).map(|(a, b)| (a - b) * (a - b)).sum::<f32>().sqrt() / 100.0;
            if seen > 0.04 {
                let fixed = d.iter().all(|v| *v >= 0.0) || d.iter().all(|v| *v <= 0.0);
                out.push(Pair { d, seen: seen.min(1.0), fixed });
            }
        }
    }
    out
}

/// ส่วนผสมที่ความต่างของเทาใกล้ความต่างที่ตาเห็นที่สุด
fn best(pairs: &[Pair]) -> [f32; 3] {
    let miss = |w: [f32; 3]| {
        let sum: f32 = pairs
            .iter()
            .map(|p| {
                let d = p.d[0] * w[0] + p.d[1] * w[1] + p.d[2] * w[2];
                let base = p.d[0] * LUMA[0] + p.d[1] * LUMA[1] + p.d[2] * LUMA[2];
                let d = if p.fixed && d * base < 0.0 { -d.abs() } else { d.abs() };
                (d - p.seen) * (d - p.seen)
            })
            .sum();
        let off: f32 = w.iter().zip(LUMA).map(|(a, b)| (a - b) * (a - b)).sum();
        sum / pairs.len().max(1) as f32 + off * PULL
    };
    // รูปขาวดำทุกส่วนผสมได้เท่ากันหมด ต้องดีกว่าจริงถึงจะเปลี่ยน
    let mut top = (miss(LUMA) - 1e-5, LUMA);
    for r in 0..=STEPS {
        for g in 0..=STEPS - r {
            let w = [r, g, STEPS - r - g].map(|v| v as f32 / STEPS as f32);
            let m = miss(w);
            if m < top.0 {
                top = (m, w);
            }
        }
    }
    top.1
}

/// สีแบบ CIELAB ระยะห่างระหว่างสองสีใกล้เคียงกับที่ตาเห็นว่าต่างกัน
fn lab(c: [f32; 3]) -> [f32; 3] {
    let [r, g, b] = c.map(|v| if v <= 0.04045 { v / 12.92 } else { ((v + 0.055) / 1.055).powf(2.4) });
    let f = |v: f32| if v > 0.008_856 { v.cbrt() } else { 7.787 * v + 16.0 / 116.0 };
    let x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505);
    let y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
    let z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
    [116.0 * y - 16.0, 500.0 * (x - y), 200.0 * (y - z)]
}
