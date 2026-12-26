use crate::{artist::*, export::*, font::*, photo::*, plan::*};

const DATA: &[u8] = include_bytes!("../../src/fonts/CourierPrime.ttf");
const LOOK: Look = Look { bright: 0.5, contrast: 0.5, edges: 0.5, local: 0.5, depth: 0.8 };

fn font() -> Font {
    Font::load(DATA, 10.0).unwrap()
}

/// ซ้ายดำ ขวาขาว
fn half(w: usize, h: usize) -> Vec<f32> {
    (0..w * h).map(|i| if i % w < w / 2 { 0.8 } else { 0.0 }).collect()
}

fn draw(want: &[f32], w: usize, h: usize, seed: u32, limit: usize) -> Vec<Strike> {
    let taste = Taste { tone: 0.6, variety: 0.5, limit, seed };
    let mut a = Artist::new(font(), want, w, h, taste).unwrap();
    while a.work(500) {}
    a.strikes
}

#[test]
fn ฟอนต์มีครบ_94_ตัว_และทุกตัวมีหมึก() {
    let f = font();
    assert_eq!(f.glyphs.len(), 94);
    for g in &f.glyphs {
        assert!(g.mass > 0.5, "{} ไม่มีหมึก", g.ch);
        assert!(g.dots.iter().all(|d| usize::from(d.dx) < f.tile_w && usize::from(d.dy) < f.tile_h));
    }
    assert!(f.tile_w <= 32 && f.tile_h <= 32);
}

#[test]
fn ตัว_o_มีรูตรงกลาง() {
    let f = font();
    let g = f.glyphs.iter().find(|g| g.ch == 'o').unwrap();
    let (x0, x1) = (g.dots.iter().map(|d| d.dx).min().unwrap(), g.dots.iter().map(|d| d.dx).max().unwrap());
    let (y0, y1) = (g.dots.iter().map(|d| d.dy).min().unwrap(), g.dots.iter().map(|d| d.dy).max().unwrap());
    let mid = ((x0 + x1) / 2, (y0 + y1) / 2);
    assert!(!g.dots.iter().any(|d| (d.dx, d.dy) == mid && d.ink > 0.3));
}

#[test]
fn ไฟล์ฟอนต์เสียต้องบอก_ไม่ใช่ล้ม() {
    assert!(Font::load(&DATA[..100], 10.0).is_err());
    assert!(Font::load(DATA, 0.0).is_err());
    assert!(Font::load(DATA, f32::NAN).is_err());
}

#[test]
fn พิมพ์เฉพาะส่วนมืด() {
    let s = draw(&half(200, 200), 200, 200, 1, 5000);
    assert!(s.len() > 200, "พิมพ์แค่ {}", s.len());
    let stray = s.iter().filter(|s| s.x > 103).count();
    assert_eq!(stray, 0, "มีตัวอักษรหลุดไปในส่วนขาว");
}

#[test]
fn กระดาษขาวล้วนไม่พิมพ์อะไรเลย() {
    assert!(draw(&vec![0.0; 100 * 100], 100, 100, 1, 5000).is_empty());
}

#[test]
fn ทุกตัวอยู่ในกระดาษ_แม้มืดทั้งแผ่น() {
    let f = font();
    let s = draw(&vec![0.8; 95 * 83], 95, 83, 3, 5000);
    assert!(!s.is_empty());
    assert!(s.iter().all(|s| usize::from(s.x) + f.tile_w <= 95 && usize::from(s.y) + f.tile_h <= 83));
}

#[test]
fn ความเข้มเฉลี่ยใกล้ที่ขอ() {
    let f = font();
    for want in [0.2_f32, 0.5, 0.75] {
        let mut ink = vec![0.0_f32; 200 * 200];
        for s in draw(&vec![want; 200 * 200], 200, 200, 5, 20_000) {
            for d in &f.glyphs[usize::from(s.glyph)].dots {
                let p = &mut ink[(usize::from(s.y) + usize::from(d.dy)) * 200 + usize::from(s.x) + usize::from(d.dx)];
                *p += d.ink * force(s.force) * (1.0 - *p);
            }
        }
        let mid: Vec<f32> = (40..160).flat_map(|y| ink[y * 200 + 40..y * 200 + 160].to_vec()).collect();
        let got = mid.iter().sum::<f32>() / mid.len() as f32;
        assert!((got - want).abs() < 0.08, "ขอ {want} ได้ {got}");
    }
}

#[test]
fn seed_เดิมได้ภาพเดิม_seed_ใหม่ได้ภาพใหม่() {
    let want = half(150, 150);
    assert_eq!(draw(&want, 150, 150, 9, 3000), draw(&want, 150, 150, 9, 3000));
    assert_ne!(draw(&want, 150, 150, 9, 3000), draw(&want, 150, 150, 10, 3000));
}

#[test]
fn แบ่งงานเป็นช่วงแล้วได้เท่ารันรวดเดียว() {
    let want = half(150, 150);
    let taste = Taste { tone: 0.6, variety: 0.5, limit: 3000, seed: 4 };
    let run = |step| {
        let mut a = Artist::new(font(), &want, 150, 150, taste).unwrap();
        while a.work(step) {}
        a.strikes
    };
    assert_eq!(run(7), run(100_000));
}

#[test]
fn หยุดเมื่อครบเพดาน() {
    assert_eq!(draw(&half(200, 200), 200, 200, 1, 50).len(), 50);
    assert!(draw(&half(200, 200), 200, 200, 1, 0).is_empty());
}

