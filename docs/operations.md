# Vận hành

## 1. Dữ liệu cần giữ

Tất cả nằm trong Postgres: nội dung ở schema `kg` và `history`, tài khoản admin ở `auth`, nhật ký thay đổi ở `kg.audit_log`. Web, admin và API không lưu gì khác.

## 2. Sao lưu

Dùng cả hai lớp:

1. **Của nhà cung cấp:** Neon bật _point-in-time restore_, Railway bật _Backups_ hằng ngày.
2. **Bản chụp của riêng bạn,** hằng tuần và trước mỗi lần đổi schema hoặc nhập nhiều dữ liệu:

   ```
   DATABASE_URL=postgres://... scripts/db-export.sh     # tạo data/snapshot-YYYYMMDD-HHMM.sql.gz
   ```

   Cất tệp ở nơi khác với database. Bản chụp không có tài khoản admin và nhật ký thay đổi. Cần `pg_dump` cùng phiên bản chính với máy chủ hoặc mới hơn.

## 3. Khôi phục

Diễn tập ít nhất một lần trước khi mở site, rồi mỗi quý. Khôi phục bản chụp vào một database **trống**:

```
export DATABASE_URL=postgres://.../lineagraph_restore
pnpm db:migrate
scripts/db-import.sh data/snapshot-XXXX.sql.gz
pnpm db:create-admin          # cần ADMIN_EMAIL, ADMIN_PASSWORD
```

- **Không** chạy `pnpm db:seed` trước: danh mục đã có trong bản chụp.
- `db-import.sh` từ chối chạy nếu database đã có bản ghi. Nạp lỗi giữa chừng thì không để lại gì.
- Xong thì đổi `DATABASE_URL` của `api`, deploy lại, rồi kiểm tra theo mục 6.

## 4. Đổi schema an toàn

Migration chạy trước khi bản mới được bật. Rollback chỉ đổi code, còn schema đã đổi thì giữ nguyên, và Drizzle không có migration lùi. Vì vậy:

- **Thêm** bảng, cột, chỉ mục: an toàn.
- **Xoá hoặc đổi tên:** làm hai lần deploy. Lần đầu code thôi dùng, lần sau mới xoá.
- **Thêm `NOT NULL` hoặc `UNIQUE`:** kiểm tra dữ liệu hiện có trước.
- Có rủi ro thì chạy `scripts/db-export.sh` trước.

## 5. Sự cố thường gặp

| Triệu chứng                                              | Cách xử lý                                                                                                           |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Web báo không tải được dữ liệu                           | Mở `https://<api>/health`. 503 nghĩa là database không trả lời. Xem log API.                                         |
| API không khởi động: `Invalid production configuration`  | Log liệt kê từng biến sai. Sửa rồi deploy lại.                                                                       |
| Admin bị lỗi CORS                                        | `ADMIN_ORIGIN` phải trùng tuyệt đối địa chỉ admin: đúng `https`, không có `/` cuối.                                  |
| Mọi người cùng bị "quá nhiều yêu cầu"                    | `TRUST_PROXY` sai số proxy nên mọi khách bị tính chung một địa chỉ.                                                  |
| API trả 503 `TIMEOUT`                                    | Truy vấn quá 8 giây. Tìm `statement timeout` trong log để biết đường dẫn.                                            |
| Dùng Neon qua `-pooler`, truy vấn chậm không bị cắt      | Đặt giới hạn ở role: `ALTER ROLE <tên> SET statement_timeout = '8s';`                                                |
| Admin không thêm được sự kiện vì thiếu loại hoặc vai trò | Danh mục chưa có. Chạy `pnpm db:seed` (lệnh này đặt lại nhãn mặc định, xem [`database.md`](database.md#5-danh-mục)). |
| Vừa sửa nhưng web chưa đổi                               | Web giữ dữ liệu 60 giây.                                                                                             |

## 6. Kiểm tra sau khi deploy

```
node scripts/smoke.mjs --api https://<api> --web https://<web> --admin https://<admin>
```

Chỉ đọc, và thử một thao tác ghi mà API phải từ chối. Kiểm tra API, database, header bảo mật, CORS, sitemap, trang nhân vật và bản build của admin. Có lỗi thì thoát với mã 1.

## 7. Log

API ghi mỗi dòng một JSON, không kèm chuỗi truy vấn hay nội dung gửi lên:

```json
{
  "time": "...",
  "level": "info",
  "message": "request",
  "reqId": "...",
  "method": "GET",
  "path": "/persons",
  "status": 200,
  "ms": 12
}
```

- Người dùng báo lỗi kèm mã yêu cầu thì tìm mã đó ở `reqId`.
- Đáng theo dõi: `"level":"error"` và `"message":"failed login"` lặp lại nhiều lần.
- Yêu cầu của admin có thêm trường `admin`. Chi tiết thay đổi ở `kg.audit_log`.

## 8. Khi nghi bị xâm nhập

1. Đổi mật khẩu bằng `pnpm db:create-admin`: mọi phiên của tài khoản đó kết thúc ngay. Muốn kết thúc phiên của mọi tài khoản: `UPDATE auth.admin SET token_version = token_version + 1;`
2. Đổi `JWT_SECRET` rồi deploy lại `api`.
3. Lộ `DATABASE_URL` thì đổi mật khẩu database ở nhà cung cấp.
4. Xem ai đã sửa gì: `select * from kg.audit_log order by at desc limit 100;`
5. Nhân vật, chính thể, sự kiện bị xoá khôi phục được: ở mục thay đổi gần đây trên trang Tổng quan (10 mục mới nhất), hoặc gọi `POST /persons/:id/restore` (tương tự với `polities`, `events`). Quan hệ, chức vụ, địa điểm và nguồn bị xoá hẳn, phải lấy lại từ bản sao lưu.

## 9. Khi lượng truy cập tăng

- Đặt CDN như Cloudflare trước `web` và `api`, rồi tăng `TRUST_PROXY` theo số proxy (thường là `2`).
- Chỉnh giới hạn tần suất trong `apps/api/src/middleware/limits.ts`.
