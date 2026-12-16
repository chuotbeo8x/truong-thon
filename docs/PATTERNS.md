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
| Gọi máy chủ | `getFirebase()`, chỉ gọi trong `src/data/firebase/*`; nghiệp vụ ghi qua Cloud Functions v2 | `src/lib/firebase.ts`, `functions/src/*` |
| Trang công khai | Snapshot đã lọc PII ở `publicPages/{slug}` + `publicHouses/{slug}` + SEO/Zalo preview qua `publicMeta`, không lộ tên/SĐT/nhà miễn thu | `firestore.rules`, `functions/src/public-snapshot.ts`, `functions/src/public-meta.ts` |
| Thông báo đẩy Web Push | `usePushSubscription` (`src/features/public/public.ts`), `subscribeWebPush`/`subscribeForegroundPush` (`src/lib/push.ts`), worker `public/firebase-messaging-sw.js` | `src/lib/push.ts`, `functions/src/push.ts` |
| Ghi offline không bị trùng | Mỗi bản ghi có `clientId` tạo trên máy, idempotent ở Cloud Functions (`payment`, `billPhoto`, `meterReadings`) | `src/data/outbox.ts`, `functions/src/fund-api.ts` |
| Xoá tự động sau 30 ngày | Cloud Scheduler `purgeExpiredGroups` xoá tổ đã xoá mềm quá 30 ngày cùng toàn bộ subcollection và ảnh Storage | `functions/src/purge-expired.ts` |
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
| Gửi link qua Zalo | `ShareButton url text` (dùng `shareLink`, lỗi thì báo toast) | `src/features/share/share-button.tsx`, `src/lib/share.ts` |
| Ảnh hoá đơn | `pickPhoto('camera' \| 'library')` thu nhỏ dưới 300 KB; `ReceiptPhotoPicker` trong form, `ReceiptPhotos` để xem | `src/lib/photos.ts`, `src/features/fund/receipt-photos.tsx` |
| Ghi khi mất mạng | `sendOrKeep(item, send)`: không có mạng thì giữ trong `outbox` trên máy; `OfflineSync` (gắn ở `_layout`) có mạng thì gửi và báo "Đã gửi xong"; màn hình ghép mục chờ bằng `withPendingCollection` / `withPendingNotice` (`pending: true`), ảnh chờ gửi đếm bằng `pendingPhotoCounts` | `src/data/outbox.ts`, `src/features/offline/` |
| Nhà xác nhận trên trang công khai | `HouseCheck` (chọn số nhà, 4 số cuối, đồng ý lần đầu) dùng chung cho "đã biết" và lấy ý kiến; database dùng chung `check_house()` | `src/features/public/house-check.tsx`, migration |
| Người giúp bị bỏ | `GroupAccessGate` bọc mọi màn của tổ (`g/[groupId]/_layout`), lỗi `removedFromGroup` thì hiện một màn thay cho cả tổ | `src/features/groups/group-access-gate.tsx` |
| Chặn trước khi thêm nhà | `HouseholdNoticeGate` bọc màn thêm nhà và dán danh sách; `NoticeConfirm` (tick + nút) dùng lại ở Cài đặt tổ | `src/features/privacy/` |
| Lượt trực | Không lưu từng lượt: `dutySchedule()` tính từ ngày đầu, chu kỳ, thứ tự số nhà; chỉ lưu lượt đã đổi và lượt đã làm | `src/core/duty.ts` |
| Chọn nhiều số nhà (tổ trưởng) | `HouseGrid` bấm bật tắt biển số | `src/features/community/house-grid.tsx` |
| File Excel | `buildWorkbook(sheets)` (thuần, fflate) + `saveFile(name, bytes, mime)` (web tải về, điện thoại mở menu chia sẻ) | `src/core/xlsx.ts`, `src/lib/save-file.ts`, `src/features/export/export.ts` |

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
| Mỗi hộ nộp / Tuỳ tâm / Theo chỉ số | fixed / voluntary / meter | Each household pays / Any amount / By meter reading |
| Khoản thu đã lưu (Tiền nước) | meter template | Saved collection |
| Ghi chỉ số / Số cũ / Số mới | readings / prev / curr | Enter readings / Old / New |
| Phụ thu | charge | Extra charge |
| Dư tháng này / Dư cộng dồn | surplus | Surplus this month / so far |
| Lần nộp | payment | Payment |
| Không thu nhà này | exemption | Exempt |
| Khoản chi | expense | Expense |
| Thông báo | notice | Notice |
| Nhà tôi đã biết | acknowledgement | Seen |
| Mã tổ | group code | Group code |
| Báo tận nơi | told in person | Told in person |
| Trang các nhà thấy | public page | Public page |
| Khoá sổ | lock | Lock |
| Việc chung | community | Together |
| Lấy ý kiến / Câu hỏi | poll | Question |
| Ghi hộ (ý kiến) | vote in person | Write for them |
| Lịch trực / Lượt | duty roster / turn | Duty rota / Turn |
| Sổ hiếu hỉ / Việc hiếu / Việc hỉ | family events / mourning / celebration | Funerals and celebrations / Funeral / Celebration |
| Dữ liệu của các nhà / Báo các nhà | privacy / household notice | Household data / Houses told |
