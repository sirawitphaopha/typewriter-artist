//! จัดลำดับว่าจะพิมพ์อะไรก่อน แบบคนใช้เครื่องพิมพ์ดีดจริง
//!
//! ใส่กระดาษหนึ่งครั้ง พิมพ์ได้เฉพาะจุดที่ห่างกันพอดีช่อง อยากลงจุดที่เยื้องออกไปต้องดึงกระดาษมาจัดใหม่
//! ทุกครั้งที่เยื้องเท่ากันจึงพิมพ์ต่อกันได้ในการจัดกระดาษรอบเดียว

use crate::artist::Strike;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Way {
    /// ไล่จากบนลงล่าง
    TopDown,
    /// ลงส่วนหลักทั้งภาพก่อน แล้วค่อยลงเข้ม
    MainFirst,
}

/// ระยะห่างของช่องพิมพ์ เป็นพิกเซล
#[derive(Clone, Copy, Debug)]
pub struct Pitch {
    pub cell: u16,
    pub line: u16,
}

impl Pitch {
    pub fn new(cell: u16, line: u16) -> Result<Self, String> {
        if cell == 0 || line == 0 {
            return Err("ระยะห่างของช่องพิมพ์ต้องมากกว่าศูนย์".into());
        }
        Ok(Self { cell, line })
    }
    /// กระดาษเยื้องไปเท่าไหร่ ครั้งที่ได้เลขเดียวกันพิมพ์ต่อกันได้โดยไม่ต้องจัดกระดาษ
    pub fn setup(self, s: Strike) -> u32 {
        u32::from(s.y % self.line) * u32::from(self.cell) + u32::from(s.x % self.cell)
    }
}

/// ส่วนหลักคือครั้งที่มีผลกับภาพมากที่สุด คิดเป็นส่วนของทั้งหมด
const MAIN: f32 = 0.3;

/// คืนลำดับการพิมพ์ เป็นเลขตำแหน่งใน `strikes`
pub fn order(strikes: &[Strike], pitch: Pitch, way: Way) -> Vec<u32> {
    let main = (strikes.len() as f32 * MAIN) as usize;
    let mut ids: Vec<u32> = (0..strikes.len() as u32).collect();
    ids.sort_by_cached_key(|&i| {
        let s = strikes[i as usize];
        let row = s.y / pitch.line;
        match way {
            Way::TopDown => (row, pitch.setup(s), 0, s.x, i),
            Way::MainFirst => (u16::from(i as usize >= main), pitch.setup(s), row, s.x, i),
        }
    });
    ids
}
