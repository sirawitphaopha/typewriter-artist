//! เครื่องคิดของโปรเจกต์วาดภาพด้วยพิมพ์ดีด รับรูปหนึ่งรูป คืนรายการว่าเคาะตัวไหน ตรงไหน ทีละครั้ง

pub mod artist;
pub mod develop;
pub mod export;
pub mod font;
pub mod grid;
pub mod keys;
pub mod like;
pub mod paper;
pub mod photo;
pub mod plan;
pub mod rng;
pub mod tint;
pub mod web;

#[cfg(test)]
mod develop_tests;
#[cfg(test)]
mod tests;
