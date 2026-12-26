//! แปลงรูปถ่ายเป็นแผนที่ความเข้มที่พิมพ์ดีดควรวาด 0 คือกระดาษเปล่า 1 คือดำสนิท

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
pub fn darkness(rgba: &[u8], w: usize, h: usize, area: Area, look: Look) -> Result<Vec<f32>, String> {
    if w == 0 || h == 0 || rgba.len() != w * h * 4 {
        return Err(format!("ขนาดรูปไม่ตรง ได้ {} ไบต์ กระดาษ {w} × {h}", rgba.len()));
    }
    if area.w == 0 || area.h == 0 || area.x + area.w > w || area.y + area.h > h {
        return Err("ตำแหน่งรูปอยู่นอกกระดาษ".into());
    }
    let light = crop(rgba, w, area);
    let (lo, hi) = range(&light);
    // รูปที่แทบไม่มีความต่าง ยืดได้ไม่เกินนี้ ขาวล้วนต้องยังขาว ดำล้วนต้องยังดำ
    let short = (0.3 - (hi - lo)).max(0.0);
    let lo = lo - short * lo / (lo + 1.0 - hi).max(1e-6);
    let span = (hi - lo).max(0.3);
    let level: Vec<f32> = light.iter().map(|v| ((v - lo) / span).clamp(0.0, 1.0)).collect();
    let (soft, wide) = (blur(&level, area.w, area.h, 1.2), blur(&level, area.w, area.h, 9.0));
    let broad = blur(&level, area.w, area.h, (area.w.min(area.h) as f32 / 16.0).max(4.0));
    let gamma = 2.0_f32.powf((0.5 - look.bright.clamp(0.0, 1.0)) * 3.0);
    let gain = 2.0_f32.powf((look.contrast.clamp(0.0, 1.0) - 0.5) * 3.0);
    let local = look.local.clamp(0.0, 1.0);
    // ต่ำสุดก็ยังต้องเข้มพอให้มีอะไรพิมพ์
    let depth = 0.35 + 0.65 * look.depth.clamp(0.0, 1.0);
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
            out[(area.y + y) * w + area.x + x] = (1.0 - v) * depth;
        }
    }
    Ok(out)
}

fn crop(rgba: &[u8], w: usize, a: Area) -> Vec<f32> {
    let mut out = Vec::with_capacity(a.w * a.h);
    for y in a.y..a.y + a.h {
        for px in rgba[(y * w + a.x) * 4..(y * w + a.x + a.w) * 4].as_chunks::<4>().0 {
            out.push((0.299 * f32::from(px[0]) + 0.587 * f32::from(px[1]) + 0.114 * f32::from(px[2])) / 255.0);
        }
    }
    out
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
