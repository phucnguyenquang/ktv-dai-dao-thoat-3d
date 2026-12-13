# KTV Đại Đào Thoát 3D (Bản FPS Hành Động)

[Chơi ngay trên GitHub Pages](https://phucnguyenquang.github.io/ktv-dai-dao-thoat-3d/) · [Nhật ký phiên bản](CHANGELOG.md)

Trong ví chỉ còn **47.000đ**. Chọn Phúc, Gà hoặc Bon để tìm đường từ phòng VIP 303 xuống sảnh và thoát khỏi quán trước khi hết giờ. Cả năm quán đều có ba tầng. Bạn có thể chuyển giữa góc nhìn thứ nhất và góc nhìn 45° ngay trong trận.

## Điểm mới ở bản 3.1.1

- **Chuyển tầng cầu thang mượt 60 FPS**: Cố định cụm đèn trong màn chơi, khởi động trước shader/âm thanh ngay tại sảnh và tái sử dụng chất liệu PBR giữa 5 quán giúp xuống cầu thang, đổi quán và chơi lại không còn khựng hình.

## Điểm mới ở bản 3.1.0

- **Ba nhân vật chính** xuất hiện trên bục chọn nhân vật. Vòng vàng đánh dấu người bạn đã chọn. Màu tay áo và cổ tay áo cũng thay đổi theo nhân vật khi chơi ở góc nhìn thứ nhất.
- **Mười hai NPC** có tạo hình riêng. Trang phục và phụ kiện giúp bạn phân biệt sáu người hỗ trợ với sáu người truy đuổi.
- **Ba tầng** có những điểm mốc dễ nhận ra, từ màn hình karaoke ở phòng VIP đến quầy bar và đèn chùm ở sảnh. Ở góc nhìn 45°, phần tường và khung cửa che khuất nhân vật sẽ mờ đi.
- Trò chơi giảm chi tiết của NPC và nội thất ở xa, đồng thời chỉ bật cụm đèn trần của tầng hiện tại. Luật chơi, chỉ số và cách tính điểm vẫn giữ nguyên.

## Tiếp tục phát triển

Đọc [hướng dẫn làm việc](AGENTS.md#resume-a-development-window) và [bảng bàn giao](docs/TRACKER.md#resume-here). Với Node.js 24 trở lên, bạn có thể kiểm tra tiến độ trước khi cài các gói phụ thuộc.

```sh
git status -sb
npm run resume
```

## Cách chơi (FPS mặc định)

Vào game là **Góc nhìn thứ nhất (FPS)** ngay lập tức (có thể đổi sang **Góc nhìn 45°** tại Sảnh hoặc Menu Tạm dừng `Esc`). Hỗ trợ chỉnh **Độ sáng (`80–150%`)**, **Độ nhạy**, **Mini-Radar** và **Giảm chuyển động** trong Cài đặt.

- **Di chuyển & Ngắm nhìn**: `WASD` + Chuột (hoặc cần ảo trái + vuốt nửa phải trên điện thoại).
- **Nhặt vũ khí tự động (2 ô)**: Lướt ngang **Micro Karaoke, Chậu hoa KTV, Chai bia (vỡ thành Cổ chai sắc!), Xô đá, Đĩa trái cây, Bình Shisha, Ghế bar, Chân micro đứng, Bình chữa cháy, Dùi cui bảo vệ** sẽ tự động trang bị vào ô trống. Đổi ô bằng **`Q` / Lăn chuột / `1–2`**.
- **Đánh cận chiến (`Chuột trái` / `F`)**: Vung vũ khí trên tay FPS. **Giữ chuột trái** tung **Đòn Tụ Lực** phá giáp; đánh khi đang nhảy Parkour tung **Bay Đạp Không Trung**; đánh khi địch sắp vung tay tung **Phản Đòn Hoàn Hảo** (tước dùi cui Bảo vệ!); đánh địch sắp gục tung **Chốt Hạ (`+15 HP`)**!
- **Ném vũ khí (`Chuột phải` / `G`)**: Ném kết liễu gây sát thương lớn & tạo vùng hiệu ứng (khói Shisha, bọt chữa cháy, vỡ gốm Chậu hoa, vũng bia giật điện, hoặc **ném lên trần làm rụng Quả cầu Disco `95 DMG`**!).
- **Cú Đá Thành Long (`C`)**: Đạp bung cửa khóa trúng mặt địch phía sau, phá thế đỡ Bảo vệ, hoặc sút văng xe đẩy & chậu hoa!
- **Tương tác (`E`)**: Sập cửa đôi `2,4s`, nhờ 6 NPC hỗ trợ (`0Đ` đền bù), quẩy Quầy DJ, đưa thẻ đen (Bon), giao khay cải trang, hoặc đổi vũ khí thủ công khi đầy 2 ô.
- **Nhảy Parkour (`Shift` / `V`)** & **Chiêu Đại Gia (`Space`)**.
- **Hạ gục (K.O.) & Hồi sinh `60s`**: Cả 6 kẻ truy đuổi lẫn 6 NPC đều có thanh máu trên đầu và đều có thể bị hạ gục → rơi vũ khí + đồ hồi máu, sau **60 giây** sẽ tỉnh lại ở `70% HP` tiếp tục truy đuổi!
- **Xếp hạng `S+`**: **BÓNG MA KHÔNG DẤU VẾT** (`0Đ` thiệt hại), **CHIẾN THẦN KTV SÀI GÒN** (hạ gục áp đảo), hoặc **THÀNH LONG SÀI GÒN** (combo môi trường), kèm xuất **Hóa đơn PNG 2.0** & link thách đấu `#run=`.

## Phát triển

Yêu cầu Node.js 24+.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

- `npm test` — chạy toàn bộ 43 bài kiểm thử mô phỏng 3D (`sim3d.test.ts`).
- `npm run build` — kiểm tra TypeScript, dựng bản phát hành và chạy `audit.mjs`.
- `KTV3D_URL=http://127.0.0.1:5173/ npx playwright test browser3d.spec.ts` — kiểm thử WebGL trên Google Chrome. Đặt thêm `KTV3D_SHOT_DIR` theo [hướng dẫn QA](docs/QA.md#repeatable-checks) để chạy đủ 8 bài kiểm thử và lưu ảnh ngoài thư mục dự án.

## Tài liệu dự án

| Bạn muốn làm gì? | Tài liệu |
| --- | --- |
| Quy tắc làm việc cho agent | [AGENTS.md](AGENTS.md) |
| Luật chơi FPS 3D, HP/KO, kho vũ khí & 8 cơ chế fighter | [Thiết kế game 3D](docs/GAMEPLAY.md) |
| Kiến trúc kỹ thuật, bản đồ 28×28m, ánh sáng & gỡ lỗi | [Hướng dẫn phát triển](docs/DEVELOPMENT.md) |
| Pipeline model `.glb` & vật liệu PBR | [Tài nguyên 3D](docs/ASSETS_3D.md) |
| Kiểm thử WebGL & phát hành Pages | [Kiểm thử và phát hành](docs/QA.md) |
| Theo dõi công việc & bàn giao | [Bảng theo dõi](docs/TRACKER.md) |
| Lịch sử thay đổi | [Nhật ký thay đổi](CHANGELOG.md) |
