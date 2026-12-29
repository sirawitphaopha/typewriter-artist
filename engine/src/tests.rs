use crate::{
    artist::*, develop::Develop, export::*, font::*, grid::Grid, keys::Keys, photo::*, plan::*, rng::Rng, tint::Tint,
};

const DATA: &[u8] = include_bytes!("../../src/fonts/CourierPrime.ttf");
const THAI_DATA: &[u8] = include_bytes!("../../src/fonts/thai/typist.ttf");
const LOOK: Look =
    Look { bright: 0.5, contrast: 0.5, edges: 0.5, local: 0.5, depth: 0.8, tones: [0.5; 3], develop: Develop::NONE };

fn font() -> Font {
    Font::load(DATA, None, 10.0).unwrap()
}

/// ซ้ายดำ ขวาขาว
fn half(w: usize, h: usize) -> Vec<f32> {
    (0..w * h).map(|i| if i % w < w / 2 { 0.8 } else { 0.0 }).collect()
}

/// ค่าของรุ่นแรก ของใหม่ปิดหมด
const TASTE: Taste = Taste { tone: 0.6, variety: 0.5, limit: 20_000, seed: 1, hand: Hand::Random, grid: None };

fn paint(want: &[f32], size: (usize, usize), taste: Taste, keys: Keys) -> Vec<Strike> {
    let mut a = Artist::new(font(), want, size, taste, keys).unwrap();
    while a.work(500) {}
    a.strikes
}