#[test]
fn ขนาดไม่ตรงหรือเล็กเกินต้องบอก() {
    let taste = Taste { tone: 0.5, variety: 0.5, limit: 10, seed: 1 };
    assert!(Artist::new(font(), &[0.0; 10], 100, 100, taste).is_err());
    assert!(Artist::new(font(), &[0.0; 25], 5, 5, taste).is_err());
    let a = Area { x: 0, y: 0, w: 4, h: 4 };
    assert!(darkness(&[0; 10], 4, 4, a, LOOK).is_err());
    assert!(darkness(&[0; 64], 4, 4, Area { w: 5, ..a }, LOOK).is_err());
    assert!(darkness(&[0; 64], 4, 4, Area { w: 0, ..a }, LOOK).is_err());
}

#[test]
fn รูปสีเดียว_ขาวไม่พิมพ์_มืดพิมพ์เต็ม() {
    let area = Area { x: 0, y: 0, w: 100, h: 100 };
    let count = |v: u8| {
        let want = darkness(&[v; 100 * 100 * 4], 100, 100, area, LOOK).unwrap();
        draw(&want, 100, 100, 1, 5000).len()
    };
    assert_eq!(count(255), 0);
    assert_eq!(count(250), 0, "ขาวเกือบสนิทก็ต้องไม่มีจุดเปื้อน");
    assert!(count(0) > 200);
}

#[test]
fn แถบสุดด้านไหนก็ยังมีอะไรให้พิมพ์() {
    let rgba: Vec<u8> = (0..120 * 120).flat_map(|i| [(i % 120 * 2) as u8, 0, 0, 255]).collect();
    let area = Area { x: 0, y: 0, w: 120, h: 120 };
    for v in [0.0, 1.0] {
        let look = Look { bright: 0.55, contrast: v, edges: v, local: v, depth: v };
        let want = darkness(&rgba, 120, 120, area, look).unwrap();
        assert!(draw(&want, 120, 120, 1, 5000).len() > 50, "แถบสุดที่ {v}");
    }
}

#[test]
fn ขอบขาวรอบรูปไม่มีหมึก_และรูปสีเดียวไม่ล้ม() {
    let mut rgba = vec![0_u8; 60 * 60 * 4];
    rgba.iter_mut().skip(3).step_by(4).for_each(|v| *v = 255);
    let d = darkness(&rgba, 60, 60, Area { x: 20, y: 20, w: 20, h: 20 }, LOOK).unwrap();
    assert!(d.iter().all(|v| v.is_finite()));
    assert!(
        (0..60 * 60).filter(|i| !(20..40).contains(&(i % 60)) || !(20..40).contains(&(i / 60))).all(|i| d[i] == 0.0)
    );
}

fn pitch() -> Pitch {
    Pitch::new(10, 17).unwrap()
}

#[test]
fn ทุกครั้งถูกพิมพ์ครั้งเดียว_ทั้งสองแบบ() {
    let s = draw(&half(200, 200), 200, 200, 1, 3000);
    for way in [Way::TopDown, Way::MainFirst] {
        let mut ids = order(&s, pitch(), way);
        ids.sort_unstable();
        assert!(ids.iter().enumerate().all(|(i, v)| i == *v as usize) && ids.len() == s.len());
    }
}

#[test]
fn บนลงล่างไล่แถวไม่ย้อน_ส่วนหลักมาก่อนลงเข้ม() {
    let s = draw(&half(200, 200), 200, 200, 1, 3000);
    let rows: Vec<u16> = order(&s, pitch(), Way::TopDown).iter().map(|i| s[*i as usize].y / 17).collect();
    assert!(rows.is_sorted());
    let main = (s.len() as f32 * 0.3) as usize;
    let ids = order(&s, pitch(), Way::MainFirst);
    assert!(ids[..main].iter().all(|i| (*i as usize) < main));
    let setups: Vec<u32> = ids[..main].iter().map(|i| pitch().setup(s[*i as usize])).collect();
    assert!(setups.is_sorted(), "ต้องพิมพ์ทุกตัวของการจัดกระดาษรอบนั้นให้จบก่อนจัดใหม่");
}

fn sheet(paper: Option<&str>) -> Sheet {
    Sheet { w: 200, h: 200, mm_w: 50.8, mm_h: 50.8, ink: "#111111".into(), paper: paper.map(Into::into) }
}

#[test]
fn svg_มีครบทุกครั้ง_และพื้นโล่งไม่มีแผ่นกระดาษ() {
    let s = draw(&half(200, 200), 200, 200, 1, 500);
    let out = svg(&s, &font(), &sheet(Some("#ffffff"))).unwrap();
    assert_eq!(out.matches("<use ").count(), s.len());
    assert!(out.contains("<rect ") && out.ends_with("</svg>"));
    assert!(!svg(&s, &font(), &sheet(None)).unwrap().contains("<rect "));
}

#[test]
fn html_มีตัวอักษรครบทุกตัว_รวมที่พิมพ์ทับ() {
    let at = |x, glyph| Strike { x, y: 5, glyph, force: 200 };
    // & < และตัวที่ทับจุดเดิม
    let s = [at(3, 5), at(13, 27), at(3, 40), at(33, 41)];
    let out = html(&s, &font(), pitch(), &sheet(None), "f.ttf").unwrap();
    assert!(out.contains("top:5px;left:3px\">&amp;&lt; J</i>"), "{out}");
    assert!(out.contains("left:3px\">I</i>"));
    assert!(out.contains("background:transparent"));
}

#[test]
fn สีแปลกปลอมถูกปฏิเสธ() {
    let mut bad = sheet(None);
    bad.ink = "red\"/><script>".into();
    assert!(svg(&[], &font(), &bad).is_err());
    assert!(html(&[], &font(), pitch(), &sheet(Some("#12345")), "f").is_err());
    assert!(html(&[], &font(), pitch(), &sheet(None), "x\")").is_err());
    assert!(Pitch::new(0, 17).is_err());
}
