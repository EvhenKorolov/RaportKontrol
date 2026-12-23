//! Кружки с числами по углам значка программы на панели задач Windows:
//! ↗ просроченные рапорты (красный), ↖ созданные сегодня (зелёный),
//! ↘ ждут приказ — все ведомости собраны (синий), ↙ срок истекает в ближайшие дни (жёлтый).

use std::sync::Mutex;

use image::{imageops, RgbaImage};

/// Текущие числа: просрочено, создано сегодня, ждут приказ, срок скоро.
pub static COUNTS: Mutex<[u32; 4]> = Mutex::new([0; 4]);

const SIZE: u32 = 128;
const R: f32 = 30.0; // радиус кружка
const COLORS: [[u8; 3]; 4] = [[0xE5, 0x39, 0x35], [0x22, 0xA0, 0x55], [0x3B, 0x6F, 0xE0], [0xF0, 0xA0, 0x10]];

// Цифры 3×5: каждая строка — 3 бита, старший — левый пиксель.
const DIGITS: [[u8; 5]; 10] = [
    [7, 5, 5, 5, 7],
    [2, 6, 2, 2, 7],
    [7, 1, 7, 4, 7],
    [7, 1, 7, 1, 7],
    [5, 5, 7, 1, 1],
    [7, 4, 7, 1, 7],
    [7, 4, 7, 5, 7],
    [7, 1, 1, 2, 2],
    [7, 5, 7, 5, 7],
    [7, 5, 7, 1, 7],
];
const PLUS: [u8; 5] = [0, 2, 7, 2, 0];

fn blend(img: &mut RgbaImage, x: u32, y: u32, c: [u8; 3], a: f32) {
    if x >= img.width() || y >= img.height() || a <= 0.0 {
        return;
    }
    let p = img.get_pixel_mut(x, y);
    let a = a.min(1.0);
    let base_a = p[3] as f32 / 255.0;
    let out_a = a + base_a * (1.0 - a);
    for i in 0..3 {
        let v = (c[i] as f32 * a + p[i] as f32 * base_a * (1.0 - a)) / out_a.max(1e-6);
        p[i] = v.round().clamp(0.0, 255.0) as u8;
    }
    p[3] = (out_a * 255.0).round() as u8;
}

/// Кружок со сглаженным краем и белой окантовкой.
fn circle(img: &mut RgbaImage, cx: f32, cy: f32, c: [u8; 3]) {
    let ring = 4.0;
    let (x0, x1) = ((cx - R - 2.0).max(0.0) as u32, (cx + R + 2.0) as u32);
    let (y0, y1) = ((cy - R - 2.0).max(0.0) as u32, (cy + R + 2.0) as u32);
    for y in y0..=y1 {
        for x in x0..=x1 {
            let d = ((x as f32 + 0.5 - cx).powi(2) + (y as f32 + 0.5 - cy).powi(2)).sqrt();
            blend(img, x, y, [255, 255, 255], (R + 0.5 - d).clamp(0.0, 1.0));
            blend(img, x, y, c, (R - ring + 0.5 - d).clamp(0.0, 1.0));
        }
    }
}

/// Число белыми «пиксельными» цифрами по центру кружка (больше 99 — «99+»).
fn number(img: &mut RgbaImage, cx: f32, cy: f32, n: u32) {
    let mut glyphs: Vec<[u8; 5]> = n.min(99).to_string().bytes().map(|b| DIGITS[(b - b'0') as usize]).collect();
    if n > 99 {
        glyphs.push(PLUS);
    }
    let scale: u32 = match glyphs.len() {
        1 => 7,
        2 => 6,
        _ => 4,
    };
    let gap = scale;
    let w = glyphs.len() as u32 * 3 * scale + (glyphs.len() as u32 - 1) * gap;
    let h = 5 * scale;
    let left = (cx - w as f32 / 2.0).round() as i32;
    let top = (cy - h as f32 / 2.0).round() as i32;
    for (gi, g) in glyphs.iter().enumerate() {
        let gx = left + (gi as u32 * (3 * scale + gap)) as i32;
        for (row, bits) in g.iter().enumerate() {
            for col in 0..3 {
                if bits & (4 >> col) == 0 {
                    continue;
                }
                for dy in 0..scale {
                    for dx in 0..scale {
                        let x = gx + (col * scale + dx) as i32;
                        let y = top + (row as u32 * scale + dy) as i32;
                        if x >= 0 && y >= 0 {
                            blend(img, x as u32, y as u32, [255, 255, 255], 1.0);
                        }
                    }
                }
            }
        }
    }
}

