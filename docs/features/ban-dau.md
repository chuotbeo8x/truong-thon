# Đặc tả bản đầu

Bản gốc (trả lời đủ câu hỏi ngày 12/12/2026): Claude Doc "Trưởng Thôn: đặc tả bản đầu", https://claude.ai/artifact/2TG2eF8bpgaL9CmezspBrw

Tóm tắt để làm việc trong code:
- Vai trò: một tổ trưởng, tối đa 10 người giúp việc; hộ dân chỉ xem trang công khai. Bảng quyền: `src/core/roles.ts`.
- Giới hạn: `src/core/limits.ts`.
- Trang công khai chỉ hiện số nhà. Số tiền từng nhà ẩn, trừ khi khoản cố định và tổ trưởng bật hiện.
- Xác nhận "đã biết": 4 số cuối điện thoại của hộ hoặc người nhận thay; sai 5 lần chờ 10 phút; lần đầu tích đồng ý.
- Nội dung chuyển khoản: `<MÃ TỔ> SO <SỐ NHÀ>`, không dấu, tối đa 25 ký tự.
- Xoá hộ: xoá tên, số điện thoại; các lần nộp giữ lại thành "Hộ đã rời".
- Xoá tổ: gõ lại tên tổ; trang tắt ngay; khôi phục được trong 30 ngày.
- Tiêu chí hoàn thành: 15 dòng ở cuối bản gốc.
