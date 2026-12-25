# Tài liệu Sử Phả

| File                                       | Đọc khi                                                            |
| ------------------------------------------ | ------------------------------------------------------------------ |
| [`design.md`](design.md)                   | Cần hiểu nguyên tắc, mô hình dữ liệu và lý do của các quyết định   |
| [`database.md`](database.md)               | Sửa schema hoặc viết truy vấn: sơ đồ bảng, quy ước, danh mục       |
| [`services-and-ui.md`](services-and-ui.md) | Thêm trang hoặc API: danh sách trang, endpoint, mã lỗi, sơ đồ      |
| [`theme.md`](theme.md)                     | Sửa giao diện: màu, khoảng cách, chuyển động, component dùng chung |
| [`deploy.md`](deploy.md)                   | Đưa lên Railway, đặt biến môi trường, CI/CD                        |
| [`operations.md`](operations.md)           | Sao lưu, khôi phục, xử lý sự cố, đọc log                           |

Quy ước viết code: [`../AGENTS.md`](../AGENTS.md).

## Chạy ở máy

Cần Node 22+, pnpm (phiên bản ở `packageManager` trong `package.json`) và một database Postgres. Các bước cài nằm ở [`../README.md`](../README.md).

- `.env`: `JWT_SECRET` từ 32 ký tự, `ADMIN_PASSWORD` từ 12 ký tự. Ý nghĩa từng biến ở [`deploy.md`](deploy.md#2-biến-môi-trường).
- Không có tài khoản admin mặc định. Chạy lại `pnpm db:create-admin` để đổi mật khẩu.
- Địa chỉ: API `http://localhost:4200`, web `http://localhost:3200`, admin `http://localhost:4100`.

### Lệnh dữ liệu

Tất cả đều chạy lại được.

| Lệnh             | Tác dụng                                                                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm db:seed`   | Thêm danh mục còn thiếu, đồng thời đặt lại nhãn và thiết lập loại quan hệ có sẵn (xem [`database.md`](database.md#5-danh-mục))             |
| `pnpm db:sample` | Thêm dữ liệu mẫu còn thiếu. **Không dùng cho database thật**                                                                               |
| `pnpm db:events` | Thêm 28 sự kiện có nguồn thời Hậu Lê. Cần danh mục và đủ nhân vật, thiếu thì báo rồi dừng trước khi ghi. `--check` chỉ kiểm tra, không ghi |

`db:sample` không tạo đủ nhân vật cho `db:events` (thiếu Lê Thái Tổ, Nguyễn Trãi...). Cả hai chỉ ghi vào `localhost` hoặc `127.0.0.1`, trừ khi có `--allow-remote-database`.

### Kiểm tra

```
pnpm lint && pnpm format:check && pnpm typecheck
pnpm check:contrast
TEST_DATABASE_URL=postgres://.../lineagraph_test pnpm test
pnpm build               # cần NEXT_PUBLIC_API_URL, SITE_URL, VITE_API_URL (hoặc ALLOW_LOCALHOST=1)
```

`TEST_DATABASE_URL` phải là database trống đã migrate và seed, **không bao giờ là database thật**, vì test tạo và xoá bản ghi. Không đặt thì các test cần database được bỏ qua.

## Đã có

- **Web công khai:** nhân vật, chính thể, sự kiện, dòng thời gian, tìm quan hệ, cây gia phả, sơ đồ, tìm kiếm, thử thách, "Hôm nay".
- **Trang quản trị:** thêm, sửa, xoá mọi dữ liệu; gắn nguồn; kiểm tra chất lượng dữ liệu; nhật ký thay đổi.
- **API:** đọc công khai, ghi cần đăng nhập.

## Chưa có

- Phần học và ôn tập: mới có bảng `learning.*`, chưa có API và giao diện.
- Hàng đợi duyệt: dữ liệu admin nhập hiện ngay trên web.
- Nhập hàng loạt từ Wikidata: `pnpm import:wikidata` mới là khung, chạy sẽ báo `not_implemented`.
- Ảnh và bản đồ.

## Quy ước

- Viết tiếng Việt, ngắn, đúng với code đang chạy. Việc chưa làm phải ghi rõ là chưa làm.
- Đổi hành vi, schema, biến môi trường hay endpoint thì sửa tài liệu trong cùng commit.
