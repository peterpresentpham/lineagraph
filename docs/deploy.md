# Triển khai lên Railway

Ba service `api`, `web`, `admin` chạy từ cùng repo, cùng một database Postgres. Mỗi service có `Dockerfile` và `railway.json` trong `apps/<tên>/`.

## 1. Tạo service

1. **Database:** dùng Neon (chọn region gần Railway) hoặc Postgres của Railway. Cần quyền tạo extension `pg_trgm`.
2. Railway → **New Project** → **Deploy from GitHub repo**, làm ba lần, đặt tên `api`, `web`, `admin`.
3. Trong **Settings** của từng service:
   - **Root Directory:** để trống, vì phải build từ gốc repo.
   - **Railway Config File:** `/apps/<tên>/railway.json`.
   - **Networking → Generate Domain.**

Nếu Railway không nhận file cấu hình, nhập tay đúng nội dung trong `railway.json`: Dockerfile, Watch Paths, Healthcheck Path và Pre-deploy Command (chỉ `api`).

## 2. Biến môi trường

Địa chỉ công khai không có dấu `/` ở cuối. Biến có dấu ⚙ được nhúng lúc build: đổi giá trị thì phải **Redeploy**.

**api**

| Biến                         | Giá trị                                                                                                                |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`               | Chuỗi kết nối Postgres                                                                                                 |
| `JWT_SECRET`                 | Chuỗi ngẫu nhiên từ 32 ký tự, ví dụ `openssl rand -hex 32`                                                             |
| `PORT`                       | `4200`, đặt cố định để `web` gọi được                                                                                  |
| `TRUST_PROXY`                | Số proxy đứng trước API: `1` trên Railway                                                                              |
| `WEB_ORIGIN`, `ADMIN_ORIGIN` | Địa chỉ công khai của `web` và `admin` (CORS)                                                                          |
| `DB_STATEMENT_TIMEOUT_MS`    | Tuỳ chọn, mặc định `8000`, `0` là tắt. Không có tác dụng với Neon qua `-pooler` (xem [`operations.md`](operations.md)) |

**web**

| Biến                    | Giá trị                                                            |
| ----------------------- | ------------------------------------------------------------------ |
| `API_URL`               | Địa chỉ nội bộ: `http://${{api.RAILWAY_PRIVATE_DOMAIN}}:4200`      |
| `NEXT_PUBLIC_API_URL` ⚙ | Địa chỉ công khai của `api`                                        |
| `SITE_URL` ⚙            | Địa chỉ công khai của `web`                                        |
| `FEEDBACK_URL`          | Tuỳ chọn: nơi nhận báo lỗi, bắt đầu bằng `https://` hoặc `mailto:` |

**admin**

| Biến             | Giá trị                                             |
| ---------------- | --------------------------------------------------- |
| `VITE_API_URL` ⚙ | Địa chỉ công khai của `api`                         |
| `VITE_WEB_URL` ⚙ | Địa chỉ công khai của `web`, cho nút "Xem trên web" |

Thiếu biến bắt buộc hoặc còn trỏ vào `localhost` thì build hoặc khởi động sẽ dừng và nêu rõ biến sai (riêng `VITE_WEB_URL` không được kiểm tra). Muốn thử bản production ở máy, đặt `ALLOW_LOCALHOST=1`.

Repo để riêng tư thì người ngoài không mở được Issues. Để nhận báo lỗi, tạo một repo công khai riêng hoặc dùng `mailto:`. Chưa đặt `FEEDBACK_URL` thì trang Báo lỗi không có nút gửi.

## 3. Deploy lần đầu

1. Tạo tên miền cho cả ba service trước, vì `api` không khởi động nếu thiếu `WEB_ORIGIN` và `ADMIN_ORIGIN`.
2. Điền biến rồi deploy `api`. Migration chạy tự động trước khi bật. Mở `https://<api>/health`, phải thấy `{"ok":true}`.
3. Điền biến cho `web` và `admin` rồi deploy.
4. Nạp danh mục và tạo tài khoản admin, chạy từ máy bạn:

   ```
   npm i -g @railway/cli && railway login && railway link
   railway run --service api pnpm db:seed
   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='mật-khẩu-dài' \
     railway run --service api pnpm db:create-admin
   ```

   `DATABASE_URL` lúc này phải là địa chỉ công khai của database. Nếu nạp từ bản chụp có sẵn thì **bỏ `db:seed`** và làm theo [`operations.md`](operations.md#3-khôi-phục).

## 4. CI/CD

Pull Request và push vào `main` chạy `.github/workflows/ci.yml`:

- `check`: lint, định dạng, kiểu, tương phản màu, migrate + seed trên Postgres tạm, test, build.
- `audit`: lỗ hổng thư viện.
- `docker`: build ba image.

Railway deploy khi `main` có commit mới. Cài đặt cần có:

- **Railway → Settings → Source:** Branch là `main`, bật **Wait for CI**.
- **GitHub → Settings → Branches:** bắt buộc Pull Request và CI xanh, chặn force push.

Service chỉ deploy lại khi có file khớp `watchPatterns`:

| Đổi                                                             | Deploy lại     |
| --------------------------------------------------------------- | -------------- |
| `apps/<tên>/`                                                   | service đó     |
| `packages/core/`                                                | `api`          |
| `packages/ui/`                                                  | `web`, `admin` |
| `package.json` gốc, `pnpm-workspace.yaml`, `tsconfig.base.json` | cả ba          |
| `docs/`, README, chỉ `pnpm-lock.yaml`                           | không          |

Chỉ lockfile đổi mà cần bản mới thì bấm **Redeploy**.

**Quay lại bản trước:** tab **Deployments** → **Rollback**. Rollback chỉ đổi code, không hoàn tác migration (xem [`operations.md`](operations.md#4-đổi-schema-an-toàn)).

## 5. Trước khi mở cho công chúng

- [ ] `node scripts/smoke.mjs --api … --web … --admin …` báo `All checks passed`.
- [ ] Database đã bật sao lưu, có một bản chụp cất nơi khác, và đã diễn tập khôi phục.
- [ ] Tài khoản admin không phải tài khoản thử; `JWT_SECRET` không dùng lại ở nơi khác.
- [ ] Nút Báo lỗi mở đúng nơi.
- [ ] `/quyen-rieng-tu` và `/dieu-khoan` đúng với thực tế.
- [ ] Đã gửi `sitemap.xml` cho Google Search Console.
- [ ] Nếu dùng tên miền riêng: đã đổi mọi biến chứa địa chỉ và Redeploy cả ba.
