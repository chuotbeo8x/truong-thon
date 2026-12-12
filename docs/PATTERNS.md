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
| Dữ liệu cho màn hình | Hook React Query trong `src/features/<x>/`, gọi `data` (giao diện `DataSource`); mọi dữ liệu một tổ nằm dưới key `['g', groupId]` | `src/data/`, `src/features/keys.ts` |
| Sửa dữ liệu một tổ | `useGroupMutation`, tự làm mới tổ, danh sách tổ và trang công khai | `src/features/use-group-mutation.ts` |
| Khung màn hình | `Screen` (vùng an toàn, nút quay lại, chân trang cố định), `Section` | `src/components/ui/screen.tsx` |
| Đang tải / lỗi / trống | `QueryState`, `EmptyState`, `ErrorState`, `ListSkeleton` | `src/components/ui/states.tsx` |
| Ô nhập trong form | `TextField`, `MoneyField`, `DateField`, `BankField`, `SwitchField`, `ChoiceField` với react-hook-form + schema core | `src/components/form/` |
| Báo xong và hoàn tác | `useToast()(message, { action })` | `src/components/ui/toast.tsx` |
| Chọn trong danh sách dài | `Sheet` có ô tìm | `src/components/ui/sheet.tsx` |
| Icon | Thêm vào `src/components/ui/icons.ts`, mỗi icon một file | `src/components/ui/icons.ts` |
| Màu cho chỗ không nhận class (tab, QR) | `useThemeColors()`, `QR_COLORS` | `src/lib/theme.ts` |
| Số nhà | `HousePlate` (vẽ như biển số nhà); trong danh sách dùng `ListItem house="12"` | `src/components/ui/house-plate.tsx` |
| Độ đậm chữ | Chỉ dùng `font-normal`, `font-medium`, `font-semibold`, `font-bold`; mỗi class đổi sang đúng file phông Be Vietnam Pro | `tailwind.config.js` |
| Nền và thẻ | Màn hình `bg-background` (xanh nhạt), thẻ, ô nhập, sheet `bg-surface` (trắng); nền bấm `active:bg-primary/10` | `src/global.css` |
| Đầu màn chính | `Screen brand hero={...}`; trên dải xanh dùng `IconButton tone="onBrand"`, nút `inverse` (trắng) và `onBand` (viền trắng), chữ `text-brand-foreground` | `src/components/ui/screen.tsx` |
| Thẻ và nhóm dòng | `Card`, `PressableCard`, `ListGroup`; chỗ không dùng được component (FlatList) dùng class `SURFACE` | `src/components/ui/card.tsx` |
| Icon đầu thẻ, đầu dòng | `IconTile icon kind`; màu theo loại: thông báo cam, khoản thu xanh lá, khoản chi đỏ hồng, tổ và người giúp tím. `ListItem` và `EmptyState` nhận `kind` | `src/components/ui/icon-tile.tsx` |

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
| Báo tận nơi | told in person | Told in person |
| Trang các nhà thấy | public page | Public page |
| Khoá sổ | lock | Lock |
