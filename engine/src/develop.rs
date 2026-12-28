//! ปรับแสงเงาละเอียดแบบห้องมืด ทำงานบนรูปขาวดำก่อนส่งให้ตัววาด ไม่ได้ปรับอะไรเลยรูปต้องเหมือนเดิมทุกบิต

use crate::photo::Area;

/// สีที่แยกปรับได้ แดง ส้ม เหลือง เขียว ฟ้า น้ำเงิน ม่วง ชมพู แต่ละสีอยู่ที่กี่องศาบนวงล้อสี
const HUES: [f32; 8] = [0.0, 30.0, 60.0, 120.0, 180.0, 240.0, 275.0, 315.0];
/// เส้นโค้งแสงส่งมาเป็นความสูงกี่จุด ห่างเท่ากัน
pub const CURVE: usize = 65;
/// ค่าที่ปรับก่อนถึงเส้นโค้ง เจ็ดค่าทั่วไปกับแปดสี
const PLAIN: usize = 7 + HUES.len();
/// เลื่อนแถบสีสุดทางแล้วสีนั้นขยับแรงแค่ไหน ฉากเข้มเกือบดำต้องจางได้ถึงเทาอ่อน
const PUSH: f32 = 2.6;
/// สีจางกว่านี้ขยับไม่ถึงครึ่งของสีจัด ผมดำที่มีเงาสีของฉากจึงไม่จางตามฉาก
const FAINT: f32 = 0.14;

/// ทุกช่องอยู่ในช่วง -1 ถึง 1 ค่า 0 คือไม่แตะ
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Develop {
    /// ปลายสว่างของรูป มากขึ้นแล้วส่วนที่เกือบขาวกลายเป็นขาว
    pub white: f32,
    /// ปลายมืดของรูป มากขึ้นแล้วดำจางลง น้อยลงแล้วส่วนที่เกือบดำกลายเป็นดำ
    pub black: f32,
    /// ลายเล็ก เช่น ผิว ผ้า เส้นผม
    pub texture: f32,
    /// ความต่างของแสงเงาเป็นบริเวณ ไม่ทำให้มีแสงเรืองรอบขอบ
    pub clarity: f32,
    /// มากขึ้นแล้วเอาหมอกออก น้อยลงแล้วเติมหมอก
    pub dehaze: f32,
    /// ลดจุดรบกวน ใช้เฉพาะช่วง 0 ถึง 1
    pub smooth: f32,
    /// ขอบภาพ มากขึ้นแล้วจางเป็นกระดาษเปล่า น้อยลงแล้วมืด
    pub rim: f32,
    /// แต่ละสีสว่างขึ้นหรือเข้มลง เรียงตาม [`HUES`]
    pub mix: [f32; HUES.len()],
    /// เส้นโค้งแสง ไม่มีคือเส้นตรง
    pub curve: Option<[f32; CURVE]>,
}

impl Develop {
    pub const NONE: Self = Self {
        white: 0.0,
        black: 0.0,
        texture: 0.0,
        clarity: 0.0,
        dehaze: 0.0,
        smooth: 0.0,
        rim: 0.0,
        mix: [0.0; HUES.len()],
        curve: None,
    };

    /// อ่านจากค่าที่หน้าเว็บส่งมา ว่างคือไม่ได้ปรับ ไม่มีส่วนท้ายคือไม่ได้ดัดเส้นโค้ง
    pub fn read(raw: &[f32]) -> Result<Self, String> {
        if raw.is_empty() {
            return Ok(Self::NONE);
        }
        let bad = || format!("ค่าปรับแสงเงาไม่ครบ ได้ {} ค่า", raw.len());
        let (head, tail) = raw.split_first_chunk::<PLAIN>().ok_or_else(bad)?;
        let [white, black, texture, clarity, dehaze, smooth, rim, mix @ ..] = head.map(|v| v.clamp(-1.0, 1.0));
        let curve = if tail.is_empty() {
            None
        } else {
            Some(<[f32; CURVE]>::try_from(tail).map_err(|_| bad())?.map(|v| v.clamp(0.0, 1.0)))
        };
        Ok(Self { white, black, texture, clarity, dehaze, smooth: smooth.max(0.0), rim, mix, curve })
    }

