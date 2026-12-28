//! ข้อทดสอบของการปรับแสงเงาละเอียด

use crate::{
    develop::{CURVE, Develop},
    photo::{Area, Look, darkness},
    tint::Tint,
};

const W: usize = 160;
const ALL: Area = Area { x: 0, y: 0, w: W, h: W };
const PLAIN: Look =
    Look { bright: 0.5, contrast: 0.5, edges: 0.0, local: 0.0, depth: 1.0, tones: [0.5; 3], develop: Develop::NONE };

fn picture(at: impl Fn(usize, usize) -> [u8; 3]) -> Vec<u8> {
    (0..W * W)
        .flat_map(|i| at(i % W, i / W))
        .collect::<Vec<_>>()
        .chunks(3)
        .flat_map(|c| [c[0], c[1], c[2], 255])
        .collect()
}

/// ความสว่างของรูปขาวดำที่จะวาด 0 คือดำ 1 คือกระดาษเปล่า
fn light(rgba: &[u8], look: Look) -> Vec<f32> {
    darkness(rgba, W, W, ALL, look, Tint::OFF).unwrap().iter().map(|v| 1.0 - v).collect()
}

fn with(develop: Develop) -> Look {
    Look { develop, ..PLAIN }
}

fn spread(v: &[f32]) -> f32 {
    let mean = v.iter().sum::<f32>() / v.len() as f32;
    v.iter().map(|v| (v - mean).powi(2)).sum::<f32>() / v.len() as f32
}

/// แถบสี่สี ผิวคน ฟ้า เขียว เทา แล้วมีขอบดำกับขาวให้ช่วงมืดสว่างคงที่
fn stripes() -> Vec<u8> {
    picture(|x, y| match (y, x * 4 / W) {
        (0..8, _) => [0; 3],
        (8..16, _) => [255; 3],
        (_, 0) => [205, 150, 120],
        (_, 1) => [70, 110, 200],
        (_, 2) => [60, 150, 70],
        _ => [128; 3],
    })
}
fn stripe(v: &[f32], n: usize) -> f32 {
    v[100 * W + n * W / 4 + W / 8]
}

#[test]
fn ค่าที่ส่งมาไม่ครบต้องบอก_ว่างคือไม่ปรับ() {
    assert_eq!(Develop::read(&[]).unwrap(), Develop::NONE);
    assert_eq!(Develop::read(&[0.0; 15]).unwrap(), Develop::NONE);
    assert!(Develop::read(&[0.0; 15 + CURVE]).unwrap().curve.is_some());
    for n in [1, 14, 16, 15 + CURVE - 1, 15 + CURVE + 1] {
        assert!(Develop::read(&vec![0.0; n]).is_err(), "{n} ค่า");
    }
}

#[test]
fn เลื่อนสีไหนขยับเฉพาะสีนั้น_เทาไม่ขยับ() {
    let rgba = stripes();
    let before = light(&rgba, PLAIN);
    for (slider, moved) in [(1, 0), (5, 1), (3, 2)] {
        for way in [-0.6, 0.6] {
            let mut mix = [0.0; 8];
            mix[slider] = way;
            let after = light(&rgba, with(Develop { mix, ..Develop::NONE }));
            for n in 0..4 {
                let d = stripe(&after, n) - stripe(&before, n);
                if n == moved {
                    assert!(d * way.signum() > 0.08, "แถบ {slider} ทำสี {n} ขยับ {d}");
                } else {
                    assert!(d.abs() < 0.03, "แถบ {slider} ทำสี {n} ขยับตาม {d}");
                }
            }
        }
    }
}

#[test]
fn เพิ่มมิติแล้วไม่มีแสงเรืองรอบขอบ() {
    // ครึ่งซ้ายมืด ครึ่งขวาสว่าง มีลายอ่อนทั้งสองฝั่ง
    let rgba = picture(|x, y| match y {
        0..8 => [0; 3],
        8..16 => [255; 3],
        _ => [if x < W / 2 { 60 } else { 190 }; 3],
    });
    let glow = |look| {
        let v = light(&rgba, look);
        let row = &v[100 * W..101 * W];
        let (near, far) = (row[W / 2 + 2], row[W - 4]);
        (near - far).abs().max((row[W / 2 - 3] - row[3]).abs())
    };
    assert!(glow(Look { local: 1.0, ..PLAIN }) > 0.08, "แบบเดิมต้องมีแสงเรือง ไม่งั้นข้อนี้ไม่ได้ตรวจอะไร");
    let now = glow(with(Develop { clarity: 1.0, ..Develop::NONE }));
    assert!(now < 0.05, "{now}");
}