/// Значок с кружками. `base` — RGBA исходного значка любого размера.
pub fn compose(base: &RgbaImage, counts: [u32; 4]) -> RgbaImage {
    let mut img = imageops::resize(base, SIZE, SIZE, imageops::FilterType::Lanczos3);
    let m = R + 1.0;
    let s = SIZE as f32;
    // порядок углов совпадает с COUNTS: ↗, ↖, ↘, ↙
    let spots = [(s - m, m), (m, m), (s - m, s - m), (m, s - m)];
    for (i, &(cx, cy)) in spots.iter().enumerate() {
        if counts[i] > 0 {
            circle(&mut img, cx, cy, COLORS[i]);
            number(&mut img, cx, cy, counts[i]);
        }
    }
    img
}

/// Метка поверх значка закреплённой программы (Windows разрешает одну, в правом нижнем углу):
/// самое важное ненулевое число — просрочено, ждут приказ, срок скоро, создано сегодня.
#[cfg_attr(not(windows), allow(dead_code))]
pub fn overlay(counts: [u32; 4]) -> Option<RgbaImage> {
    let i = [0usize, 2, 3, 1].into_iter().find(|&i| counts[i] > 0)?;
    let mut img = RgbaImage::new(64, 64);
    circle(&mut img, 32.0, 32.0, COLORS[i]);
    number(&mut img, 32.0, 32.0, counts[i]);
    Some(img)
}

/// Большой значок окна (ICON_BIG) — именно его Windows показывает на кнопке в панели задач.
/// `set_icon` из Tauri ставит только маленький, поэтому большой задаём сами.
#[cfg(windows)]
pub fn set_taskbar_icon(hwnd: isize, img: &RgbaImage) {
    use windows_sys::Win32::UI::WindowsAndMessaging::{CreateIcon, DestroyIcon, GetSystemMetrics, SendMessageW, ICON_BIG, SM_CXICON, WM_SETICON};
    static PREV: Mutex<isize> = Mutex::new(0);
    unsafe {
        let side = GetSystemMetrics(SM_CXICON).clamp(16, 256) as u32;
        let icon = imageops::resize(img, side, side, imageops::FilterType::Lanczos3);
        // CreateIcon ждёт BGRA сверху вниз и маску AND (нули — альфа берётся из цвета)
        let mut bgra = icon.into_raw();
        for px in bgra.chunks_exact_mut(4) {
            px.swap(0, 2);
        }
        let mask = vec![0u8; ((side + 15) / 16 * 2 * side) as usize];
        let h = CreateIcon(std::ptr::null_mut(), side as i32, side as i32, 1, 32, mask.as_ptr(), bgra.as_ptr());
        if h.is_null() {
            return;
        }
        SendMessageW(hwnd as _, WM_SETICON, ICON_BIG as usize, h as isize);
        let mut prev = PREV.lock().unwrap();
        if *prev != 0 {
            DestroyIcon(*prev as _);
        }
        *prev = h as isize;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use image::Rgba;

    #[test]
    fn badges_drawn_in_corners() {
        let base = RgbaImage::from_pixel(256, 256, Rgba([10, 10, 10, 255]));
        let img = compose(&base, [3, 0, 12, 150]);
        assert_eq!(img.dimensions(), (SIZE, SIZE));
        let px = |x: u32, y: u32| img.get_pixel(x, y).0;
        // правый верхний: красный кружок (точка над цифрами)
        assert_eq!(px(SIZE - 31, 31 - 22)[0..3], COLORS[0]);
        // левый верхний пуст — фон
        assert_eq!(px(31, 31)[0..3], [10, 10, 10]);
        // правый нижний и левый нижний нарисованы
        assert_eq!(px(SIZE - 31, SIZE - 31 - 22)[0..3], COLORS[2]);
        assert_eq!(px(31, SIZE - 31 - 22)[0..3], COLORS[3]);
        // без чисел значок не меняется (только масштаб)
        assert!(overlay([0; 4]).is_none());
        // на метке — самое важное: просрочено, а без него — ждут приказ
        assert_eq!(overlay([0, 5, 2, 0]).unwrap().get_pixel(32, 32 - 22).0[0..3], COLORS[2]);
        let plain = compose(&base, [0; 4]);
        assert!(plain.pixels().all(|p| p.0[0..3] == [10, 10, 10]));
    }

    #[test]
    #[ignore]
    fn preview_png() {
        let base = image::load_from_memory(include_bytes!("../icons/icon.png")).unwrap().to_rgba8();
        compose(&base, [3, 2, 1, 12]).save(std::env::temp_dir().join("badge-preview.png")).unwrap();
    }
}