    /// ปรับรูปขาวดำที่ยืดช่วงมืดสว่างแล้ว `rgba` คือรูปสีของทั้งแผ่น กว้าง `w`
    pub fn tune(&self, level: &mut [f32], rgba: &[u8], w: usize, a: Area) {
        let short = a.w.min(a.h);
        let calm = |v: &[f32], part: usize, eps: f32| even(v, a.w, a.h, (short / part).max(1), eps);
        if let Some(shift) = colours(rgba, w, a, &self.mix) {
            // รูป JPEG เก็บสีเป็นตารางหยาบ เร่งสีแล้วตารางจะโผล่ ต้องเกลี่ยก่อน
            let shift = calm(&shift, 50, 0.004);
            level.iter_mut().zip(shift).for_each(|(v, s)| *v = (*v + s).clamp(0.0, 1.0));
        }
        if self.dehaze != 0.0 {
            // หมอกทำให้สีที่มืดสุดของแต่ละบริเวณสว่างขึ้นพร้อมกันทั้งสามสี
            let least: Vec<f32> = spots(rgba, w, a).map(|[r, g, b]| r.min(g).min(b)).collect();
            let veil = calm(&least, 20, 0.01);
            for (v, veil) in level.iter_mut().zip(veil) {
                let veil = veil.clamp(0.0, 1.0);
                *v = if self.dehaze > 0.0 {
                    (1.0 - (1.0 - *v) / (1.0 - 0.85 * self.dehaze * veil)).max(0.0)
                } else {
                    *v - (1.0 - *v) * self.dehaze * (0.25 + 0.45 * veil)
                };
            }
        }
        if self.white != 0.0 || self.black != 0.0 {
            let (lo, hi) = (-0.25 * self.black, 1.0 - 0.25 * self.white);
            level.iter_mut().for_each(|v| *v = ((*v - lo) / (hi - lo)).clamp(0.0, 1.0));
        }
        if self.smooth > 0.0 {
            let flat = calm(level, 200, 0.006);
            level.iter_mut().zip(flat).for_each(|(v, f)| *v += (f - *v) * self.smooth);
        }
        for (much, part, eps) in [(self.texture, 150, 0.02), (self.clarity, 14, 0.005)] {
            if much == 0.0 {
                continue;
            }
            // เลื่อนซ้ายสุดเหลือลายไว้หนึ่งในสี่ ไม่งั้นภาพเป็นแผ่นสีเรียบ
            let gain = if much > 0.0 { much * 1.6 } else { much * 0.75 };
            let base = calm(level, part, eps);
            level.iter_mut().zip(base).for_each(|(v, b)| *v = (*v + (*v - b) * gain).clamp(0.0, 1.0));
        }
    }

    /// ขั้นสุดท้ายของแต่ละจุด เส้นโค้งแสงแล้วตามด้วยขอบภาพ
    pub fn finish(&self, v: f32, x: usize, y: usize, a: Area) -> f32 {
        let v = self.curve.as_ref().map_or(v, |line| bend(line, v));
        if self.rim == 0.0 {
            return v;
        }
        let off = |i: usize, n: usize| (i as f32 + 0.5) / n as f32 * 2.0 - 1.0;
        let far = off(x, a.w).hypot(off(y, a.h)) / std::f32::consts::SQRT_2;
        let k = ((far - 0.35) / 0.65).clamp(0.0, 1.0);
        let k = k * k * (3.0 - 2.0 * k);
        if self.rim > 0.0 { v + (1.0 - v) * k * self.rim } else { v * (1.0 + k * self.rim) }
    }
}

fn bend(line: &[f32; CURVE], v: f32) -> f32 {
    let at = v.clamp(0.0, 1.0) * (CURVE - 1) as f32;
    let i = (at as usize).min(CURVE - 2);
    line[i] + (line[i + 1] - line[i]) * (at - i as f32)
}

/// สีของทุกจุดในส่วนของรูป 0 ถึง 1
fn spots(rgba: &[u8], w: usize, a: Area) -> impl Iterator<Item = [f32; 3]> {
    (a.y..a.y + a.h).flat_map(move |y| {
        let row = &rgba[(y * w + a.x) * 4..(y * w + a.x + a.w) * 4];
        row.as_chunks::<4>().0.iter().map(|p| [p[0], p[1], p[2]].map(|v| f32::from(v) / 255.0))
    })
}

/// แถบแปดสีทำให้แต่ละจุดสว่างขึ้นหรือเข้มลงเท่าไหร่ ไม่ได้เลื่อนเลยได้ `None`
pub fn colours(rgba: &[u8], w: usize, a: Area, mix: &[f32; HUES.len()]) -> Option<Vec<f32>> {
    mix.iter().any(|v| *v != 0.0).then(|| spots(rgba, w, a).map(|c| lean(c, mix)).collect())
}

