//! ลองวาดบนเครื่องโดยไม่ผ่านหน้าเว็บ
//! draw <รูป rgba ดิบ> <กว้าง> <สูง> <ไฟล์ออก> <จำนวนครั้ง> [tone] [edges] [variety] [contrast] [bright] [local] [depth]

use std::time::Instant;
use typist::{artist::*, font::Font, photo::*};

const FONT: &[u8] = include_bytes!("../../src/fonts/CourierPrime.ttf");
const ZOOM: usize = 3;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let a: Vec<String> = std::env::args().collect();
    let num = |i: usize, d: f32| a.get(i).and_then(|v| v.parse().ok()).unwrap_or(d);
    let (w, h) = (num(2, 0.0) as usize, num(3, 0.0) as usize);
    let rgba = std::fs::read(&a[1])?;
    let look = Look {
        bright: num(10, 0.5),
        contrast: num(9, 0.55),
        edges: num(7, 0.5),
        local: num(11, 0.5),
        depth: num(12, 0.8),
    };
    let want = darkness(&rgba, w, h, Area { x: 0, y: 0, w, h }, look)?;
    let taste = Taste { tone: num(6, 0.6), variety: num(8, 0.4), limit: num(5, 30000.0) as usize, seed: 7 };
    let clock = Instant::now();
    let mut artist = Artist::new(Font::load(FONT, 10.0)?, &want, w, h, taste)?;
    while artist.work(2000) {}
    println!("{} ครั้ง {:.2} วินาที", artist.strikes.len(), clock.elapsed().as_secs_f32());

    let big = Font::load(FONT, 10.0 * ZOOM as f32)?;
    let (bw, bh) = (w * ZOOM, h * ZOOM);
    let mut ink = vec![0.0_f32; bw * (bh + 60)];
    for s in &artist.strikes {
        for d in &big.glyphs[usize::from(s.glyph)].dots {
            let x = usize::from(s.x) * ZOOM + usize::from(d.dx);
            let y = usize::from(s.y) * ZOOM + usize::from(d.dy);
            if x < bw {
                let p = &mut ink[y * bw + x];
                *p += d.ink * force(s.force) * (1.0 - *p);
            }
        }
    }
    let out: Vec<u8> = ink[..bw * bh].iter().map(|v| (255.0 - v * 235.0) as u8).collect();
    std::fs::write(&a[4], out)?;
    Ok(())
}
