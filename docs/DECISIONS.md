# Quyết định

| Ngày | Quyết định | Lý do | Đã loại |
|---|---|---|---|
| 12/12/2026 | Làm link web trước (Expo, xuất web, cài lên màn hình được); Zalo Mini App để sau | Hộ dân mở link trong nhóm Zalo là đủ; mini app cần Zalo duyệt quyền lấy số và OA trả phí để gửi tin | Làm Zalo Mini App ngay |
| 12/12/2026 | Dùng lại repo truong-thon, bỏ bản thử cũ (làm từ AI Studio) | Người dùng chọn | Repo mới |
| 12/12/2026 | Đăng nhập Google cho tổ trưởng và người giúp việc; hộ dân không có tài khoản | Miễn phí, không tốn SMS | Mã SMS |
| 12/12/2026 | Phần quy tắc chung nằm ở `src/core/`, thuần TypeScript | Để mini app sau dùng lại, không phụ thuộc React Native | Đặt rải trong từng `features/` |
| 12/12/2026 | Hộ dân xác nhận "đã biết" bằng 4 số cuối điện thoại của hộ hoặc người nhận thay; sai 5 lần chờ 10 phút | Đủ chống bấm nhầm; nút này không mở ra thông tin gì | Mã OTP, tài khoản cho hộ |
| 12/12/2026 | Trang công khai đọc qua hàm `public_group`, không mở bảng cho khách | Chắc chắn không lộ tên, số điện thoại, nhà được miễn | Policy đọc bảng cho `anon` |
| 12/12/2026 | Trang công khai không cho biết nhà nào được miễn thu, kể cả gián tiếp | Đặc tả: nhà không thu chỉ tổ trưởng và người giúp việc biết | Ẩn nhà miễn khỏi danh sách chọn số nhà ở mã QR |
| 12/12/2026 | Link tổ và mã mời là 16 ký tự ngẫu nhiên từ `gen_random_uuid()` | Không cần extension, khó đoán | pgcrypto |
| 12/12/2026 | Danh sách ngân hàng VietQR để trong code (nguồn api.vietqr.io, đọc 11/12/2026) | Không phụ thuộc dịch vụ ngoài lúc chạy | Gọi API mỗi lần mở |
