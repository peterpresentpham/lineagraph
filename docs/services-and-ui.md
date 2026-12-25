# Service, trang và API

## 1. Các phần

| Phần            | Công nghệ         | Vai trò                                                            |
| --------------- | ----------------- | ------------------------------------------------------------------ |
| `apps/api`      | Express, zod      | REST API duy nhất, dùng chung cho web và admin                     |
| `apps/web`      | Next.js           | Trang công khai, chỉ đọc, không có tài khoản người dùng            |
| `apps/admin`    | Vite, React       | Trang quản trị, luôn cần đăng nhập                                 |
| `packages/core` | Drizzle, Postgres | Schema, migration, dịch vụ, thuật toán quan hệ                     |
| `packages/ui`   | React, Tailwind   | Theme, component, sơ đồ. Không import gì của Next hay react-router |

Không có worker hay cron: mọi việc chạy ngay trong API. Các script chạy tay nằm trong `packages/core/src/scripts/`.

**Cache:** web giữ dữ liệu 60 giây; khi API lỗi, web dùng lại câu trả lời gần nhất của trang đó nếu có. API giữ đồ thị dùng để tìm đường 30 giây và xoá ngay khi có thao tác ghi.

## 2. Trang web

| Đường dẫn                                                             | Nội dung                                                            |
| --------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `/`                                                                   | Tìm kiếm, tìm quan hệ nhanh, chính thể, nhân vật và sự kiện nổi bật |
| `/persons`, `/person/[slug]`                                          | Danh sách và trang nhân vật                                         |
| `/polities`, `/polity/[slug]`                                         | Danh sách và trang chính thể                                        |
| `/events`, `/event/[slug]`                                            | Sự kiện theo thế kỷ và trang sự kiện                                |
| `/timeline`                                                           | Dòng thời gian theo thế kỷ                                          |
| `/relations?a=&b=`                                                    | Hai người (hoặc chính thể) có quan hệ gì                            |
| `/tree`, `/tree/[slug]`                                               | Cây gia phả của một nhân vật                                        |
| `/graph?node=`                                                        | Sơ đồ quan hệ quanh một nhân vật hoặc chính thể                     |
| `/search?q=`                                                          | Tìm theo mọi tên, không cần dấu; gõ một năm thì liệt kê mục năm đó  |
| `/thu-thach`, `/hom-nay`, `/ngau-nhien`                               | Thử thách, ngày này trong lịch sử, mở một mục ngẫu nhiên            |
| `/nguon`, `/gioi-thieu`, `/bao-loi`, `/quyen-rieng-tu`, `/dieu-khoan` | Thư mục nguồn và các trang thông tin                                |

`/search`, `/relations`, `/graph`, `/tree` đặt `noindex` và không có trong sitemap.

## 3. Trang admin

| Đường dẫn                          | Nội dung                                                               |
| ---------------------------------- | ---------------------------------------------------------------------- |
| `/`                                | Tổng quan: việc cần làm, thay đổi gần đây, khôi phục mục vừa xoá       |
| `/persons`, `/polities`, `/events` | Danh sách có bộ lọc; trang chi tiết gồm quan hệ, chức vụ, nguồn, sơ đồ |
| `/places`                          | Địa điểm                                                               |
| `/links`                           | Mọi quan hệ và chức vụ                                                 |
| `/sources`                         | Nguồn tư liệu                                                          |
| `/quality`                         | Chất lượng dữ liệu                                                     |
| `/settings`                        | Loại quan hệ và các danh mục                                           |

Phím tắt: `Ctrl/⌘+K` tìm nhanh, `Ctrl/⌘+S` lưu. Rời trang khi chưa lưu sẽ có cảnh báo.

**Phiên đăng nhập** dài 30 phút và tự gia hạn khi đang làm việc. Đăng xuất kết thúc mọi phiên của tài khoản trên mọi thiết bị. Không có đăng ký công khai: tạo tài khoản bằng `pnpm db:create-admin`. Mọi admin cùng quyền.

## 4. API

