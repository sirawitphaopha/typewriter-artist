//! ตัวอักษรที่ใช้ได้ และแต่ละตัวใช้ได้มากสุดกี่ส่วนของทั้งหมด

/// จำนวนตัวอักษรบนแป้นอังกฤษ ไม่รวมเว้นวรรค
pub const LATIN: usize = 94;
/// รวมตัวอักษรไทยบนแป้นเกษมณีอีก 83 ตัว
pub const COUNT: usize = LATIN + 83;

#[derive(Clone, Debug)]
pub struct Keys {
    list: Vec<u8>,
    /// หนึ่งตัวใช้ได้มากสุดกี่ส่วน 1 คือไม่จำกัด
    cap: f64,
    used: [u32; COUNT],
    total: u32,
}

impl Keys {
    /// `list` คือเลขตัวอักษรที่เปิดไว้ นับจาก `!` เป็น 0
    pub fn new(list: &[u8], cap: f32) -> Result<Self, String> {
        let mut list = list.to_vec();
        list.sort_unstable();
        list.dedup();
        if list.iter().any(|g| usize::from(*g) >= COUNT) {
            return Err("มีตัวอักษรที่ไม่อยู่บนแป้น".into());
        }
        if list.is_empty() {
            return Err("ต้องเปิดตัวอักษรไว้อย่างน้อยหนึ่งตัว".into());
        }
        if !cap.is_finite() {
            return Err("เพดานต่อหนึ่งตัวต้องเป็นตัวเลข".into());
        }
        // เปิดไว้กี่ตัวก็ต้องแบ่งกันได้ครบ เปิดสี่ตัว แต่ละตัวต้องใช้ได้อย่างน้อยหนึ่งในสี่
        let least = 1.0 / list.len() as f64;
        Ok(Self { list, cap: ((f64::from(cap) * 1e6).round() / 1e6).clamp(least, 1.0), used: [0; COUNT], total: 0 })
    }
    /// ทุกตัวบนแป้นอังกฤษ
    pub fn all() -> Self {
        Self { list: (0..LATIN as u8).collect(), cap: 1.0, used: [0; COUNT], total: 0 }
    }
    /// เลขตัวอักษรที่มากที่สุดที่เปิดไว้
    pub fn last(&self) -> usize {
        self.list.last().map_or(0, |g| usize::from(*g))
    }
    /// พิมพ์ตัวนี้เพิ่มอีกครั้งแล้วยังไม่เกินเพดานใช่ไหม นับจากที่พิมพ์ไปแล้ว ตัดภาพที่ครั้งไหนก็ยังไม่เกิน
    pub fn open(&self, g: u8) -> bool {
        self.cap >= 1.0
            || f64::from(self.used[usize::from(g)] + 1) <= (self.cap * f64::from(self.total + 1) - 1e-6).ceil()
    }
    /// ตัวที่พิมพ์ได้ตอนนี้ มีอย่างน้อยหนึ่งตัวเสมอ
    pub fn ready(&self) -> Vec<u8> {
        self.list.iter().copied().filter(|g| self.open(*g)).collect()
    }
    pub fn hit(&mut self, g: u8) {
        self.used[usize::from(g)] += 1;
        self.total += 1;
    }
}
