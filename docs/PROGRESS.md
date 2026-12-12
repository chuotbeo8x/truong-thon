# Tiến độ

## Đang dở
- Chưa có dự án Supabase thật và chưa cấu hình đăng nhập Google: cần người dùng đồng ý trước khi tạo.

## Việc tiếp theo
1. Tạo dự án Supabase (gói miễn phí), chạy migration, bật đăng nhập Google.
2. Dựng giao diện theo ui-standard (NativeWind + React Native Reusables) và các màn: đăng nhập, tạo tổ, danh sách hộ, dán Excel, quỹ, thông báo, trang công khai.
3. Ghi khi mất mạng (hàng chờ trên máy, gửi lại bằng `client_id`).
4. Xuất Excel, in danh sách A4, thu nhỏ ảnh hoá đơn.
5. Việc xoá hẳn tổ sau 30 ngày: lịch chạy `purge_deleted_groups()` hằng ngày.
6. Nối Sentry trong `src/lib/logger.ts` trước khi phát hành.

## Đã xong
- 12/12/2026: Bỏ bản thử cũ, dựng khung Expo (SDK 58, Expo Router, TypeScript strict), xuất web chạy được.
- 12/12/2026: Phần lõi `src/core/`: tính quỹ, mã VietQR, nội dung chuyển khoản, dán Excel, kiểm 4 số cuối, khoá 10 phút, quyền theo vai trò, schema form. 43 phép thử.
- 12/12/2026: Database `supabase/migrations/20261212000000_init.sql`: 12 bảng đều bật phân quyền theo dòng, trang công khai qua hàm, nhật ký sửa, khoá khoản thu, giới hạn. 28 phép thử trên Postgres (`npm run test:db`).
- 12/12/2026: Tiếng Việt và tiếng Anh, kiểm thiếu key (`npm run check-i18n`), ESLint chặn chữ viết cứng.
