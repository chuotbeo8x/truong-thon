# Tiến độ

## Đang dở

- Mọi sửa đổi rà soát bảo mật, nghiệp vụ, UI/UX và cấu hình build GitHub Pages đang nằm trên nhánh `feat/rebuild-v1` (chưa đẩy/merge lên `main`).
- Cần chạy migration mới `supabase/migrations/20261215000000_harden_rls_and_rpcs.sql` trên dự án Supabase thật / VPS và cấu hình biến môi trường (`EXPO_PUBLIC_*`) nếu triển khai bản nối server lên GitHub Pages.

## Việc tiếp theo

1. Đẩy/merge nhánh `feat/rebuild-v1` khi sẵn sàng thay thế site GitHub Pages hiện tại.
2. Chạy `20261215000000_harden_rls_and_rpcs.sql` trên Supabase/VPS và cài Supabase trên VPS theo `deploy/vps/README.md` nếu dùng VPS riêng.
3. Màn kitchen-sink cho bộ component.
4. Nối Sentry trong `src/lib/logger.ts` trước khi phát hành.

## Đã xong

- 12/12/2026: Bỏ bản thử cũ, dựng khung Expo (SDK 58, Expo Router, TypeScript strict), xuất web chạy được.
- 12/12/2026: Phần lõi `src/core/`: tính quỹ, mã VietQR, nội dung chuyển khoản, dán Excel, kiểm 4 số cuối, khoá 10 phút, quyền theo vai trò, schema form. 43 phép thử.
- 12/12/2026: Database `supabase/migrations/20261212000000_init.sql`: 12 bảng đều bật phân quyền theo dòng, trang công khai qua hàm, nhật ký sửa, khoá khoản thu, giới hạn. 28 phép thử trên Postgres (`npm run test:db`).
- 12/12/2026: Tiếng Việt và tiếng Anh, kiểm thiếu key (`npm run check-i18n`), ESLint chặn chữ viết cứng.
- 12/12/2026: Bộ cài máy chủ `deploy/vps/`: cấu hình đi qua Traefik, khóa cổng cơ sở dữ liệu, script tạo bảng (đã thử trên Postgres), hẹn giờ xóa tổ quá 30 ngày, sao lưu mỗi đêm giữ 14 ngày.
- 12/12/2026: Dựng màn hình trên dữ liệu mẫu tổ TNXK: đăng nhập, danh sách tổ, tạo tổ, thông báo (viết, xem ai đã biết, báo tận nơi, in A4), hộ (thêm, sửa, xoá có hoàn tác, dán từ Excel), quỹ (khoản thu, ghi nộp, miễn thu, khoá sổ, khoản chi), cài đặt tổ (tài khoản nhận quỹ, người giúp việc, xoá tổ), trang công khai (thông báo, xác nhận bằng 4 số, mã QR nộp quỹ riêng từng nhà). Bản xem thử trên điện thoại: https://claude.ai/artifact/SdRU2PbLiFkT7SQZkf1TrB
- 12/12/2026: Làm đẹp toàn bộ giao diện (màu, phông, biển số nhà, thẻ trắng, số dư quỹ). Bản thử cùng link trên.
- 12/12/2026: Thiết kế lại phần nhìn cho ra dáng app (dải xanh đầu màn, thẻ nổi, icon).
- 12/12/2026: Làm 7 việc tổ còn thiếu theo đặc tả: sửa số tiền có nhật ký, ảnh hoá đơn, gửi Zalo từng thông báo và khoản thu, ghi khi mất mạng, xuất Excel, chuyển quyền tổ trưởng, lấy lại tổ đã xoá. Bản thử cùng link.
- 12/12/2026: Màn nhận lời mời người giúp (`/moi/[token]`): xem tên tổ, nhập tên trong tổ, bấm Vào tổ. Hàm `invitation_preview` cho người chưa vào tổ xem tên tổ; lời mời của tổ đã xoá không dùng được. 66 phép thử. Đã đẩy lên nhánh `feat/rebuild-v1`.
- 12/12/2026: Thu theo chỉ số (tiền nước, điện chung), đặc tả `docs/features/thu-theo-chi-so.md`: cách thu thứ ba, tổ trưởng lưu khoản thu theo chỉ số (tên, đơn vị, phụ thu theo mỗi đơn vị hoặc mỗi nhà, tiền công người thu), mỗi tháng bấm một nút tạo, số cũ lấy từ tháng trước, ghi chỉ số tính tiền ngay, dư tháng này và dư cộng dồn, QR đúng số tiền từng nhà, bảng chỉ số trên trang các nhà, trang Excel riêng. Database: bảng `meter_templates`, `meter_readings`, hàm `create_meter_month`. Cách tính khớp từng nhà với bảng tháng 11 của tổ TNXK. Đã đẩy lên nhánh feat/rebuild-v1.
- 12/12/2026: Sửa lỗi "Không tìm thấy tổ" khi mở tab Quỹ, Hộ dân trên web. Đã đẩy lên nhánh `feat/rebuild-v1`.
- 12/12/2026: Việc chung, đặc tả `docs/features/viec-chung.md`: tab mới gồm lấy ý kiến (2–6 lựa chọn, hạn trả lời, ẩn hay hiện kết quả, các nhà chọn bằng 4 số cuối, đổi ý được, ghi hộ, kết thúc và mở lại), lịch trực (mỗi 1/2/4 tuần, 1–5 nhà một lượt, bỏ nhà trống, đổi nhà một lượt, đánh dấu đã làm, trang các nhà thấy 3 lượt tới) và sổ hiếu hỉ (chỉ tổ trưởng và người giúp xem, gợi ý số tiền lần trước, chi từ quỹ ghi luôn khoản chi, xoá có hoàn tác). Database: bảng `polls`, `poll_votes`, `duty_rosters`, `family_events`, hàm `public_vote`, `check_house` dùng chung với "đã biết". Đã đẩy lên nhánh feat/rebuild-v1.
- 12/12/2026: Dữ liệu của các nhà, đặc tả `docs/features/du-lieu-cac-nha.md`: trang báo các nhà tổ lưu gì, ai xem, để làm gì, giữ bao lâu, cách xin xoá (mở từ trang của tổ, ô đồng ý lần đầu và Cài đặt tổ, gửi được qua Zalo); tổ trưởng tick xác nhận đã báo các nhà trước khi thêm nhà đầu tiên, lưu ai và lúc nào; sổ hiếu hỉ nhắc không ghi lý do mất hay bệnh tật. Đã đẩy lên nhánh feat/rebuild-v1.
- 12/12/2026: Ba tình huống còn thiếu trong đặc tả: hai người cùng ghi một nhà thì người sau thấy ai ghi, lúc nào, bao nhiêu và bấm sửa được (mỗi lần nộp lưu ai ghi, lúc nào); người giúp bị bỏ mở lại tổ thấy "Bạn không còn trong tổ này" (bảng `former_members`, hàm `group_status`); ảnh hoá đơn gửi sau khoản chi, mất mạng thì khoản chi vẫn lưu và ảnh chờ trên máy, có mạng tự gửi. Đã đẩy lên nhánh feat/rebuild-v1.
- 13/12/2026: Nối app với dự án Supabase thật (`src/data/supabase/`): app dùng dự án trong `.env.local`, không có thì dùng tổ mẫu; bản dùng thử build với `EXPO_PUBLIC_DATA=demo`. Đăng nhập Google (web chuyển trang, điện thoại mở trình duyệt), ảnh biên lai vào kho `receipts`. Migration `20261213000000_fit_app.sql` cho bảng khớp app: khoản chi thuộc quỹ chung, người giúp bỏ được khoản thu ghi nhầm và dấu "đã báo trực tiếp", hoàn tác xoá nhà nối lại các khoản cũ, đưa người giúp trở lại, danh sách tổ đã xoá. Kiểm tra database `supabase/tests/rls2-app-fit.test.sql`. Migration này đã chạy trên dự án thật ngày 13/12. Chưa đẩy lên GitHub.
- 15/12/2026: Rà soát bảo mật, nghiệp vụ & cấu hình GitHub Pages trên nhánh `feat/rebuild-v1`: thêm migration `20261215000000_harden_rls_and_rpcs.sql` + `supabase/tests/rls3-hardening.test.sql` + sửa OAuth/backup trong `deploy/vps/`; giữ `returnTo` khi đăng nhập/OAuth, siết outbox với `isPermanentOutboxError` và retry backoff, thêm `expo-clipboard` + nút chép STK/số tiền/nội dung ở trang công khai; hoàn thiện sửa/xoá thông báo, sửa khoản chi, xoá khoản thu, tìm kiếm hộ, cảnh báo chỉ số bất thường & đếm hộ chưa ghi chuẩn; thêm `app.config.js` + `.github/workflows/deploy-pages.yml` hỗ trợ build web dưới subpath `EXPO_BASE_URL=/truong-thon`.