fn draw(want: &[f32], w: usize, h: usize, seed: u32, limit: usize) -> Vec<Strike> {
    paint(want, (w, h), Taste { limit, seed, ..TASTE }, Keys::all())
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
    assert!(Font::load(&DATA[..100], None, 10.0).is_err());
    assert!(Font::load(DATA, None, 0.0).is_err());
    assert!(Font::load(DATA, None, f32::NAN).is_err());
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
    let taste = Taste { limit: 3000, seed: 4, ..TASTE };
    let run = |step| {
        let mut a = Artist::new(font(), &want, (150, 150), taste, Keys::all()).unwrap();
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
    let bad = |n, size, taste| Artist::new(font(), vec![0.0; n], size, taste, Keys::all()).is_err();
    assert!(bad(10, (100, 100), TASTE));
    assert!(bad(25, (5, 5), TASTE));
    assert!(bad(10_000, (100, 100), Taste { hand: Hand::Fit(f32::NAN), ..TASTE }));
    let a = Area { x: 0, y: 0, w: 4, h: 4 };
    assert!(darkness([0; 10], 4, 4, a, LOOK, Tint::OFF).is_err());
    assert!(darkness([0; 64], 4, 4, Area { w: 5, ..a }, LOOK, Tint::OFF).is_err());
    assert!(darkness([0; 64], 4, 4, Area { w: 0, ..a }, LOOK, Tint::OFF).is_err());
}

#[test]
fn รูปสีเดียว_ขาวไม่พิมพ์_มืดพิมพ์เต็ม() {
    let area = Area { x: 0, y: 0, w: 100, h: 100 };
    let count = |v: u8| {
        let want = darkness([v; 100 * 100 * 4], 100, 100, area, LOOK, Tint::OFF).unwrap();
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
        let look =
            Look { bright: 0.55, contrast: v, edges: v, local: v, depth: v, tones: [0.5; 3], develop: Develop::NONE };
        let want = darkness(&rgba, 120, 120, area, look, Tint::OFF).unwrap();
        assert!(draw(&want, 120, 120, 1, 5000).len() > 50, "แถบสุดที่ {v}");
    }
}

#[test]
fn ขอบขาวรอบรูปไม่มีหมึก_และรูปสีเดียวไม่ล้ม() {
    let mut rgba = vec![0_u8; 60 * 60 * 4];
    rgba.iter_mut().skip(3).step_by(4).for_each(|v| *v = 255);
    let d = darkness(&rgba, 60, 60, Area { x: 20, y: 20, w: 20, h: 20 }, LOOK, Tint::OFF).unwrap();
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
fn svg_ใส่เฉพาะเส้นของตัวที่ใช้() {
    let at = |x, glyph| Strike { x, y: 5, glyph, force: 200 };
    let out = svg(&[at(0, 55), at(12, 7), at(24, 55)], &font(), &sheet(None)).unwrap();
    assert_eq!(out.matches("<path ").count(), 2);
    for id in ["g55", "g7"] {
        assert!(out.contains(&format!("<path id=\"{id}\"")) && out.contains(&format!("href=\"#{id}\"")), "ขาด {id}");
    }
}

#[test]
fn html_มีตัวอักษรครบทุกตัว_รวมที่พิมพ์ทับ() {
    let at = |x, glyph| Strike { x, y: 5, glyph, force: 200 };
    // & < และตัวที่ทับจุดเดิม
    let s = [at(3, 5), at(13, 27), at(3, 40), at(33, 41)];
    let out = html(&s, &font(), pitch(), &sheet(None), &["f.ttf".into()]).unwrap();
    assert!(out.contains("top:5px;left:3px\"><b class=f50>&amp;&lt; J</b></i>"), "{out}");
    assert!(out.contains("left:3px\"><b class=f50>I</b></i>"));
    assert!(out.contains("background:transparent"));
}

#[test]
fn สีแปลกปลอมถูกปฏิเสธ() {
    let mut bad = sheet(None);
    bad.ink = "red\"/><script>".into();
    assert!(svg(&[], &font(), &bad).is_err());
    assert!(html(&[], &font(), pitch(), &sheet(Some("#12345")), &["f".into()]).is_err());
    assert!(html(&[], &font(), pitch(), &sheet(None), &["x\")".into()]).is_err());
    assert!(Pitch::new(0, 17).is_err());
}

/// ลายนิ้วมือของรายการพิมพ์ทั้งชุด
fn print_of(s: &[Strike]) -> u64 {
    s.iter()
        .flat_map(|s| [s.x, s.y, u16::from(s.glyph), u16::from(s.force)])
        .fold(0xcbf2_9ce4_8422_2325, |h, v| (h ^ u64::from(v)).wrapping_mul(0x0100_0000_01b3))
}

#[test]
fn seed_ของรุ่นแรกยังได้ภาพเดิมทุกตัว() {
    let rgba: Vec<u8> = (0..180 * 160)
        .flat_map(|i| {
            let (x, y) = (i % 180, i / 180);
            [(x * 255 / 180) as u8, (y * 255 / 160) as u8, ((x * y) % 256) as u8, 255]
        })
        .collect();
    let area = Area { x: 10, y: 10, w: 150, h: 140 };
    let want = darkness(&rgba, 180, 160, area, LOOK, Tint::OFF).unwrap();
    let s = draw(&want, 180, 160, 77, 20_000);
    assert_eq!((s.len(), print_of(&s)), (414, 908_588_272_390_932_084));
}

/// เลขพวกนี้มาจากตัววาดรุ่น 0.2.1 ก่อนทำให้เร็วขึ้น แก้ให้เร็วแล้วภาพต้องเหมือนเดิมทุกตัว
#[test]
fn เร็วขึ้นแล้วทุกแบบยังได้ภาพเดิม() {
    let rgba: Vec<u8> = (0..231 * 190)
        .flat_map(|i| {
            let (x, y) = (i % 231, i / 231);
            [(x * 255 / 231) as u8, ((x * 3 + y * 7) % 256) as u8, (y * 255 / 190) as u8, 255]
        })
        .collect();
    let area = Area { x: 7, y: 5, w: 211, h: 177 };
    let tint = Tint { split: 1.0, lean: [0.8, 0.5, 0.2] };
    let want = darkness(&rgba, 231, 190, area, LOOK, tint).unwrap();
    let thai: Vec<u8> = (0..177).collect();
    let run = |taste: Taste, keys: Keys, thai: Option<&[u8]>| {
        let font = Font::load(DATA, thai, 10.0).unwrap();
        let mut a = Artist::new(font, &want, (231, 190), taste, keys).unwrap();
        while a.work(37) {}
        (a.strikes.len(), print_of(&a.strikes))
    };
    let fit = Taste { hand: Hand::Fit(0.3), seed: 5, ..TASTE };
    let real = Taste { hand: Hand::Two(0.3), grid: Some(Grid::new(10, 16.7).unwrap()), ..fit };
    let got = [
        run(fit, Keys::all(), None),
        run(Taste { tone: 0.0, variety: 1.0, ..fit }, Keys::new(&[0, 5, 9, 40, 77], 0.3).unwrap(), None),
        run(real, Keys::all(), None),
        run(fit, Keys::new(&thai, 0.05).unwrap(), Some(THAI_DATA)),
    ];
    let old = [
        (744, 6_955_276_430_457_690_442),
        (1054, 4_438_245_817_026_811_665),
        (816, 5_364_890_242_813_036_036),
        (789, 13_424_192_586_596_468_277),
    ];
    assert_eq!(got, old);
}

/// เบลอแบบคิดทีละจุดตามสูตรตรง ๆ
fn blur_slowly(src: &[f32], w: usize, h: usize, sigma: f32) -> Vec<f32> {
    let kernel = gauss(sigma);
    let r = kernel.len() / 2;
    let sum = |at: &dyn Fn(usize) -> f32| kernel.iter().enumerate().fold(0.0, |s, (k, g)| s + g * at(k));
    let near = |at: usize, k: usize, long: usize| (at + k).saturating_sub(r).min(long - 1);
    let mid: Vec<f32> = (0..w * h).map(|i| sum(&|k| src[i / w * w + near(i % w, k, w)])).collect();
    (0..w * h).map(|i| sum(&|k| mid[near(i / w, k, h) * w + i % w])).collect()
}

#[test]
fn เบลอแบบเร็วได้เท่าคิดทีละจุดทุกบิต() {
    for (w, h, sigma) in [(1, 1, 1.0), (3, 50, 9.0), (32, 16, 1.2), (33, 17, 2.4), (97, 5, 20.0)] {
        let mut rng = Rng::new(3);
        let src: Vec<f32> = (0..w * h).map(|_| rng.unit()).collect();
        assert_eq!(blur(&src, w, h, sigma), blur_slowly(&src, w, h, sigma), "{w} × {h}");
    }
}

#[test]
fn รอบแรกหยุดพักได้_และบอกว่าดูรูปไปถึงไหน() {
    let mut a = Artist::new(font(), half(200, 200), (200, 200), TASTE, Keys::all()).unwrap();
    assert_eq!(a.looked(), 0.0);
    a.work(100);
    assert!(a.looked() > 0.2 && a.looked() < 0.5 && a.strikes.is_empty(), "{}", a.looked());
    while a.strikes.is_empty() {
        a.work(100);
    }
    assert_eq!(a.looked(), 1.0);
}

/// หมึกบนกระดาษหลังพิมพ์ครบ
fn press(s: &[Strike], w: usize, h: usize) -> Vec<f32> {
    let f = font();
    let mut ink = vec![0.0_f32; w * h];
    for s in s {
        for d in &f.glyphs[usize::from(s.glyph)].dots {
            let p = &mut ink[(usize::from(s.y) + usize::from(d.dy)) * w + usize::from(s.x) + usize::from(d.dx)];
            *p += d.ink * force(s.force) * (1.0 - *p);
        }
    }
    ink
}

/// ไล่จากดำซ้ายไปขาวขวา
fn slope(w: usize, h: usize) -> Vec<f32> {
    (0..w * h).map(|i| 0.8 * (1.0 - (i % w) as f32 / w as f32)).collect()
}

mod colour {
    use super::*;
    use crate::tint::{self, Blend, LUMA, mix};

    const ALL: Area = Area { x: 0, y: 0, w: 80, h: 80 };
    const FULL: Tint = Tint { split: 1.0, ..Tint::OFF };

    /// ตารางหมากรุกสองสี
    fn check(a: [u8; 3], b: [u8; 3]) -> Vec<u8> {
        let pick = |i: usize| if (i % 80 / 20 + i / 80 / 20).is_multiple_of(2) { a } else { b };
        (0..80 * 80).flat_map(|i| [pick(i)[0], pick(i)[1], pick(i)[2], 255]).collect()
    }
    /// ความสว่างของจุดเดียว
    fn grey(px: [u8; 4], blend: &Blend) -> f32 {
        all(&px, 1, Area { x: 0, y: 0, w: 1, h: 1 }, blend)[0]
    }
    /// ความสว่างรวมแถบสีที่คนเลื่อน
    fn all(rgba: &[u8], w: usize, area: Area, blend: &Blend) -> Vec<f32> {
        let shift = tint::shift(rgba, w, area, blend).unwrap_or_else(|| vec![0.0; area.w * area.h]);
        tint::grey(rgba, w, area, blend).iter().zip(shift).map(|(v, s)| (v + s).clamp(0.0, 1.0)).collect()
    }
    fn gap(a: [u8; 3], b: [u8; 3], tint: Tint) -> f32 {
        let blend = mix(&check(a, b), 80, ALL, tint);
        (grey([a[0], a[1], a[2], 255], &blend) - grey([b[0], b[1], b[2], 255], &blend)).abs()
    }

    #[test]
    fn สีต่างกันแต่สว่างเท่ากัน_ต้องได้เทาคนละระดับ() {
        for (a, b) in [([200, 60, 60], [40, 142, 60]), ([60, 90, 220], [150, 77, 40]), ([210, 60, 150], [30, 135, 230])]
        {
            assert!(gap(a, b, Tint::OFF) < 0.05, "คู่นี้ต้องสว่างเท่ากันแต่แรก {}", gap(a, b, Tint::OFF));
            assert!(gap(a, b, FULL) > 0.2, "{a:?} กับ {b:?} ยังกลืนกัน {}", gap(a, b, FULL));
            let half = gap(a, b, Tint { split: 0.5, ..FULL });
            assert!(half > gap(a, b, Tint::OFF) && half < gap(a, b, FULL), "ปรับความแรงแล้วต้องอยู่ตรงกลาง");
        }
    }

    #[test]
    fn รูปที่มีแต่สีเทาได้ผลเท่าเดิมทุกจุด() {
        let rgba: Vec<u8> = (0..80 * 80).flat_map(|i| [((i * 7) % 251) as u8; 3].into_iter().chain([255])).collect();
        assert_eq!(mix(&rgba, 80, ALL, FULL).by, LUMA);
        assert_eq!(
            darkness(&rgba, 80, 80, ALL, LOOK, FULL).unwrap(),
            darkness(&rgba, 80, 80, ALL, LOOK, Tint::OFF).unwrap()
        );
    }

    #[test]
    fn สีเทาในรูปสีได้เทาเดิม_และเน้นสีได้เอง() {
        let red = [220, 40, 40, 255];
        let photo = check([220, 40, 40], [40, 60, 200]);
        for lean in [[0.5; 3], [1.0, 0.5, 0.5], [0.0, 1.0, 0.3], [1.0; 3]] {
            let blend = mix(&photo, 80, ALL, Tint { split: 0.7, lean });
            assert!((blend.by.iter().sum::<f32>() - 1.0).abs() < 1e-5, "{blend:?}");
            for v in [0, 20, 128, 255] {
                assert!((grey([v, v, v, 255], &blend) - f32::from(v) / 255.0).abs() < 1e-4, "เทา {v} ต้องไม่ขยับ");
            }
        }
        let of = |r| grey(red, &mix(&photo, 80, ALL, Tint { split: 0.0, lean: [r, 0.5, 0.5] }));
        assert!(of(1.0) > of(0.5) + 0.1 && of(0.0) < of(0.5) - 0.1, "แดง {} {} {}", of(0.0), of(0.5), of(1.0));
    }

    #[test]
    fn ปรับสีฉากเข้มให้จางได้_ผมกับผิวแทบไม่ขยับ() {
        let of = |px: [u8; 3], blue: f32| {
            let tint = Tint { split: 0.0, lean: [0.5, 0.5, blue] };
            grey([px[0], px[1], px[2], 255], &mix(&check([16, 0, 106], [232, 200, 192]), 80, ALL, tint))
        };
        let (scene, hair, skin) = ([16, 0, 106], [22, 18, 28], [232, 200, 192]);
        assert!(of(scene, 0.5) < 0.08 && of(scene, 1.0) > 0.6, "ฉาก {} เป็น {}", of(scene, 0.5), of(scene, 1.0));
        assert!((of(hair, 1.0) - of(hair, 0.5)).abs() < 0.02, "ผม {} เป็น {}", of(hair, 0.5), of(hair, 1.0));
        assert_eq!(of(skin, 1.0), of(skin, 0.5), "ผิวไม่ใช่สีน้ำเงินต้องไม่เปลี่ยน");
        // ผมที่มีเงาม่วงของไฟเวทีต้องยังเข้มกว่าฉากมาก
        assert!(of([34, 26, 52], 1.0) < of(scene, 1.0) * 0.4, "ผมเงาม่วง {}", of([34, 26, 52], 1.0));
        // ไล่ทีละนิดแล้วต้องไล่ตาม ไม่กระโดด จึงไม่มีขอบให้เห็น
        let steps: Vec<f32> = (0..=100).map(|b| of([20, 10, 20 + b], 1.0)).collect();
        assert!(steps.windows(2).all(|p| p[1] >= p[0] && p[1] - p[0] < 0.012), "{steps:?}");
    }

    #[test]
    fn ฉากที่มืดสุดในรูปก็ปรับให้จางได้_ไม่ถูกยืดกลับไปมืด() {
        let photo = check([16, 26, 112], [232, 200, 192]);
        let want = |blue| darkness(&photo, 80, 80, ALL, LOOK, Tint { split: 1.0, lean: [0.5, 0.5, blue] }).unwrap()[10];
        let steps = [0.5, 0.6, 0.75, 1.0].map(want);
        assert!(steps.windows(2).all(|p| p[1] < p[0] - 0.02), "เลื่อนขวาแล้วต้องจางลงทุกช่วง {steps:?}");
        assert!(steps[3] < steps[0] * 0.65, "{steps:?}");
    }

    #[test]
    fn เร่งสีแล้วตารางของรูปบีบอัดไม่โผล่_ขอบผมยังคม() {
        // ฉากน้ำเงินเป็นตารางต่างกันเล็กน้อยแบบรูป JPEG ช่องละราวหนึ่งใน 27 ของความกว้าง ครึ่งขวาเป็นผมดำ
        let photo: Vec<u8> = (0..80 * 80)
            .flat_map(|i| {
                let (x, y) = (i % 80, i / 80);
                let blue = if (x / 3 + y / 3) % 2 == 0 { 100 } else { 108 };
                if x < 40 { [14, 0, blue, 255] } else { [24, 20, 30, 255] }
            })
            .collect();
        let blend = Blend { by: LUMA, push: [0.0, 0.0, 2.6] };
        let light = all(&photo, 80, ALL, &blend);
        let row = &light[80 * 20..80 * 21];
        let raw = grey([14, 0, 108, 255], &blend) - grey([14, 0, 100, 255], &blend);
        let (lo, hi) = row[4..32].iter().fold((1.0_f32, 0.0_f32), |(a, b), v| (a.min(*v), b.max(*v)));
        assert!(raw > 0.05 && hi - lo < raw * 0.5, "ตารางเหลือ {} จาก {raw}", hi - lo);
        assert!(row[38] - row[41] > 0.45, "ขอบผมต้องคม {} {}", row[38], row[41]);
    }

    #[test]
    fn รูปเล็กมากก็ไม่ล้ม() {
        let one = Area { x: 0, y: 0, w: 1, h: 1 };
        assert_eq!(mix(&[9, 200, 30, 255], 1, one, FULL).by, LUMA);
    }
}

mod hand {
    use super::*;

    fn miss(hand: Hand) -> (f32, usize) {
        let want = slope(200, 200);
        let s = paint(&want, (200, 200), Taste { hand, ..TASTE }, Keys::all());
        let blurred = |m: &[f32]| blur(m, 200, 200, 4.0);
        let (a, b) = (blurred(&want), blurred(&press(&s, 200, 200)));
        let sum: f32 = a.iter().zip(&b).map(|(a, b)| (a - b) * (a - b)).sum();
        ((sum / a.len() as f32).sqrt(), s.len())
    }

    #[test]
    fn แรงมือตามภาพใกล้รูปกว่าแบบสุ่ม() {
        let ((fit, _), (random, _)) = (miss(Hand::Fit(0.2)), miss(Hand::Random));
        assert!(fit < random, "ตามภาพ {fit} สุ่ม {random}");
    }

    #[test]
    fn ส่วนสว่างใช้มือเบากว่าส่วนมืด_และไม่เบากว่าที่ตั้ง() {
        let taste = Taste { hand: Hand::Fit(0.3), ..TASTE };
        let s = paint(&slope(200, 200), (200, 200), taste, Keys::all());
        let mean = |it: &mut dyn Iterator<Item = &Strike>| {
            let v: Vec<f32> = it.map(|s| force(s.force)).collect();
            v.iter().sum::<f32>() / v.len() as f32
        };
        let dark = mean(&mut s.iter().filter(|s| s.x < 60));
        let light = mean(&mut s.iter().filter(|s| s.x > 130));
        assert!(light < dark - 0.1, "มืด {dark} สว่าง {light}");
        assert!(s.iter().all(|s| s.force >= 76), "เบาสุด {:?}", s.iter().map(|s| s.force).min());
    }

    #[test]
    fn มือสองระดับมีแค่หนักกับเบา() {
        let s = paint(&slope(200, 200), (200, 200), Taste { hand: Hand::Two(0.4), ..TASTE }, Keys::all());
        assert!(s.iter().all(|s| s.force == 255 || s.force == 102));
        assert!(s.iter().any(|s| s.force == 255) && s.iter().any(|s| s.force == 102));
    }

    #[test]
    fn ไฟล์เก็บแรงมือได้ละเอียด() {
        let s: Vec<Strike> = (0..=255_u16).map(|f| Strike { x: f, y: 3, glyph: 40, force: f as u8 }).collect();
        let page = Sheet { w: 300, ..sheet(None) };
        for out in [svg(&s, &font(), &page).unwrap(), html(&s, &font(), pitch(), &page, &["f".into()]).unwrap()] {
            let shade = |n: u8| {
                let at = out.split(&format!(".f{}{{opacity:", n / 4)).nth(1).unwrap();
                at.split('}').next().unwrap().parse::<f32>().unwrap()
            };
            for f in [0_u8, 50, 128, 200, 255] {
                assert!((shade(f) - force(f)).abs() < 0.012, "น้ำหนัก {f} ในไฟล์เป็น {}", shade(f));
            }
        }
    }
}

mod letters {
    use super::*;

    fn counts(s: &[Strike]) -> [usize; 94] {
        let mut n = [0; 94];
        s.iter().for_each(|s| n[usize::from(s.glyph)] += 1);
        n
    }

    #[test]
    fn ไม่มีตัวไหนเกินเพดาน_ตัดภาพที่ครั้งไหนก็ตาม() {
        let all: Vec<u8> = (0..94).collect();
        for cap in [0.02_f32, 0.05, 0.2] {
            let s = paint(&half(200, 200), (200, 200), TASTE, Keys::new(&all, cap).unwrap());
            assert!(s.len() > 200);
            for n in [50, s.len() / 2, s.len()] {
                let most = *counts(&s[..n]).iter().max().unwrap();
                assert!(most <= (cap * n as f32).ceil() as usize, "เพดาน {cap} ที่ {n} ครั้ง ได้ {most}");
            }
        }
    }

    #[test]
    fn ใช้เฉพาะตัวที่เปิด_และตัวเดียวทั้งภาพได้() {
        for list in [vec![40_u8], vec![3, 9, 77], (10..47).collect()] {
            let s = paint(&half(200, 200), (200, 200), TASTE, Keys::new(&list, 0.01).unwrap());
            assert!(s.len() > 100, "เปิด {} ตัว พิมพ์แค่ {}", list.len(), s.len());
            assert!(s.iter().all(|s| list.contains(&s.glyph)));
            let most = *counts(&s).iter().max().unwrap();
            assert!(most <= s.len().div_ceil(list.len()) + 1, "ต้องแบ่งกันเท่า ๆ กัน ได้ {most} จาก {}", s.len());
        }
    }

    #[test]
    fn รายชื่อตัวอักษรผิดต้องบอก() {
        assert!(Keys::new(&[], 1.0).is_err());
        assert!(Keys::new(&[177], 1.0).is_err());
        assert!(Keys::new(&[1], f32::NAN).is_err());
    }
}

mod likeness {
    use super::*;
    use crate::like::{Mark, Page};

    const ALL: Area = Area { x: 0, y: 0, w: 200, h: 200 };

    #[test]
    fn พิมพ์มากขึ้นเหมือนขึ้น_กระดาษเปล่าไม่เหมือน() {
        let want = slope(200, 200);
        let s = draw(&want, 200, 200, 1, 20_000);
        let n = s.len() as u32;
        let c = Mark::new(Page { want: &want, w: 200, h: 200, area: ALL }, &font()).curve(
            &font(),
            &s,
            &[0, n / 4, n / 2, n, n + 99],
        );
        assert!(c[0] < 0.2, "กระดาษเปล่า {}", c[0]);
        assert!(c.is_sorted() && c[3] > c[0] + 0.3, "{c:?}");
        assert_eq!(c[3], c[4], "เกินจำนวนที่มีต้องได้เท่าครั้งสุดท้าย");
    }

    #[test]
    fn ภาพของรูปอื่นได้คะแนนน้อยกว่า_และขาวตรงกันได้เต็ม() {
        let want = slope(200, 200);
        let s = draw(&want, 200, 200, 1, 20_000);
        let other: Vec<f32> = want.iter().rev().copied().collect();
        let of = |want: &[f32], s: &[Strike]| {
            Mark::new(Page { want, w: 200, h: 200, area: ALL }, &font()).curve(&font(), s, &[s.len() as u32])[0]
        };
        assert!(of(&want, &s) > of(&other, &s) + 0.3);
        assert!(of(&vec![0.0; 40_000], &[]) > 0.999);
        let tiny = Area { x: 5, y: 5, w: 7, h: 3 };
        assert!(
            Mark::new(Page { want: &want, w: 200, h: 200, area: tiny }, &font()).curve(&font(), &s, &[9])[0]
                .is_finite()
        );
    }
}

mod real {
    use super::*;
    use crate::grid::{LAYERS, order as real_order};
    use std::collections::HashMap;

    const LINE: f32 = 100.0 / 6.0;

    fn page() -> (Vec<Strike>, Grid) {
        let grid = Grid::new(10, LINE).unwrap();
        let taste = Taste { hand: Hand::Two(0.45), grid: Some(grid), ..TASTE };
        (paint(&half(300, 300), (300, 300), taste, Keys::all()), grid)
    }

    #[test]
    fn ทุกครั้งลงจุดที่คนพิมพ์ได้_และทับไม่เกินสองครั้ง() {
        let (s, grid) = page();
        assert!(s.len() > 300, "พิมพ์แค่ {}", s.len());
        let mut seen: HashMap<(usize, usize), u8> = HashMap::new();
        for s in &s {
            let (col, row) = grid.spot(*s);
            assert_eq!((grid.x(col), grid.y(row)), (usize::from(s.x), usize::from(s.y)));
            let n = seen.entry((col, row)).or_default();
            *n += 1;
            assert!(*n <= LAYERS);
        }
    }

    #[test]
    fn ตั้งกระดาษแค่สี่รอบ_ในรอบไล่บรรทัดลงและไล่ซ้ายไปขวา() {
        let (s, grid) = page();
        let ids = real_order(&s, grid);
        let mut all = ids.clone();
        all.sort_unstable();
        assert!(all.iter().enumerate().all(|(i, v)| i == *v as usize) && ids.len() == s.len());
        let setups: Vec<usize> = ids
            .iter()
            .map(|i| {
                let (col, row) = grid.spot(s[*i as usize]);
                row % 2 * 2 + col % 2
            })
            .collect();
        assert!(setups.is_sorted() && setups.last() == Some(&3));
        for w in ids.windows(2) {
            let [a, b] = [0, 1].map(|k| grid.spot(s[w[k] as usize]));
            if (a.0 % 2, a.1 % 2) == (b.0 % 2, b.1 % 2) {
                assert!(b.1 > a.1 || (b.1 == a.1 && b.0 >= a.0), "ห้ามย้อนขึ้นหรือย้อนซ้าย");
            }
        }
    }

    #[test]
    fn ระยะบรรทัดผิดต้องบอก() {
        for line in [0.0, -3.0, f32::NAN, 9e9] {
            assert!(Grid::new(10, line).is_err());
        }
        assert!(Grid::new(0, LINE).is_err());
    }
}

mod thai {
    use super::*;
    use crate::keys::{COUNT, LATIN};

    fn both() -> Font {
        Font::load(DATA, Some(THAI_DATA), 10.0).unwrap()
    }
    fn find(f: &Font, ch: char) -> &Glyph {
        f.glyphs.iter().find(|g| g.ch == ch).unwrap()
    }
    fn spread(g: &Glyph) -> [u16; 4] {
        let edge = |of: fn(&Dot) -> u16| (g.dots.iter().map(of).min().unwrap(), g.dots.iter().map(of).max().unwrap());
        let ((x0, x1), (y0, y1)) = (edge(|d| d.dx), edge(|d| d.dy));
        [x0, x1, y0, y1]
    }

    #[test]
    fn มีครบทุกตัวบนแป้นไทย_ทุกตัวมีหมึกและไม่โดนตัดขอบ() {
        let f = both();
        assert_eq!(f.glyphs.len(), COUNT);
        let kedmanee = "ภถุึคตจขชๆไำพะัีรนยบลฟหกดเ้่าสวงผปแอิืทมใฝู฿๑๒๓๔๕๖๗๘๙๐ฎฑธํ๊ณฯญฐฤฆฏโฌ็๋ษศซฉฮฺ์ฒฬฦฃฅๅ";
        for ch in kedmanee.chars() {
            assert!(f.glyphs[LATIN..].iter().any(|g| g.ch == ch), "ขาด {ch}");
        }
        assert_eq!(kedmanee.chars().count(), COUNT - LATIN);
        for g in &f.glyphs {
            assert!(g.mass > 0.5, "{} ไม่มีหมึก", g.ch);
            let whole: f32 = fine(g.ch);
            assert!((g.mass - whole).abs() < whole * 0.06 + 0.3, "{} โดนตัด {} จาก {whole}", g.ch, g.mass);
        }
    }

    /// หมึกของตัวนี้ตอนวาดใหญ่กว่าเดิมมาก ย่อกลับมาเทียบกันได้
    fn fine(ch: char) -> f32 {
        let f = Font::load(DATA, Some(THAI_DATA), 40.0).unwrap();
        find(&f, ch).mass / 16.0
    }

    #[test]
    fn สระบนอยู่บน_สระล่างอยู่ล่าง_วรรณยุกต์อยู่เหนือสระบน() {
        let f = both();
        let [_, _, top, foot] = spread(find(&f, 'ก'));
        assert!(spread(find(&f, 'ี'))[3] <= top + 1 && spread(find(&f, 'ุ'))[2] >= foot);
        assert!(spread(find(&f, '้'))[3] <= spread(find(&f, 'ี'))[2] + 1);
        assert!(f.still('้') && f.still('ุ') && !f.still('ำ') && !f.still('ก') && !f.still('A'));
    }

    /// ฟอนต์พิมพ์ดีดไทยทุกตัวที่เว็บให้เลือก อ่านจากโฟลเดอร์จริง เพิ่มฟอนต์แล้วโดนตรวจเอง
    fn faces() -> Vec<(String, Vec<u8>)> {
        let dir = concat!(env!("CARGO_MANIFEST_DIR"), "/../src/fonts/thai");
        let files = std::fs::read_dir(dir).unwrap().map(|f| f.unwrap().path());
        let fonts = files.filter(|p| p.extension().is_some_and(|e| e == "ttf"));
        fonts.map(|p| (p.file_name().unwrap().to_string_lossy().into_owned(), std::fs::read(&p).unwrap())).collect()
    }

    #[test]
    fn ฟอนต์ไทยทุกตัวอยู่กลางช่อง_ไม่โดนตัด_สระบนอยู่เหนือตัวฐาน() {
        let all = faces();
        let marks =
            "\u{e31}\u{e34}\u{e35}\u{e36}\u{e37}\u{e38}\u{e39}\u{e3a}\u{e47}\u{e48}\u{e49}\u{e4a}\u{e4b}\u{e4c}\u{e4d}";
        assert!(all.len() >= 14, "มี {} ฟอนต์", all.len());
        for (name, data) in &all {
            let [f, big] = [10.0, 40.0].map(|cell| Font::load(DATA, Some(data), cell).unwrap());
            assert!(f.row * f.tile_h <= 128, "{name} ช่องสูง {}", f.tile_h);
            for g in &f.glyphs[LATIN..] {
                let whole = find(&big, g.ch).mass / 16.0;
                assert!((g.mass - whole).abs() < whole * 0.1 + 0.4, "{name} {} โดนตัด {} จาก {whole}", g.ch, g.mass);
                assert_eq!(g.still, marks.contains(g.ch), "{name} {}", g.ch);
            }
            // หมึกต้องอยู่ในช่องทั้งตัว ดูจากเส้นขอบ เพราะตราปั๊มที่โดนตัดไปแล้วบอกไม่ได้ว่าเคยมีอะไรเกิน
            for g in &f.glyphs[LATIN..] {
                let spots = g.path.split(|c: char| c.is_ascii_uppercase()).flat_map(|s| {
                    let nums: Vec<f32> = s.split_whitespace().map(|n| n.parse().unwrap()).collect();
                    nums.into_iter().step_by(2).collect::<Vec<_>>()
                });
                for x in spots {
                    assert!((-0.3..=10.3).contains(&x), "{name} {} ล้นช่องที่ {x}", g.ch);
                }
                assert!(name != "typist.ttf" || g.shift == 0.0, "ฟอนต์เดิมห้ามขยับ {}", g.ch);
            }
            let middle = |ch| {
                let [x0, x1, ..] = spread(find(&big, ch));
                (f32::from(x0) + f32::from(x1)) / 2.0
            };
            for ch in ['ก', 'ท', 'น', 'ม'] {
                assert!((middle(ch) - 19.5).abs() < 5.0, "{name} {ch} ไม่อยู่กลางช่อง {}", middle(ch));
            }
            // วรรณยุกต์อยู่ครึ่งขวาของตัวฐาน ไม่หลุดออกไปนอกตัว
            let [left, right, ..] = spread(find(&big, 'ก'));
            assert!(middle('้') > f32::from(left) && middle('้') <= f32::from(right) + 2.0, "{name} ไม้โทหลุดจากตัวฐาน");
        }
    }

    #[test]
    fn ตัวอังกฤษหน้าตาเท่าเดิม_แค่ช่องสูงขึ้น() {
        let (old, new) = (font(), both());
        assert_eq!((old.tile_w, old.em), (new.tile_w, new.em));
        assert!(new.tile_h > old.tile_h && new.row * new.tile_h <= 128);
        let drop = (new.base - old.base) as u16;
        for (a, b) in old.glyphs.iter().zip(&new.glyphs) {
            let moved: Vec<Dot> = a.dots.iter().map(|d| Dot { dy: d.dy + drop, ..*d }).collect();
            assert_eq!(moved.len(), b.dots.len(), "{}", a.ch);
            assert!(
                moved.iter().zip(&b.dots).all(|(a, b)| a.dx == b.dx && a.dy == b.dy && (a.ink - b.ink).abs() < 1e-3)
            );
        }
    }

    #[test]
    fn วาดด้วยไทยล้วนกับไทยปนอังกฤษ() {
        let run = |list: Vec<u8>| {
            let mut a = Artist::new(both(), half(200, 200), (200, 200), TASTE, Keys::new(&list, 0.1).unwrap()).unwrap();
            while a.work(500) {}
            a.strikes
        };
        let only = run((LATIN as u8..COUNT as u8).collect());
        assert!(only.len() > 200 && only.iter().all(|s| usize::from(s.glyph) >= LATIN));
        let f = both();
        assert!(only.iter().any(|s| f.glyphs[usize::from(s.glyph)].still), "ต้องได้ใช้สระบนล่างหรือวรรณยุกต์");
        let mixed = run((0..COUNT as u8).collect());
        let thai = mixed.iter().filter(|s| usize::from(s.glyph) >= LATIN).count();
        assert!(thai > 20 && mixed.len() - thai > 20, "ไทย {thai} จาก {}", mixed.len());
    }

    #[test]
    fn เปิดตัวไทยโดยไม่มีฟอนต์ไทยต้องบอก() {
        let keys = Keys::new(&[5, 120], 1.0).unwrap();
        assert!(Artist::new(font(), half(100, 100), (100, 100), TASTE, keys).is_err());
        assert!(Font::load(DATA, Some(&THAI_DATA[..90]), 10.0).is_err());
        assert!(Font::load(DATA, Some(DATA), 10.0).is_err(), "ฟอนต์ที่ไม่มีตัวไทยต้องใช้ไม่ได้");
    }

    #[test]
    fn html_ฟอนต์ไทยที่กว้างไม่เท่ากันจัดทีละตัวให้ตรงกับภาพ() {
        let wide = include_bytes!("../../src/fonts/thai/pimpdeed-2-new.ttf");
        let f = Font::load(DATA, Some(wide), 10.0).unwrap();
        assert!(f.inset > 0.5 && both().inset.abs() < 1e-4);
        let id = |ch| f.glyphs.iter().position(|g| g.ch == ch).unwrap() as u8;
        let s = [('ก', 3), ('ี', 13), ('M', 23)].map(|(ch, x)| Strike { x, y: 5, glyph: id(ch), force: 200 });
        let urls = ["a.ttf".to_string(), "b.ttf".to_string()];
        let out = html(&s, &f, pitch(), &sheet(None), &urls).unwrap();
        assert!(out.contains("<b class=f50><s>ก</s> <u>\u{200c}\u{e35}</u>M</b>"), "{out}");
        assert!(out.contains("#p s{display:inline-block;width:10px"));
        assert!(out.contains(&format!("#p .g{}{{left:", id('ั'))), "ไม้หันอากาศที่ถูกเลื่อนต้องเลื่อนในไฟล์ด้วย");
        // Tlwg Mono ให้สระบนกว้างเต็มช่อง จึงไม่ต้องเว้นช่องให้มันทับ
        let full = include_bytes!("../../src/fonts/thai/mono.ttf");
        let f = Font::load(DATA, Some(full), 10.0).unwrap();
        assert!(f.wide_marks && !both().wide_marks);
        let out = html(&s, &f, pitch(), &sheet(None), &urls).unwrap();
        assert!(out.contains("<b class=f50>ก<u>\u{200c}\u{e35}</u>M</b>"), "{out}");
        // ช่องว่างที่ตามด้วย ำ โดนเบราว์เซอร์จัดรวมกันจนแคบลง ำ ต้องมีกล่องของตัวเอง
        let am = [('ก', 3), ('ำ', 23), ('M', 33)].map(|(ch, x)| Strike { x, y: 5, glyph: id(ch), force: 200 });
        let out = html(&am, &f, pitch(), &sheet(None), &urls).unwrap();
        assert!(out.contains("<b class=f50>ก <s>ำ</s>M</b>"), "{out}");
    }

    #[test]
    fn html_ไทยวางสระบนตรงช่อง_และมีฟอนต์สองไฟล์() {
        let f = both();
        let id = |ch| f.glyphs.iter().position(|g| g.ch == ch).unwrap() as u8;
        let s = [('ก', 3), ('ี', 13), ('M', 23)].map(|(ch, x)| Strike { x, y: 5, glyph: id(ch), force: 200 });
        let urls = ["a.ttf".to_string(), "b.ttf".to_string()];
        let out = html(&s, &f, pitch(), &sheet(None), &urls).unwrap();
        assert!(out.contains("<b class=f50>ก \u{200c}\u{e35}M</b>"), "{out}");
        assert!(out.contains("url(\"b.ttf\");unicode-range:U+E00-E7F;size-adjust:"));
        assert!(html(&s, &f, pitch(), &sheet(None), &urls[..1]).is_err());
    }
}

mod touch {
    use super::*;

    const ALL: Area = Area { x: 0, y: 0, w: 128, h: 40 };

    /// ความเข้มของรูปที่ไล่จากดำซ้ายไปขาวขวา
    fn ramp(tones: [f32; 3]) -> Vec<f32> {
        let rgba: Vec<u8> = (0..128 * 40).flat_map(|i| [(i % 128 * 2) as u8; 3].into_iter().chain([255])).collect();
        let look = Look { edges: 0.0, local: 0.0, tones, ..LOOK };
        darkness(&rgba, 128, 40, ALL, look, Tint::OFF).unwrap()[128 * 20..128 * 21].to_vec()
    }

    #[test]
    fn ปรับทีละช่วง_ช่วงอื่นขยับน้อยกว่า_และไม่กลับมืดเป็นสว่าง() {
        let plain = ramp([0.5; 3]);
        for (k, spot) in [(0, 12), (1, 64), (2, 116)] {
            for (v, up) in [(1.0, true), (0.0, false)] {
                let mut tones = [0.5; 3];
                tones[k] = v;
                let got = ramp(tones);
                let moved = |i: usize| got[i] - plain[i];
                assert!(
                    if up { moved(spot) < -0.05 } else { moved(spot) > 0.03 },
                    "ช่วง {k} ค่า {v} ขยับ {}",
                    moved(spot)
                );
                let far = if spot < 64 { 120 } else { 6 };
                assert!(moved(far).abs() < moved(spot).abs() + 0.02, "ช่วง {k} ค่า {v}");
                assert!(got.windows(2).all(|w| w[1] <= w[0] + 1e-4), "ช่วง {k} ค่า {v} ไล่เงากลับด้าน");
            }
        }
    }

    #[test]
    fn แปรงให้ขาวสนิทหรือเข้มสุดได้_ตรงที่ไม่แตะเท่าเดิม() {
        let mut want = vec![0.4; 5];
        brush(&mut want, &[128, 255, 0, 192, 1], 0.8).unwrap();
        assert_eq!((want[0], want[1]), (0.4, 0.0));
        assert!((want[2] - 0.8).abs() < 1e-6 && (want[4] - 0.8).abs() < 1e-6);
        assert!(want[3] > 0.15 && want[3] < 0.25, "ครึ่งทางต้องจางลงครึ่งหนึ่ง {}", want[3]);
        let kept = want.clone();
        brush(&mut want, &[], 0.8).unwrap();
        assert_eq!(want, kept);
        assert!(brush(&mut want, &[128; 4], 0.8).is_err());
    }
}

#[test]
fn จองแรมได้บอกว่าได้_เกินไหวบอกว่าไม่ได้_ไม่ล้ม() {
    assert!(crate::web::reserve(1 << 20));
    assert!(!crate::web::reserve(usize::MAX));
}
