# Việc chung: lấy ý kiến, lịch trực, sổ hiếu hỉ

Ngày 12/12/2026. Ba phần đặc tả bản đầu để "bản sau", người dùng chọn làm luôn ("1,2,3 nhé").
Cả ba nằm ở tab thứ tư **Việc chung**, cạnh Thông báo, Quỹ, Hộ dân.

## 1. Lấy ý kiến

**Để làm gì:** tổ cần các nhà đồng ý trước khi làm việc chung (lắp camera, sơn lại cầu thang, đổi giờ đổ rác). Hôm nay tổ hỏi trong nhóm Zalo, tin trôi mất, không biết bao nhiêu nhà đã trả lời.

- Tổ trưởng hoặc người giúp việc viết câu hỏi, thêm vài dòng giải thích nếu cần.
- Các lựa chọn mặc định "Đồng ý" và "Không đồng ý"; sửa được, từ 2 đến 6 lựa chọn.
- Hạn trả lời (tuỳ chọn). Hết hạn thì tự đóng; tổ trưởng cũng đóng sớm hoặc mở lại được.
- Mỗi nhà một phiếu. Nhà chọn số nhà rồi gõ 4 số cuối điện thoại, như khi xác nhận đã đọc thông báo; sai 5 lần thì khoá 10 phút (dùng chung một chỗ đếm).
- Đổi ý được cho tới khi đóng: chọn lại, phiếu cũ được thay.
- Nhà không dùng điện thoại: tổ trưởng "Ghi hộ" theo lời nhà đó nói, có đánh dấu là ghi hộ.
- **Phiếu kín với các nhà:** trang công khai chỉ hiện số phiếu mỗi lựa chọn và số nhà đã trả lời, không hiện nhà nào chọn gì. Tổ trưởng và người giúp việc thấy từng nhà.
- Kết quả trên trang công khai: tổ trưởng chọn "hiện ngay" hoặc "chỉ hiện khi đã đóng" (mặc định).
- Gửi link câu hỏi vào nhóm Zalo bằng nút chia sẻ sẵn có.

**Khác chỗ khác:** bình chọn của Zalo không biết ai là nhà nào và một nhà nhiều người bấm thì thành nhiều phiếu. Ở đây mỗi số nhà đúng một phiếu, gắn với danh sách hộ của tổ.

## 2. Lịch trực

**Để làm gì:** chia lượt trực vệ sinh hành lang, quét sân, trực đêm cho từng nhà, không phải viết tay rồi chụp ảnh gửi nhóm.

- Tạo lịch: tên ("Trực vệ sinh hành lang"), ngày lượt đầu, lặp mỗi 1, 2 hoặc 4 tuần, mấy nhà một lượt (1–5).
- Các nhà đi lần lượt theo thứ tự số nhà. Bỏ ra những nhà không trực (người già ở một mình, nhà đi vắng lâu).
- Đổi lượt: bấm một lượt, chọn lại các nhà của lượt đó (khi hai nhà đổi cho nhau).
- Đánh dấu "Đã làm". Lượt đã đánh dấu giữ nguyên danh sách nhà lúc đó, kể cả khi sau này thêm bớt hộ.
- Thêm hay bớt hộ thì các lượt chưa làm được chia lại theo danh sách mới.
- Trang công khai hiện 3 lượt sắp tới, chỉ số nhà.
- Chia sẻ lịch vào nhóm Zalo.
- Tối đa 10 lịch một tổ.

Quy tắc chia lượt nằm ở `src/core/duty.ts`, có phép thử.

## 3. Sổ hiếu hỉ

**Để làm gì:** tổ đi viếng, đi mừng các nhà trong tổ. Cần nhớ nhà nào tổ đã đi, đi bao nhiêu, để công bằng giữa các nhà và khớp với sổ quỹ.

- Ghi một việc: việc hiếu hay việc hỉ, nhà số mấy, ngày, ghi chú ngắn ("Mừng thọ cụ ông 80"), số tiền tổ đi (tuỳ chọn).
- Số tiền điền sẵn bằng lần trước tổ đi cùng loại việc, để các nhà như nhau.
- Bật "Chi từ quỹ tổ" (mặc định bật khi có số tiền): app tự ghi một khoản chi "Viếng nhà số 16" hoặc "Mừng nhà số 9" vào sổ quỹ. Khoản chi đó hiện trên trang công khai như mọi khoản chi khác, chỉ có số nhà.
- Sổ hiếu hỉ (ghi chú, loại việc) chỉ tổ trưởng và người giúp việc xem, không lên trang công khai.
- Sổ chỉ ghi việc gì và số tiền chung của tổ. Không có ô lý do mất hay bệnh tật; dòng nhắc dưới ô ghi chú: "Chỉ ghi việc gì, không ghi lý do mất hay bệnh tật." (theo Luật Bảo vệ dữ liệu cá nhân, xem `du-lieu-cac-nha.md`).
- Xoá một việc thì khoản chi đi kèm cũng xoá; có nút Hoàn tác.

## Ai làm được gì

| Việc | Tổ trưởng | Người giúp việc |
|---|---|---|
| Tạo câu hỏi, đóng, mở lại, ghi hộ | Có | Có |
| Xoá câu hỏi | Có | Không |
| Tạo, sửa lịch trực, đổi lượt, đánh dấu đã làm | Có | Có |
| Xoá lịch trực | Có | Không |
| Ghi việc hiếu hỉ | Có | Có |
| Xoá việc hiếu hỉ | Có | Không |

## Giới hạn

- Câu hỏi tối đa 160 ký tự, mỗi lựa chọn 60 ký tự, 2–6 lựa chọn.
- 10 lịch trực một tổ, 1–5 nhà một lượt.
- Ghi chú hiếu hỉ tối đa 100 ký tự.

## Không làm lần này

- Nhắc từng nhà đến lượt trực bằng tin nhắn (cần phần báo tin tới từng nhà, để bản sau).
- Gom tiền các nhà góp riêng khi có việc hiếu hỉ (dùng khoản thu tự nguyện sẵn có).
