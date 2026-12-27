//! แปลงรูปถ่ายเป็นแผนที่ความเข้มที่พิมพ์ดีดควรวาด 0 คือกระดาษเปล่า 1 คือดำสนิท

use crate::tint::{Tint, grey, mix, shift};

/// ค่าที่ปรับหน้าตารูปก่อนวาด ทุกช่องอยู่ในช่วง 0 ถึง 1 ค่ากลางคือ 0.5
#[derive(Clone, Copy, Debug)]
pub struct Look {
    pub bright: f32,
    pub contrast: f32,
    /// เน้นเส้นขอบ 0 คือไม่เน้น
    pub edges: f32,
    /// ดึงแสงเงาที่ซ่อนอยู่ในส่วนมืดกับส่วนสว่างออกมา
    pub local: f32,
    /// เข้มได้มากที่สุดเท่าไหร่ ต่ำลงแล้วส่วนมืดยังเห็นเป็นตัวอักษร
    pub depth: f32,
    /// ส่วนมืด ส่วนกลาง และส่วนสว่าง แยกปรับทีละช่วง มากกว่า 0.5 คือสว่างขึ้น น้อยกว่าคือเข้มขึ้น
    pub tones: [f32; 3],
}

impl Look {
    /// ความเข้มมากที่สุดที่พิมพ์ได้ ต่ำสุดก็ยังต้องเข้มพอให้มีอะไรพิมพ์
    pub fn deepest(self) -> f32 {
        0.35 + 0.65 * self.depth.clamp(0.0, 1.0)
    }
}

/// ปรับทีละช่วงความสว่าง ช่วงข้าง ๆ ขยับตามเล็กน้อย ของที่มืดกว่ายังมืดกว่าเสมอ
fn bend(v: f32, tones: [f32; 3]) -> f32 {
    let [dark, mid, light] = tones.map(|t| t.clamp(0.0, 1.0) * 2.0 - 1.0);
    let v = (v + 0.45 * dark * (1.0 - v) * (1.0 - v)).clamp(0.0, 1.0);
    let v = (v + 0.8 * mid * v * (1.0 - v)).clamp(0.0, 1.0);
    (v + 0.45 * light * v * v).clamp(0.0, 1.0)
}

/// แปรงที่ระบายเอง 128 คือไม่แตะ มากกว่าคือสว่างขึ้นจนถึงกระดาษเปล่า น้อยกว่าคือเข้มขึ้นจนถึงเข้มสุด ว่างคือไม่ได้ระบาย
pub fn brush(want: &mut [f32], paint: &[u8], deepest: f32) -> Result<(), String> {
    if paint.is_empty() {
        return Ok(());
    }
    if paint.len() != want.len() {
        return Err("รอยแปรงขนาดไม่ตรงกับกระดาษ".into());
    }
    for (v, p) in want.iter_mut().zip(paint) {
        let more = (f32::from(*p) - 128.0) / 127.0;
        *v = if more >= 0.0 { *v * (1.0 - more.min(1.0)) } else { *v + (deepest - *v) * (-more).min(1.0) };
    }
    Ok(())
}

/// ส่วนของกระดาษที่มีรูปอยู่ นอกนั้นเป็นขอบขาว
#[derive(Clone, Copy, Debug)]
pub struct Area {
    pub x: usize,
    pub y: usize,
    pub w: usize,
    pub h: usize,
}

pub fn blur(src: &[f32], w: usize, h: usize, sigma: f32) -> Vec<f32> {
    let kernel = gauss(sigma);
    let r = kernel.len() / 2;
    let mut mid = vec![0.0; src.len()];
    for (row, out) in src.chunks_exact(w).zip(mid.chunks_exact_mut(w)) {
        for (x, o) in out.iter_mut().enumerate() {
            *o = kernel.iter().enumerate().map(|(k, g)| g * row[(x + k).saturating_sub(r).min(w - 1)]).sum();
        }
    }
    let mut out = vec![0.0; src.len()];
    for (y, row) in out.chunks_exact_mut(w).enumerate() {
        for (k, g) in kernel.iter().enumerate() {
            let from = (y + k).saturating_sub(r).min(h - 1) * w;
            for (o, v) in row.iter_mut().zip(&mid[from..from + w]) {
                *o += g * v;
            }
        }
    }
    out
}

