# Trưởng Thôn

Sổ tay của tổ: thu quỹ, báo tin và giữ sổ của tổ ở một chỗ. Xem `docs/PROJECT.md`.

## Chạy thử

```bash
npm install
cp .env.example .env.local   # điền địa chỉ và khoá công khai của Supabase
npm run web                  # mở bản web
```

## Kiểm tra

```bash
npm run verify   # lint, kiểm kiểu, kiểm key ngôn ngữ, test
npm run test:db  # thử database trên Postgres cục bộ (cần PGHOST/PGPORT/PGUSER)
```
