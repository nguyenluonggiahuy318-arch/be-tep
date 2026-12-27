# Nuôi bể tép

Trò chơi nuôi tép cảnh 3D bằng tiếng Việt, chơi ngay trên web. Bạn chỉnh nhiệt độ, thay nước, cho ăn, lai màu, bán tép rồi nâng cấp bể. Tép lột vỏ, giao phối, ôm trứng và đẻ con theo gen của bố mẹ.

**Chơi tại: https://nguyenluonggiahuy318-arch.github.io/be-tep/**

- Không cần đăng nhập, không quảng cáo, không gọi trang nào khác.
- Bể lưu ngay trên máy người chơi. Mã bể trong Cài đặt dùng để chuyển sang máy khác.
- Khi tắt máy, thời gian trong bể vẫn được tính: mở lại là trò chơi tính bù quãng đã qua, tối đa 30 ngày. Một ngày thật bằng 120 ngày trong bể.
- Cài được vào điện thoại và chơi được khi mất mạng.

## Chạy thử trên máy

```bash
python3 -m http.server 8000
```

Rồi mở `http://localhost:8000`.

## Sửa trò chơi

Sau mỗi lần sửa, chạy lệnh dưới trước khi đẩy lên. Lệnh này đổi mã bản trong `sw.js`, nhờ vậy máy người chơi biết có bản mới.

```bash
node tools/dong-goi.mjs
```

Lưu vào nhánh `main` rồi đẩy lên cả hai nhánh. GitHub Pages đọc nhánh `gh-pages`, nên web chỉ đổi khi nhánh này đổi.

```bash
git push origin main main:gh-pages
```

| Tệp | Việc |
| --- | --- |
| `js/data.js` | Loài tép, gen, giá, thiết bị, nhiệm vụ |
| `js/sim.js` | Mô phỏng nước, tép, sinh sản, buôn bán |
| `js/shrimp3d.js`, `js/world.js`, `js/scene.js`, `js/life.js` | Tép, cây, cảnh bể và chuyển động 3D |
| `js/lite.js` | Cách vẽ nhẹ cho máy không dùng card đồ họa |
| `js/pics.js` | Ảnh tép và đồ trong các bảng |
| `js/ui.js`, `js/panels.js`, `css/game.css` | Giao diện |
| `js/save.js` | Lưu, bản dự phòng, mã bể |
| `js/pwa.js`, `sw.js`, `manifest.webmanifest` | Cài vào máy, chạy khi mất mạng, báo bản mới |
| `js/main.js` | Khởi động, tính bù thời gian vắng, âm thanh |

## Nguồn dùng kèm

- [three.js](https://threejs.org) r160, giấy phép MIT (`js/three-LICENSE.txt`).
- Phông chữ [Be Vietnam Pro](https://github.com/bettergui/BeVietnamPro), giấy phép OFL 1.1 (`font/OFL.txt`).
