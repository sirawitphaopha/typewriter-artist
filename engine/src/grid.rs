//! ตำแหน่งที่คนพิมพ์ตามได้จริง เยื้องได้ครั้งละครึ่งช่องทางขวา และครึ่งบรรทัดทางล่าง รวมสี่แบบ

use crate::artist::Strike;

/// พิมพ์ทับจุดเดิมได้ไม่เกินกี่ครั้ง มากกว่านี้กระดาษทะลุและคนพิมพ์หลง
pub const LAYERS: u8 = 2;

#[derive(Clone, Copy, Debug)]
pub struct Grid {
    pub cell: u16,
    /// ระยะหนึ่งบรรทัดของเครื่องจริง หนึ่งในหกนิ้ว เป็นพิกเซลที่ยังไม่ปัด
    pub line: f32,
}

impl Grid {
    pub fn new(cell: u16, line: f32) -> Result<Self, String> {
        if cell < 2 || !line.is_finite() || !(2.0..=1000.0).contains(&line) {
            return Err("ระยะช่องของเครื่องพิมพ์ดีดจริงไม่ถูกต้อง".into());
        }
        Ok(Self { cell, line })
    }
    /// ครึ่งช่องที่ `n` อยู่พิกเซลไหน
    pub fn x(self, n: usize) -> usize {
        n * usize::from(self.cell) / 2
    }
    /// ครึ่งบรรทัดที่ `n` อยู่พิกเซลไหน
    pub fn y(self, n: usize) -> usize {
        (n as f32 * self.line / 2.0).round() as usize
    }
    /// ครั้งนี้อยู่ครึ่งช่องกับครึ่งบรรทัดที่เท่าไหร่
    pub fn spot(self, s: Strike) -> (usize, usize) {
        let col = (f32::from(s.x) * 2.0 / f32::from(self.cell)).round();
        (col as usize, (f32::from(s.y) * 2.0 / self.line).round() as usize)
    }
}

/// ลำดับที่คนพิมพ์ จบทีละการตั้งกระดาษ ไล่บรรทัดจากบนลงล่าง ในบรรทัดไล่ซ้ายไปขวา
/// ตัวที่ทับกันพิมพ์ติดกันเลย โดยกดถอยหลังหนึ่งครั้งระหว่างตัว
pub fn order(strikes: &[Strike], grid: Grid) -> Vec<u32> {
    let mut ids: Vec<(usize, usize, usize, u32)> = strikes
        .iter()
        .zip(0..)
        .map(|(s, i)| {
            let (col, row) = grid.spot(*s);
            (row % 2 * 2 + col % 2, row / 2, col, i)
        })
        .collect();
    ids.sort_unstable();
    ids.into_iter().map(|k| k.3).collect()
}
