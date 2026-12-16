# Trưởng Thôn

Sổ tay của tổ: thu quỹ, báo tin và giữ sổ của tổ ở một chỗ. Xem `docs/PROJECT.md`.

## Chạy thử

```bash
npm install
cp .env.example .env.local   # điền cấu hình Firebase (hoặc để trống để chạy tổ mẫu Demo)
npm run web                  # mở bản web
```

## Kiểm tra

```bash
npm run verify         # lint, kiểm kiểu, kiểm key ngôn ngữ, unit tests
npm run test:firebase  # kiểm tra Rules, Cloud Functions, Push, Hosting trên Firebase Emulator
npm run build:web      # xuất web + đồng bộ service worker vào dist/
```

