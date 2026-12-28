//! ลองวาดบนเครื่องโดยไม่ผ่านหน้าเว็บ
//! draw <รูป rgba ดิบ> <กว้าง> <สูง> <ไฟล์ออก> [ชื่อ=ค่า ...]
//! ชื่อ limit tone edges variety contrast bright local depth dark mid high split hand light cap real

use std::time::Instant;
use typist::{artist::*, develop::Develop, font::Font, grid::Grid, keys::Keys, like::*, photo::*, tint::Tint};

const FONT: &[u8] = include_bytes!("../../src/fonts/CourierPrime.ttf");
const ZOOM: usize = 3;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let a: Vec<String> = std::env::args().collect();
    let num =
        |name: &str, d: f32| a.iter().find_map(|v| v.strip_prefix(name)?.strip_prefix('=')?.parse().ok()).unwrap_or(d);
    let (w, h): (usize, usize) = (a[2].parse()?, a[3].parse()?);
    let rgba = std::fs::read(&a[1])?;
    let look = Look {
        bright: num("bright", 0.5),
        contrast: num("contrast", 0.5),
        edges: num("edges", 0.5),
        local: num("local", 0.5),
        depth: num("depth", 0.7),
        tones: [num("dark", 0.5), num("mid", 0.5), num("high", 0.5)],
        develop: Develop::NONE,
    };
    let area = Area { x: 0, y: 0, w, h };
    let want = darkness(&rgba, w, h, area, look, Tint { split: num("split", 0.0), ..Tint::OFF })?;
    let light = num("light", 0.3);
    let hand = [Hand::Random, Hand::Fit(light), Hand::Two(light)][num("hand", 0.0) as usize];
    let real = num("real", 0.0);
    let grid = if real > 0.0 { Some(Grid::new(10, real)?) } else { None };
    let (tone, variety) = (num("tone", 0.6), num("variety", 0.5));
    let taste = Taste { tone, variety, limit: num("limit", 200_000.0) as usize, seed: 7, hand, grid };
    let keys = Keys::new(&(0..94).collect::<Vec<u8>>(), num("cap", 1.0))?;
    let clock = Instant::now();
    let mut artist = Artist::new(Font::load(FONT, None, 10.0)?, &want, (w, h), taste, keys)?;
    while artist.work(2000) {}
    println!("{} ครั้ง {:.2} วินาที", artist.strikes.len(), clock.elapsed().as_secs_f32());
    let n = artist.strikes.len() as u32;
    let marks: Vec<u32> = (0..=10).map(|k| n * k / 10).collect();
    let clock = Instant::now();
    let c = Mark::new(Page { want: &want, w, h, area }, artist.font()).curve(artist.font(), &artist.strikes, &marks);
    println!("เหมือน {c:.3?} วัด {:.2} วินาที", clock.elapsed().as_secs_f32());
    let mut used = [0_u32; 94];
    artist.strikes.iter().for_each(|s| used[usize::from(s.glyph)] += 1);
    used.sort_unstable();
    println!("ตัวที่ใช้มากสุดสองตัว {:.1}%", (used[93] + used[92]) as f32 * 100.0 / n as f32);

    let big = Font::load(FONT, None, 10.0 * ZOOM as f32)?;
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
