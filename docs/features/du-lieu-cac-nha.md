# Dữ liệu của các nhà

**Để làm gì:** từ 01/01/2026, Luật Bảo vệ dữ liệu cá nhân (91/2025/QH15) và Nghị định 356/2025 thay Nghị định 13/2023. Tổ lưu tên, số nhà, số điện thoại của các nhà nên cần báo cho các nhà biết tổ lưu gì, ai xem, để làm gì, và xoá khi nhà yêu cầu. Đây là đọc nhanh tóm tắt luật, chưa phải ý kiến luật sư.

App cố ý giữ ít: không có căn cước, ngày sinh, sức khoẻ, hộ nghèo hay thu nhập. Trang công khai chỉ hiện số nhà.

## 1. Trang "Dữ liệu của các nhà"

Một trang ngắn, chữ dễ hiểu, cùng nội dung ở hai chỗ:

- Trang công khai: `/t/[slug]/du-lieu`. Mở từ dòng cuối trang của tổ, và từ nút "Xem tổ lưu gì về nhà mình" trong ô đồng ý lần đầu (khi nhà bấm "đã biết" hay chọn ý kiến).
- Cài đặt tổ > Dữ liệu của các nhà (`/g/[groupId]/settings/privacy`): thêm dòng ai đã xác nhận báo các nhà, ngày nào, và nút "Gửi trang này cho các nhà" (Zalo, tin nhắn).

Nội dung:

| Mục | Nói gì |
|---|---|
| Tổ lưu gì | Số nhà; tên người đại diện; số điện thoại của nhà và người nhận tin thay; nhà đã nộp quỹ, đã biết tin, đã chọn ý kiến nào; việc hiếu hỉ tổ đã đến (chỉ việc gì và số tiền). Không lưu căn cước, ngày sinh, sức khoẻ, thu nhập. |
| Ai xem được | Chỉ tổ trưởng và người giúp việc thấy tên, số điện thoại. Trang của tổ chỉ hiện số nhà. |
| Để làm gì | Báo tin, ghi sổ quỹ, chia việc chung. Không dùng vào việc khác, không đưa cho ai khác. |
| Giữ bao lâu | Khi nhà còn trong tổ. Xoá nhà khỏi app thì tên và số điện thoại mất hẳn; sổ quỹ chỉ còn số nhà. |
| Muốn sửa hay xoá | Nhắn tổ trưởng; tổ trưởng xoá được ngay trong app. |

## 2. Tổ trưởng xác nhận đã báo các nhà

- Trước khi thêm nhà đầu tiên (thêm từng nhà hoặc dán từ Excel), app hiện màn "Trước khi thêm nhà": một câu nói tổ sẽ lưu gì, nút xem trang báo cho các nhà, ô tick "Tôi đã báo các nhà trong tổ biết tổ lưu gì và để làm gì", nút Tiếp tục.
- Chỉ tổ trưởng xác nhận được. Người giúp việc thấy câu "Tổ trưởng cần xác nhận đã báo các nhà trước khi thêm nhà."
- Lưu ai xác nhận và lúc nào (giờ lấy ở nơi lưu, không lấy giờ trên máy). Xác nhận một lần cho cả tổ; đã xác nhận thì không sửa, không xoá được.
- Cũng xác nhận được ở Cài đặt tổ > Dữ liệu của các nhà.
- Tổ mẫu coi như đã xác nhận.

## 3. Sổ hiếu hỉ

Chỉ ghi việc gì và số tiền chung, không có ô lý do mất hay bệnh tật (xem `viec-chung.md`).

## Lưu ở đâu

- Bảng `groups`: thêm `household_notice_at`, `household_notice_by`. Trigger `stamp_household_notice` tự ghi giờ và người, giữ nguyên lần đầu.
- Thêm nhà khi tổ chưa xác nhận: lỗi `household_notice_needed`.

## Chưa làm

- Ghi lại từng nhà đã đọc trang này (hiện có sẵn "đồng ý lần đầu" khi nhà bấm "đã biết" hoặc chọn ý kiến).
- Cho nhà tự bấm xin xoá trên trang công khai.
