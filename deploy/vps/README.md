# Cài máy chủ Trưởng Thôn trên VPS

Máy chủ của app là Supabase tự chạy bằng Docker, đứng sau Traefik có sẵn trên VPS.
Code app không cần sửa: chỉ đổi địa chỉ máy chủ và khóa trong `.env` của app.

Cần có: VPS đã có Docker và Traefik (đang chạy Ghost), 4 GB RAM trống trở lên, khoảng 40 GB ổ trống.

Các file trong thư mục này:

| File                            | Dùng để                                                                                        |
| ------------------------------- | ---------------------------------------------------------------------------------------------- |
| `docker-compose.truongthon.yml` | Cho máy chủ đi qua Traefik, khóa cổng cơ sở dữ liệu, tắt phần không dùng, bật đăng nhập Google |
| `env.truong-thon`               | Các dòng thêm vào cuối `.env` của Supabase                                                     |
| `apply-migrations.sh`           | Tạo bảng và phân quyền của app (chạy lại không sao, file nào chạy rồi thì bỏ qua)              |
| `schedule-cleanup.sql`          | Hẹn giờ xóa hẳn tổ đã xóa quá 30 ngày                                                          |
| `backup.sh`                     | Sao lưu cơ sở dữ liệu và ảnh hóa đơn mỗi đêm, giữ 14 ngày                                      |

## 1. Trỏ tên miền

Tạo bản ghi A cho một tên miền phụ, ví dụ `api.<tên-miền-của-bạn>`, trỏ về IP của VPS.

## 2. Lấy thông tin Traefik đang chạy

```sh
docker ps --format '{{.Names}}' | grep -i traefik
docker inspect <tên-container-traefik> --format '{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}'
docker inspect <tên-container-traefik> --format '{{join .Args "\n"}}' | grep -i 'entrypoints\|certresolver'
```

Ghi lại ba thứ: tên mạng Docker của Traefik, tên entrypoint HTTPS (thường là `websecure`), tên certresolver.
Nếu Traefik cấu hình bằng file `traefik.yml`, xem trong file đó.

## 3. Cài Supabase

Docker đã có sẵn nên bỏ qua bước cài gói:

```sh
cd ~
curl -fsSL https://supabase.link/setup.sh | sh -s -- --skip-deps --project-dir truongthon-supabase
```

Khi được hỏi:

- `SUPABASE_PUBLIC_URL`: `https://api.<tên-miền-của-bạn>`
- `API_EXTERNAL_URL`: nhấn Enter (giữ mặc định)
- `SITE_URL`: địa chỉ trang web của app. Chưa có thì nhập tạm `https://api.<tên-miền-của-bạn>`, sửa sau.
- `PROXY_DOMAIN`: nhấn Enter (giữ `api.<tên-miền-của-bạn>`). Traefik dùng tên này.

Bước này tự tạo mật khẩu và khóa, ghi vào `truongthon-supabase/.env`. Không đưa file này cho ai và không đưa lên GitHub.

## 4. Thêm phần của Trưởng Thôn

```sh
git clone -b feat/rebuild-v1 https://github.com/chuotbeo8x/truong-thon.git ~/truong-thon
cd ~/truongthon-supabase
cp ~/truong-thon/deploy/vps/docker-compose.truongthon.yml .
cat ~/truong-thon/deploy/vps/env.truong-thon >> .env
nano .env
```

Trong `.env`, điền `TRAEFIK_NETWORK`, `TRAEFIK_ENTRYPOINT`, `TRAEFIK_CERTRESOLVER` ở cuối file.
Tìm và đổi ba dòng sau, vì app chỉ đăng nhập bằng Google:

```
ENABLE_EMAIL_SIGNUP=false
ENABLE_PHONE_SIGNUP=false
ENABLE_ANONYMOUS_USERS=false
```

## 5. Chạy

```sh
sh run.sh config add truongthon
docker compose pull
docker compose up -d
docker compose ps
```

Đợi mọi dòng hiện `healthy` (khoảng 1 đến 2 phút).
Mở `https://api.<tên-miền-của-bạn>` để vào trang quản trị Supabase. Tên và mật khẩu là `DASHBOARD_USERNAME`, `DASHBOARD_PASSWORD` trong `.env`.

## 6. Tạo bảng của app và hẹn giờ dọn dẹp

```sh
cd ~/truong-thon
sh deploy/vps/apply-migrations.sh
docker exec -i supabase-db psql -h localhost -U postgres -d postgres < deploy/vps/schedule-cleanup.sql
```

Mỗi lần app có thay đổi cơ sở dữ liệu mới: `git pull` rồi chạy lại `apply-migrations.sh`.

## 7. Sao lưu mỗi đêm

```sh
mkdir -p ~/truongthon-backups
sh ~/truong-thon/deploy/vps/backup.sh ~/truongthon-supabase ~/truongthon-backups
crontab -e
```

Lệnh thứ hai chạy thử một lần. Trong `crontab -e`, thêm dòng (sửa đường dẫn nếu khác):

```
30 2 * * * sh /root/truong-thon/deploy/vps/backup.sh /root/truongthon-supabase /root/truongthon-backups >> /var/log/truongthon-backup.log 2>&1
```

Bản sao lưu nằm trên chính VPS. Nên chép định kỳ ra chỗ khác (máy nhà, Google Drive) để phòng VPS hỏng.

## 8. Nối app vào máy chủ

Trong `.env` của app (ở máy bạn, không đưa lên GitHub):

```
EXPO_PUBLIC_SUPABASE_URL=https://api.<tên-miền-của-bạn>
EXPO_PUBLIC_SUPABASE_ANON_KEY=<giá trị ANON_KEY trong truongthon-supabase/.env>
```

`ANON_KEY` là khóa công khai, được phép nằm trong app. Đừng dùng `SERVICE_ROLE_KEY` hay `SUPABASE_SECRET_KEY` ở app.

## 9. Đăng nhập Google (làm sau)

Tạo OAuth client loại Web trong Google Cloud, thêm địa chỉ chuyển hướng
`https://api.<tên-miền-của-bạn>/auth/v1/callback`. Rồi điền `GOOGLE_ENABLED=true`, `GOOGLE_CLIENT_ID`, `GOOGLE_SECRET`
vào `.env` của Supabase và chạy `docker compose up -d auth`.

## Cập nhật Supabase

Sao lưu trước, rồi trong `truongthon-supabase`:

```sh
sh update.sh --dry-run
sh update.sh
sh run.sh pull && sh run.sh recreate
```
