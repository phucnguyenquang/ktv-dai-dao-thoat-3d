# KTV Đại Đào Thoát 3D

Phiên bản 3D Diorama góc nhìn nghiêng 45° & Góc nhìn thứ nhất theo phong cách **Realistic PBR** của *KTV Đại Đào Thoát* — chạy trốn qua **5 quán karaoke 3 tầng** (từ *Quán Hẻm 4,88 triệu* tới *Đế Vương Penthouse 128,88 triệu*) với sàn đá hoa cương phản chiếu neon, nhảy vượt ghế sofa/bàn kính (**Vaulting**), đóng sập cửa bản lề 3D chặn truy đuổi (**Interactive 3D Doors**), chuỗi **combo đập quán liên hoàn** (vũng bia + cầu dao giật điện, đóng băng thang cuốn, xe đẩy tông bung cửa, quầy DJ Vinahouse), nội tại riêng cho từng đại gia, **Độ khó Lý Do Chưa Trả**, đua bóng ma cá nhân (**Ghost Runner**), link thách đấu `#run=` và **hóa đơn nhiệt PNG 2.0 kèm ảnh CCTV hiện trường**.

## Tiếp tục phát triển

**For any AI agent** — Read [AGENTS.md](AGENTS.md#resume-a-development-window) and [the live handoff](docs/TRACKER.md#resume-here). Run `npm run resume` to see the current window, acceptance criteria and next action. No previous chat or installed dependencies are needed.

Dự án dùng **Three.js** và đã hoàn tất toàn bộ 20 phiên phát triển kèm bản nâng cấp **Indie Mastery** (12/12 nhân vật `.glb` 13 xương có skin, 5 quán, combo tương tác môi trường, âm thanh KTV có reverb & mưa Sài Gòn, hóa đơn CCTV). Mở đúng thư mục chứa thay đổi mới nhất. Nếu chuyển máy, cần mang theo cả các tệp chưa đưa vào Git.

```sh
git status -sb
npm run resume
```

Lệnh này chỉ đọc thông tin. Nếu không có terminal, xem [bảng bàn giao](docs/TRACKER.md#resume-here) và mục nghiệm thu tương ứng. Để tiếp tục trong cuộc trò chuyện mới, gửi yêu cầu sau.

> Đọc AGENTS.md và docs/TRACKER.md. Tiếp tục phiên hiện tại từ bước chưa hoàn thành, kiểm thử và cập nhật bàn giao trước khi dừng. Giữ nguyên các thay đổi khác, không đẩy mã hay triển khai.

## Cách chơi

Trên máy tính, bật **Góc nhìn thứ nhất** ở góc trên bên phải rồi chọn **Bắt đầu với chuột**. Di chuột để nhìn quanh, dùng W/S để tiến lùi và A/D để đi ngang. Mũi tên xanh phía dưới chỉ hướng đi. Nhấn Esc để tạm dừng và thả chuột. Chọn **Chạy tiếp** để khóa chuột lại hoặc **Chơi tiếp ở góc nhìn 45°** để giữ nguyên lượt chơi nếu trình duyệt từ chối khóa chuột.

Trên màn hình cảm ứng, bật **Góc nhìn thứ nhất** rồi chạm **Bắt đầu**. Dùng cần bên trái để di chuyển, vuốt bên phải để nhìn quanh và chạm các nút hành động. Có thể chỉnh **Độ nhạy**, **Giảm chuyển động** trong phần trợ giúp/tạm dừng và bật thử thách **🔥 Lý Do Chưa Trả** (*Say 70%*, *Mất sẵn 1 dép*, *Cúp điện toàn quán*, *Bộ đàm truy nã*) tại phòng chờ.

- **Di chuyển**: `WASD` / Phím mũi tên (hoặc cần ảo trên điện thoại), hỗ trợ trượt mượt mép cửa & lưu đệm phím `160ms`.
- **Đập / Xô / Ném**: `F` hoặc chuột trái. Nếu đang cầm đồ thì ném; còn lại là đẩy lùi theo hướng nhìn, đập bàn kính VIP, cầu dao (kích hoạt **giật điện vũng bia!**), dàn loa hoặc quầy DJ.
- **Nhảy vượt vật cản (Vault)**: `Shift` hoặc `V` (hoặc nút **Nhảy**). **Phúc** có nội tại *Parkour nối đà* hồi nhanh 2× và tăng tốc +35% sau khi nhảy.
- **Tung chiêu đại gia**: `Space` (đạt chuỗi nhặt đồ `×2` sẽ sạc lại chiêu 1 lần!). **Gà** hét & nhặt micro vàng làm vỡ bàn kính VIP gần đó.
- **Tương tác / Sập cửa / Nhặt đồ / Đẩy xe phục vụ / Thẻ đen / Giao khay**: `E` — đóng sập cửa bản lề `2,2s`, nhặt đồ gần nhất, đẩy xe phục vụ (tông bung cả cửa khóa!), kích hoạt quầy DJ Tầng 2, nhờ chị em KTV hỗ trợ, **Bon** đưa *Thẻ đen pha-ke* dụ đối thủ cúi chào 1 lần/tầng (`0Đ` thiệt hại), hoặc giao khay cải trang khi mặc tạp dề.
- **Xếp hạng & Chia sẻ**: Thoát sạch `0Đ` để nhận dấu **S+ BÓNG MA KHÔNG DẤU VẾT** hoặc tạo chuỗi combo đập quán **S+ THÀNH LONG SÀI GÒN**, lưu **Hóa đơn PNG 2.0 kèm ảnh CCTV hiện trường**, và chép link `#run=` để thách đấu bạn bè.
- **Tạm dừng**: `Esc`.

## Phát triển

Yêu cầu Node.js 24+.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

- `npm test` — chạy toàn bộ kiểm thử mô phỏng 3D đa tầng (`sim3d.test.ts`).
- `npm run build` — kiểm tra TypeScript, dựng bản phát hành và chạy `audit.mjs`.
- `KTV3D_URL=http://127.0.0.1:5173/ npx playwright test browser3d.spec.ts` — kiểm thử WebGL trên Google Chrome (khi dev server chạy ở cổng 5173).

## Tài liệu dự án

| Bạn muốn làm gì? | Tài liệu |
| --- | --- |
| Quy tắc làm việc cho agent | [AGENTS.md](AGENTS.md) |
| Luật chơi 3D, 3 tầng, vaulting & cửa | [Thiết kế game 3D](docs/GAMEPLAY.md) |
| Kiến trúc kỹ thuật, PBR & gỡ lỗi | [Hướng dẫn phát triển](docs/DEVELOPMENT.md) |
| Pipeline model `.glb` & vật liệu PBR | [Tài nguyên 3D](docs/ASSETS_3D.md) |
| Kiểm thử WebGL & phát hành Pages | [Kiểm thử và phát hành](docs/QA.md) |
| Theo dõi công việc & lỗi | [Bảng theo dõi](docs/TRACKER.md) |
| Lịch sử thay đổi | [Nhật ký thay đổi](CHANGELOG.md) |
