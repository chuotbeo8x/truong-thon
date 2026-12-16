# Trưởng Thôn

**Là gì:** sổ tay của tổ trưởng (tổ dân phố, khu tập thể, tổ liên gia). Thu quỹ, báo tin, giữ sổ ở một chỗ; hộ dân xem qua một đường link gửi trong nhóm Zalo, không cần cài app hay tạo tài khoản.

**Cho ai:** tổ trưởng và người giúp việc (tổ phó, thủ quỹ) đăng nhập bằng Google. Hộ dân và con cháu chỉ mở link.

**Tính năng bản đầu** (đặc tả đầy đủ: `docs/features/ban-dau.md`):

- Tạo tổ, nhập danh sách hộ (gõ tay hoặc dán từ Excel), mời người giúp việc.
- Khoản thu cố định hoặc tuỳ tâm, mã QR VietQR ghi sẵn số nhà; ghi đã nộp, không thu, khoản chi có ảnh hoá đơn.
- Trang công khai: thông báo và sổ quỹ, chỉ hiện số nhà.
- Thông báo có nút "Nhà tôi đã biết" (xác nhận bằng 4 số cuối điện thoại), danh sách nhà chưa biết, in ra giấy.
- Ghi được khi mất mạng; xuất Excel; chuyển quyền tổ trưởng; gộp danh sách.

**Không làm:** nhân khẩu, căn cước, sức khoẻ, hộ nghèo; nhận tiền qua app; chat.

**Tổ dùng thử đầu tiên:** tập thể Thanh Niên Xung Kích.

**Trạng thái:** đã chuyển sang kiến trúc Firebase (Auth, Firestore, Cloud Functions v2 vùng `asia-southeast1`, Storage, Hosting, FCM Web Push) và giao diện ưu tiên hộ dân mở link ngay tại `/` (xem `docs/PROGRESS.md`).