/// สีที่อยู่ระหว่างสองแถบขยับตามทั้งสองแถบ ดำ เทา ขาวไม่ขยับ
fn lean([r, g, b]: [f32; 3], mix: &[f32; HUES.len()]) -> f32 {
    let top = r.max(g).max(b);
    let strong = top - r.min(g).min(b);
    if strong <= 0.0 {
        return 0.0;
    }
    let turn = if top == r {
        ((g - b) / strong).rem_euclid(6.0)
    } else if top == g {
        (b - r) / strong + 2.0
    } else {
        (r - g) / strong + 4.0
    };
    let hue = turn * 60.0;
    let i = HUES.iter().rposition(|h| *h <= hue).unwrap_or(0);
    let next = HUES.get(i + 1).copied().unwrap_or(360.0);
    let part = ((hue - HUES[i]) / (next - HUES[i])).clamp(0.0, 1.0);
    let by = mix[i] * (1.0 - part) + mix[(i + 1) % HUES.len()] * part;
    by * PUSH * strong * strong / (strong + FAINT)
}

/// เกลี่ยให้เรียบแต่ไม่ข้ามขอบ (guided filter) `eps` คือต่างกันแค่ไหนถึงนับเป็นขอบ
/// ใช้เวลาเท่าเดิมไม่ว่ารัศมีกว้างแค่ไหน กระดาษที่ตัวจิ๋วสุดจึงไม่ช้า
fn even(v: &[f32], w: usize, h: usize, r: usize, eps: f32) -> Vec<f32> {
    let mut keep = mean(v.iter().map(|v| v * v).collect(), w, h, r);
    let mut base = mean(v.to_vec(), w, h, r);
    for (k, m) in keep.iter_mut().zip(&mut base) {
        let spread = (*k - *m * *m).max(0.0);
        *k = spread / (spread + eps);
        *m *= 1.0 - *k;
    }
    let keep = mean(keep, w, h, r);
    let mut out = mean(base, w, h, r);
    out.iter_mut().zip(keep).zip(v).for_each(|((o, k), v)| *o += k * v);
    out
}

/// ค่าเฉลี่ยในกรอบรอบแต่ละจุด ริมภาพเฉลี่ยเฉพาะส่วนที่มี เขียนทับแผ่นเดิม ไม่ต้องใช้แรมอีกแผ่น
fn mean(mut v: Vec<f32>, w: usize, h: usize, r: usize) -> Vec<f32> {
    let mut line = vec![0.0; w];
    for row in v.chunks_exact_mut(w) {
        line.copy_from_slice(row);
        let mut sum: f64 = line.iter().take(r).map(|v| f64::from(*v)).sum();
        for (x, o) in row.iter_mut().enumerate() {
            sum += line.get(x + r).map_or(0.0, |v| f64::from(*v));
            if x > r {
                sum -= f64::from(line[x - r - 1]);
            }
            *o = (sum / ((x + r + 1).min(w) - x.saturating_sub(r)) as f64) as f32;
        }
    }
    let mut sums = vec![0.0_f64; w];
    for row in v.chunks_exact(w).take(r) {
        sums.iter_mut().zip(row).for_each(|(s, v)| *s += f64::from(*v));
    }
    // แถวที่ถูกเขียนทับไปแล้วยังต้องใช้หักออก จำไว้เท่าที่กรอบยังมองเห็น
    let mut past = vec![0.0; w * (r + 1)];
    for y in 0..h {
        if let Some(row) = v.get((y + r) * w..(y + r + 1) * w) {
            sums.iter_mut().zip(row).for_each(|(s, v)| *s += f64::from(*v));
        }
        let slot = y % (r + 1) * w;
        let old = &mut past[slot..slot + w];
        if y > r {
            sums.iter_mut().zip(&*old).for_each(|(s, v)| *s -= f64::from(*v));
        }
        let row = &mut v[y * w..(y + 1) * w];
        old.copy_from_slice(row);
        let n = ((y + r + 1).min(h) - y.saturating_sub(r)) as f64;
        row.iter_mut().zip(&sums).for_each(|(o, s)| *o = (s / n) as f32);
    }
    v
}

#[cfg(test)]
mod tests {
    use super::mean;

    #[test]
    fn ค่าเฉลี่ยแบบทับแผ่นเดิมเท่าคิดทีละจุด() {
        for (w, h, r) in [(23, 17, 3), (9, 30, 12), (1, 5, 1), (6, 1, 2)] {
            let v: Vec<f32> = (0..w * h).map(|i| (i * 37 % 101) as f32 / 101.0).collect();
            let got = mean(v.clone(), w, h, r);
            for (i, got) in got.iter().enumerate() {
                let (x, y) = (i % w, i / w);
                let (xs, ys) = (x.saturating_sub(r)..(x + r + 1).min(w), y.saturating_sub(r)..(y + r + 1).min(h));
                let n = (xs.len() * ys.len()) as f32;
                let want = ys.flat_map(|y| xs.clone().map(move |x| y * w + x)).map(|i| v[i]).sum::<f32>() / n;
                assert!((got - want).abs() < 1e-5, "{w}x{h} r{r} จุด {i} {got} {want}");
            }
        }
    }
}