#[test]
fn ลายกับมิติ_เลื่อนขวาชัดขึ้น_ซ้ายเรียบลง() {
    let wave = |step: usize| {
        picture(move |x, y| match y {
            0..8 => [0; 3],
            8..16 => [255; 3],
            _ => [if (x / step).is_multiple_of(2) { 118 } else { 138 }; 3],
        })
    };
    let much = |rgba: &[u8], develop| spread(&light(rgba, with(develop))[60 * W..100 * W]);
    for (rgba, set) in [
        (wave(1), (|v| Develop { texture: v, ..Develop::NONE }) as fn(f32) -> Develop),
        (wave(5), |v| Develop { clarity: v, ..Develop::NONE }),
    ] {
        let [soft, same, hard] = [-1.0, 0.0, 1.0].map(|v| much(&rgba, set(v)));
        assert!(soft < same * 0.6 && hard > same * 1.8, "{soft} {same} {hard}");
    }
}

#[test]
fn ลดจุดรบกวนแล้วเรียบ_แต่ขอบยังคม() {
    let rgba = picture(|x, y| match y {
        0..8 => [0; 3],
        8..16 => [255; 3],
        _ => [(if x < W / 2 { 60 } else { 190 }) + ((x * 7 + y * 13) % 11) as u8; 3],
    });
    let (raw, calm) = (light(&rgba, PLAIN), light(&rgba, with(Develop { smooth: 1.0, ..Develop::NONE })));
    let flat = |v: &[f32]| spread(&v[100 * W + 4..100 * W + 60]);
    let edge = |v: &[f32]| v[100 * W + W / 2 + 1] - v[100 * W + W / 2 - 2];
    assert!(flat(&calm) < flat(&raw) * 0.4, "{} {}", flat(&calm), flat(&raw));
    assert!(edge(&calm) > edge(&raw) * 0.85, "{} {}", edge(&calm), edge(&raw));
}

#[test]
fn ปลายขาว_ปลายมืด_หมอก_ขยับถูกทาง() {
    let rgba = stripes();
    let grey = |d| stripe(&light(&rgba, with(d)), 3);
    let same = grey(Develop::NONE);
    let none = Develop::NONE;
    assert!(grey(Develop { white: 1.0, ..none }) > same + 0.08);
    assert!(grey(Develop { white: -1.0, ..none }) < same - 0.05);
    assert!(grey(Develop { black: 1.0, ..none }) > same + 0.05);
    assert!(grey(Develop { black: -1.0, ..none }) < same - 0.08);
    assert!(grey(Develop { dehaze: 1.0, ..none }) < same - 0.1);
    assert!(grey(Develop { dehaze: -1.0, ..none }) > same + 0.1);
}

#[test]
fn เส้นโค้งตรงได้ภาพเดิม_กลับหัวได้ภาพกลับ() {
    let rgba = stripes();
    let same = light(&rgba, PLAIN);
    let line = |f: fn(f32) -> f32| Some(std::array::from_fn(|i| f(i as f32 / (CURVE - 1) as f32)));
    let straight = light(&rgba, with(Develop { curve: line(|v| v), ..Develop::NONE }));
    let turned = light(&rgba, with(Develop { curve: line(|v| 1.0 - v), ..Develop::NONE }));
    for ((a, b), c) in same.iter().zip(straight).zip(turned) {
        assert!((a - b).abs() < 1e-3 && (1.0 - a - c).abs() < 1e-3, "{a} {b} {c}");
    }
}

#[test]
fn ขอบภาพขยับแต่มุม_กลางภาพอยู่ที่เดิม() {
    let rgba = stripes();
    let same = light(&rgba, PLAIN);
    for (rim, up) in [(1.0, true), (-1.0, false)] {
        let v = light(&rgba, with(Develop { rim, ..Develop::NONE }));
        let (mid, corner) = (80 * W + 100, W * W - 1);
        assert!((v[mid] - same[mid]).abs() < 1e-4);
        assert!((v[corner] > same[corner] + 0.3) == up && (v[corner] < same[corner] - 0.3) != up, "{}", v[corner]);
    }
}

#[test]
fn เลื่อนสุดทุกแถบพร้อมกันยังได้ค่าที่วาดได้() {
    let rgba = picture(|x, y| [x * 3, y * 5, x * y].map(|v| (v % 256) as u8));
    for v in [-1.0, 1.0] {
        let develop = Develop::read(&[v; 15]).unwrap();
        for a in [ALL, Area { x: 3, y: 5, w: 1, h: 1 }, Area { x: 0, y: 9, w: W, h: 2 }] {
            let want = darkness(&rgba, W, W, a, with(develop), Tint::OFF).unwrap();
            assert!(want.iter().all(|v| (0.0..=1.0).contains(v)), "{v} {a:?}");
        }
    }
}