Endpoint ghi cần header `Authorization: Bearer <token>`. Dạng lỗi ở [cuối mục này](#lỗi).

### Đọc công khai

| Endpoint                                                                                      | Trả về                                                  |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `GET /persons`, `/polities`, `/events`, `/places`                                             | Danh sách có tìm kiếm và phân trang (`limit`, `offset`) |
| `GET /persons/:slug`, `/polities/:slug`, `/events/:id`, `/places/:id`                         | Chi tiết (`/events/:id` nhận cả slug)                   |
| `GET /persons/:slug/ancestors`, `/persons/:slug/descendants`                                  | Tổ tiên, hậu duệ (`depth`)                              |
| `GET /relations?a=&b=`                                                                        | Quan hệ giữa hai đối tượng (`includeDisputed`, `terms`) |
| `GET /nodes/:slug/graph`, `POST /graph/expand`                                                | Sơ đồ quanh một nút và phần tải thêm                    |
| `GET /polities/:slug/graph`                                                                   | Người giữ chức của một chính thể và gia đình họ         |
| `GET /nodes/:slug/family-tree`                                                                | Cây gia phả                                             |
| `GET /nodes/:slug/read-next`                                                                  | Gợi ý đọc tiếp                                          |
| `GET /search`, `/search/related`, `/random`                                                   | Tìm kiếm, gợi ý theo năm hoặc gần đúng, mục ngẫu nhiên  |
| `GET /timeline?century=`, `/timeline/centuries`                                               | Các mục của một thế kỷ, số mục mỗi thế kỷ               |
| `GET /today`                                                                                  | Sự việc trong ngày (`month`, `day`)                     |
| `GET /challenge/daily`, `/challenge/random`, `/challenge/neighbors/:slug`, `/challenge/route` | Thử thách                                               |
| `GET /bibliography`, `/citations`                                                             | Thư mục nguồn, trích dẫn của một đối tượng              |
| `GET /registries`, `/registries/:table`, `/relation-types`                                    | Danh mục                                                |
| `GET /health`, `/health/live`                                                                 | Tình trạng API và database, chỉ API                     |

### Cần đăng nhập

- **Tài khoản:** `POST /auth/login` (không cần token), `/auth/refresh`, `/auth/logout`; `GET /auth/me`.
- **Thêm, sửa, xoá:** `/persons`, `/polities`, `/tenures`, `/events`, `/places`, `/relationships`, `/relation-types`, `/sources`, `/registries/:table`. `/citations` chỉ thêm và xoá.
- **Khôi phục mục đã xoá:** `POST /persons/:id/restore`, `/polities/:id/restore`, `/events/:id/restore`.
- **Quản trị:** `GET /stats`, `/recent`, `/consistency-report`.

Nhân vật, chính thể và sự kiện chỉ xoá được khi không còn quan hệ, chức vụ hay sự kiện liên quan.

### Giới hạn tần suất

Tính theo địa chỉ IP: 600 yêu cầu/phút cho mọi endpoint, 60/phút cho các endpoint nặng (tìm kiếm, quan hệ, sơ đồ, dòng thời gian, thử thách, "Hôm nay"). Đăng nhập sai tối đa 10 lần mỗi IP và 5 lần mỗi tài khoản trong 15 phút.

### Lỗi

Mọi lỗi là JSON cùng một dạng, kể cả khi đường dẫn không tồn tại:

```json
{
  "error": "Tháng: giá trị tối đa là 12",
  "code": "VALIDATION_FAILED",
  "requestId": "5b8a0cdc-c968-4928-a75e-70622036ae30",
  "issues": [{ "path": "birth.month", "message": "Tháng: giá trị tối đa là 12" }]
}
```

| Trường              | Ý nghĩa                                                                     |
| ------------------- | --------------------------------------------------------------------------- |
| `error`             | Câu tiếng Việt, hiện nguyên văn cho người dùng được                         |
| `code`              | Mã ổn định để chương trình rẽ nhánh; không dựa vào `error`                  |
| `requestId`         | Trùng header `x-request-id` và dòng log, dùng để tra lỗi                    |
| `issues`            | Chỉ có ở `VALIDATION_FAILED`: mỗi trường sai một mục                        |
| `retryAfterSeconds` | Chỉ có ở `RATE_LIMITED`: nên đợi bao lâu                                    |
| `hint`, `detail`    | Chỉ có ở lỗi 500 **ngoài production**: cách sửa (nếu biết) và thông báo gốc |

Ngoại lệ: `/health` báo lỗi 503 kèm `ok: false` và không có `requestId` trong thân.

#### Mã lỗi

| Status | `code`                  | Khi nào                                                             |
| ------ | ----------------------- | ------------------------------------------------------------------- |
| 400    | `VALIDATION_FAILED`     | Dữ liệu gửi lên sai, xem `issues`                                   |
| 400    | `INVALID_JSON`          | Thân yêu cầu không phải JSON                                        |
| 400    | `INVALID_VALUE`         | Database từ chối giá trị (mã định danh, số, ngày)                   |
| 400    | `BAD_REQUEST`           | Tham số sai hoặc vi phạm quy tắc (ví dụ quan hệ tạo thành vòng lặp) |
| 401    | `LOGIN_REQUIRED`        | Chưa gửi token                                                      |
| 401    | `SESSION_EXPIRED`       | Token hết hạn                                                       |
| 401    | `SESSION_INVALID`       | Token sai, đã bị thu hồi, hoặc tài khoản không còn                  |
| 401    | `INVALID_CREDENTIALS`   | Sai email hoặc mật khẩu (không cho biết sai cái nào)                |
| 404    | `NOT_FOUND`             | Không có bản ghi                                                    |
| 404    | `ROUTE_NOT_FOUND`       | Không có đường dẫn này                                              |
| 404    | `CHALLENGE_UNAVAILABLE` | Chưa đủ dữ liệu để tạo thử thách                                    |
| 404    | `NO_ROUTE`              | Hai nhân vật trong thử thách chưa nối được với nhau                 |
| 409    | `CONFLICT`              | Còn dữ liệu liên quan nên không xoá được, hoặc cây gia phả lặp vòng |
| 409    | `STILL_REFERENCED`      | Như trên, nhưng do khoá ngoại của database phát hiện                |
| 409    | `ALREADY_EXISTS`        | Trùng dữ liệu đã có                                                 |
| 413    | `PAYLOAD_TOO_LARGE`     | Thân yêu cầu quá 256 KB                                             |
| 429    | `RATE_LIMITED`          | Quá nhiều yêu cầu                                                   |
| 500    | `INTERNAL_ERROR`        | Lỗi không lường trước; log có stack kèm `reqId`                     |
| 503    | `TIMEOUT`               | Truy vấn quá thời gian cho phép                                     |
| 503    | `DATABASE_UNAVAILABLE`  | Mất kết nối hoặc hết kết nối database                               |

#### Khi thêm lỗi mới

- Trong dịch vụ, ném `new ServiceError(status, "Câu tiếng Việt")`; `code` suy ra từ status.
- Cần mã riêng thì gọi `sendError(res, status, message, { code })` trong `apps/api/src/http.ts`, rồi thêm vào bảng trên.
- Thêm trường dữ liệu mới thì thêm tên tiếng Việt vào `FIELD_LABELS` trong `packages/core/src/validation-messages.ts`. Thông báo viết ngay cạnh schema được ưu tiên hơn.
- Không đưa câu SQL, stack hay đường dẫn file vào `error`.

## 5. Sơ đồ quan hệ

Thuật toán ở `packages/core/src/relations/egograph.ts`, phần vẽ ở `packages/ui/src/graph/` (React Flow, import từ `@lineagraph/ui/graph`).

- **Lần tải đầu:** đi từng lớp từ nút trung tâm, mặc định 2 bước và 40 nút. Khi phải cắt bớt thì giữ gia đình trước, rồi chính trị, rồi loại khác. Bắt đầu với liên kết mức quan trọng 5; nếu hiện chưa tới 3 nút khác thì hạ xuống 3 rồi 1.
- **"+N"** trên một ô là số hàng xóm chưa hiện. Bấm vào để tải thêm; các ô đã kéo tay giữ nguyên chỗ.
- **Chức vụ:** sơ đồ chính thể mặc định có, sơ đồ người mặc định không, trừ khi người đó chỉ có chức vụ. Response trả `includeTenures` đã dùng; client phải gửi lại giá trị này khi gọi `/graph/expand`.
- **Không có ô rời:** `visibleGraph` bỏ mọi ô không còn đường nối về trung tâm sau khi lọc.
- **Ghi chú chức vụ (`tenure.note`) không bao giờ có trong dữ liệu sơ đồ công khai.**
- Luôn có danh sách dạng chữ để dùng bằng bàn phím và trình đọc màn hình.
- Vị trí trên/dưới **không** phải là thế hệ. Cần thế hệ thì dùng cây gia phả.
- Trong admin, bấm đường nối để sửa quan hệ, kéo từ ô này sang ô khác để thêm quan hệ.

## 6. Cây gia phả

`GET /nodes/:slug/family-tree` chỉ nhận nhân vật và chỉ dùng `parent_of`, `spouse_of`.

- `up`, `down`: 0–6 đời, mặc định 3. `limit`: 10–200 người, mặc định 100. `disputed`: 0 hoặc 1, mặc định 1.
- Mỗi người có `generation`: trung tâm là 0, con cháu là số dương.
- `truncated` chỉ báo cây bị cắt do `limit`. `hasMoreRelatives` báo một người còn họ hàng chưa hiện vì bất kỳ lý do gì.
- `couples` là hai cha mẹ có con chung; `married` chỉ đúng khi dữ liệu có `spouse_of`. API không tự suy ra hôn nhân.
- Quan hệ kế không quyết định thế hệ. Nếu quan hệ cha mẹ–con không tranh cãi lặp vòng, API trả `409`.

## 7. Thử thách, Đọc tiếp, Hôm nay

- **Thử thách:** đi từ người này sang người kia qua từng quan hệ người–người không tranh cãi, cách nhau 3–6 bước. Đề hằng ngày giống nhau cho mọi người và đổi lúc 0 giờ Việt Nam. Kết quả chỉ lưu trong trình duyệt.
- **Đọc tiếp:** gợi ý mục cùng thời và người cùng chính thể. Người không rõ ngày mất được coi là sống 70 năm, chính thể không rõ ngày kết thúc là 100 năm.
- **Hôm nay:** chỉ lấy ngày sinh, ngày mất, ngày bắt đầu sự kiện biết chính xác đến ngày và không phải ước chừng, theo lịch của nguồn. Muốn trang này có nhiều mục thì nhập ngày đầy đủ.
