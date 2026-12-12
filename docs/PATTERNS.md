# Cách giải chuẩn

| Vấn đề | Cách giải | File |
|---|---|---|
| Quy tắc nghiệp vụ (tiền, QR, số nhà, điện thoại, quyền) | Viết thuần TypeScript trong `src/core/`, không import React/React Native, để dùng lại cho Zalo Mini App | `src/core/*` |
| Kiểm tra dữ liệu nhập | Zod schema trong `src/core/schemas.ts`; thông báo lỗi là key trong `errors.json` | `src/core/schemas.ts` |
| Giới hạn (số hộ, độ dài, số tiền) | Hằng số `LIMITS`, database dùng cùng con số | `src/core/limits.ts` |
| Ai được làm gì | `can(role, action)`; database có policy tương ứng | `src/core/roles.ts`, migration |
| Lỗi | `toAppError()` đổi lỗi database/mạng/form thành key | `src/lib/errors.ts` |
| Chữ hiển thị | `t('key')`; ESLint chặn chữ viết cứng trong màn hình | `src/locales/<lang>/*.json` |
| Ngôn ngữ | Mặc định tiếng Việt; `useAppLanguage()` áp ngôn ngữ đã lưu hoặc của máy | `src/hooks/use-app-language.ts` |
| Tiền, ngày, giờ | `formatMoney`, `formatDate`, `formatTime` | `src/lib/format.ts` |
| Lưu trên máy | `storage.get/set/remove` + `STORAGE_KEYS` | `src/lib/storage.ts` |
| Ghi log | `logger` (không ghi tên, số điện thoại) | `src/lib/logger.ts` |
| Gọi máy chủ | `getSupabase()`, chỉ gọi trong `features/<x>/api.ts` | `src/lib/supabase.ts` |
| Trang công khai | Hàm `public_group(slug)` và `public_acknowledge(...)`, không bao giờ trả tên/số điện thoại | migration |
| Ghi offline không bị trùng | Mỗi bản ghi có `client_id` tạo trên máy, unique ở database | migration |
| Dấu vết sửa sổ | Trigger `audit_money` ghi `audit_log` cho lần nộp và khoản chi | migration |

## Thuật ngữ

| Tiếng Việt (trên màn hình) | Trong code | English |
|---|---|---|
| Tổ | group | Group |
| Tổ trưởng | leader | Group leader |
| Người giúp việc | helper | Helper |
| Hộ | household | Household |
| Số nhà | houseNo | House number |
| Người nhận thay | proxy phone | Relative's phone |
| Khoản thu | collection | Collection |
| Mỗi hộ nộp / Tuỳ tâm | fixed / voluntary | Each household pays / Any amount |
| Lần nộp | payment | Payment |
| Không thu nhà này | exemption | Exempt |
| Khoản chi | expense | Expense |
| Thông báo | notice | Notice |
| Nhà tôi đã biết | acknowledgement | Seen |
| Mã tổ | group code | Group code |
