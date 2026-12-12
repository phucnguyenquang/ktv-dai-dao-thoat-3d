# KTV Đại Đào Thoát 3D

Phiên bản 3D Diorama góc nhìn nghiêng 45° theo phong cách **Realistic PBR** của *KTV Đại Đào Thoát* — chạy trốn qua tòa nhà karaoke **3 tầng** với sàn đá hoa cương phản chiếu neon, nhảy vượt ghế sofa/bàn kính (**Vaulting**), đóng sập cửa phòng VIP chặn rượt đuổi (**Interactive 3D Doors**), đèn pin đổ bóng thật và hóa đơn trốn thoát PNG.

## Cách chơi

- **Di chuyển**: `WASD` / Phím mũi tên (hoặc cần ảo trên điện thoại).
- **Nhảy vượt vật cản (Vault)**: `Shift` hoặc `V` (hoặc nút **Nhảy** khi sát sofa, bàn kính, dây nhung).
- **Tung chiêu đại gia**: `Space` (đạt chuỗi nhặt đồ `×2` sẽ sạc lại chiêu 1 lần!).
- **Đóng sập cửa / Tương tác NPC**: `E` (đóng sập cửa bản lề sau lưng để chặn kẻ truy đuổi `2,2s`, hoặc nhờ chị em KTV hỗ trợ).
- **Tạm dừng**: `Esc`.

## Phát triển

Yêu cầu Node.js 24+.

```sh
npm ci
npm run dev
```

- `npm test` — chạy toàn bộ kiểm thử mô phỏng 3D đa tầng (`sim3d.test.ts`).
- `npm run build` — kiểm tra TypeScript, dựng bản phát hành và chạy `audit.mjs`.
- `npx playwright test browser3d.spec.ts` — kiểm thử WebGL trên Google Chrome (khi dev server chạy ở cổng 5173).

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