pub fn gauss(sigma: f32) -> Vec<f32> {
    let r = (sigma * 2.5).ceil() as i32;
    let raw: Vec<f32> = (-r..=r).map(|i| (-0.5 * (i as f32 / sigma).powi(2)).exp()).collect();
    let sum: f32 = raw.iter().sum();
    raw.iter().map(|v| v / sum).collect()
}

/// `rgba` ขนาด w × h ของทั้งแผ่นกระดาษ
pub fn darkness(rgba: &[u8], w: usize, h: usize, area: Area, look: Look, tint: Tint) -> Result<Vec<f32>, String> {
    if w == 0 || h == 0 || rgba.len() != w * h * 4 {
        return Err(format!("ขนาดรูปไม่ตรง ได้ {} ไบต์ กระดาษ {w} × {h}", rgba.len()));
    }
    if area.w == 0 || area.h == 0 || area.x + area.w > w || area.y + area.h > h {
        return Err("ตำแหน่งรูปอยู่นอกกระดาษ".into());
    }
    let blend = mix(rgba, w, area, tint);
    let light = grey(rgba, w, area, &blend);
    let (lo, hi) = range(&light);
    // รูปที่แทบไม่มีความต่าง ยืดได้ไม่เกินนี้ ขาวล้วนต้องยังขาว ดำล้วนต้องยังดำ
    let short = (0.3 - (hi - lo)).max(0.0);
    let lo = lo - short * lo / (lo + 1.0 - hi).max(1e-6);
    let span = (hi - lo).max(0.3);
    let mut level: Vec<f32> = light.iter().map(|v| ((v - lo) / span).clamp(0.0, 1.0)).collect();
    if let Some(shift) = shift(rgba, w, area, &blend) {
        level.iter_mut().zip(shift).for_each(|(v, s)| *v = (*v + s).clamp(0.0, 1.0));
    }
    let (soft, wide) = (blur(&level, area.w, area.h, 1.2), blur(&level, area.w, area.h, 9.0));
    let broad = blur(&level, area.w, area.h, (area.w.min(area.h) as f32 / 16.0).max(4.0));
    let gamma = 2.0_f32.powf((0.5 - look.bright.clamp(0.0, 1.0)) * 3.0);
    let gain = 2.0_f32.powf((look.contrast.clamp(0.0, 1.0) - 0.5) * 3.0);
    let local = look.local.clamp(0.0, 1.0);
    let depth = look.deepest();
    let edges = look.edges.clamp(0.0, 1.0);
    let mut out = vec![0.0; w * h];
    for y in 0..area.h {
        for x in 0..area.w {
            let i = y * area.w + x;
            // รายละเอียดเล็กเทียบกับรอบข้าง เส้นที่เข้มกว่ารอบข้างจะเข้มขึ้นอีก
            let detail = (level[i] - soft[i]) * 2.5 + (soft[i] - wide[i]) * 1.2;
            // ดึงแต่ละบริเวณเข้าหาค่ากลาง แล้วคืนความต่างในบริเวณนั้นให้ชัดขึ้น
            let near = level[i] - broad[i];
            // ขาวสนิทกับดำสนิทอยู่ที่เดิม
            let side = broad[i] - 0.5;
            let pull = 0.55 * local * (1.0 - (2.0 * side).powi(4));
            let even = 0.5 + side * (1.0 - pull) + near * (1.0 + 0.9 * local);
            let v = (even + detail * edges).clamp(0.0, 1.0).powf(gamma);
            let v = ((v - 0.5) * gain + 0.5).clamp(0.0, 1.0);
            out[(area.y + y) * w + area.x + x] = (1.0 - bend(v, look.tones)) * depth;
        }
    }
    Ok(out)
}

/// ช่วงมืดสุดกับสว่างสุดที่ใช้จริง ตัดปลายข้างละ 1%
fn range(light: &[f32]) -> (f32, f32) {
    let mut bins = [0_usize; 256];
    for v in light {
        bins[(v * 255.0) as usize & 255] += 1;
    }
    let cut = light.len() / 100;
    let edge = |it: &mut dyn Iterator<Item = usize>| {
        let mut seen = 0;
        for i in it {
            seen += bins[i];
            if seen > cut {
                return i as f32 / 255.0;
            }
        }
        0.0
    };
    (edge(&mut (0..256)), edge(&mut (0..256).rev()))
}
