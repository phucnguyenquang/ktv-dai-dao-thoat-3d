# KTV Đại Đào Thoát 3D (Bản FPS Hành Động)

Phiên bản **First-Person KTV Fighter 3D (Realistic PBR)** của *KTV Đại Đào Thoát* — mặc định chơi ở **Góc nhìn thứ nhất (FPS)** (vẫn giữ chế độ 45° Diorama tùy chọn) trên **5 quán karaoke 3 tầng rộng thoáng (`28×28m`, trần `3,8m`, cửa đôi `2m`, cầu thang chữ S thật không xuyên tường)**. Lướt qua **Micro, Chậu hoa, Chai bia, Ghế bar, Bình chữa cháy, Chân micro đứng…** để **tự động nhặt vào 2 ô vũ khí**, chiến đấu với **thanh máu cho người chơi, địch & toàn bộ NPC**, **hạ gục (K.O.)** cả địch lẫn NPC rơi đồ + hồi máu (tỉnh lại sau `60 giây`), kết hợp **Cú Đá đạp bung cửa**, **Đánh Tụ Lực**, **Phản Đòn tước dùi cui**, **Chốt Hạ hồi máu**, **ném rụng Quả cầu Disco**, **Thanh Độ Quẩy CHÁY PHỐ**, **Mini-Radar tròn**, và **Hóa đơn nhiệt PNG 2.0 kèm ảnh CCTV hiện trường**.

## Tiếp tục phát triển

**For any AI agent** — Read [AGENTS.md](AGENTS.md#resume-a-development-window) and [the live handoff](docs/TRACKER.md#resume-here). Run `npm run resume` to see the current window, acceptance criteria and next action. No previous chat or installed dependencies are needed.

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

- `npm test` — chạy toàn bộ 42 bài kiểm thử mô phỏng 3D (`sim3d.test.ts`).
- `npm run build` — kiểm tra TypeScript, dựng bản phát hành và chạy `audit.mjs`.
- `KTV3D_URL=http://127.0.0.1:5173/ npx playwright test browser3d.spec.ts` — kiểm thử WebGL trên Google Chrome.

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
