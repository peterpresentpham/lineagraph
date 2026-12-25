# Cơ sở dữ liệu

Nguồn đúng nhất là schema Drizzle trong `packages/core/src/schema/`. File này là bản vẽ để đọc nhanh; đổi schema thì sửa cả đây.

| Schema     | Nội dung                                                                               |
| ---------- | -------------------------------------------------------------------------------------- |
| `kg`       | Phần dùng chung: nút, tên, ngày, quan hệ, nguồn, trích dẫn, danh mục, nhật ký thay đổi |
| `history`  | Phần lịch sử: nhân vật, chính thể, chức vụ, địa điểm, sự kiện                          |
| `learning` | Thẻ ôn, nhật ký ôn, tiến độ (chưa có code dùng)                                        |
| `auth`     | Tài khoản admin                                                                        |

Đổi schema: sửa file schema, `pnpm db:generate`, `pnpm db:migrate`. Quy tắc migration an toàn ở [`operations.md`](operations.md#4-đổi-schema-an-toàn).

## 1. Nút và quan hệ

```mermaid
erDiagram
    NODE_KIND ||--o{ NODE : "kind"
    NODE ||--o{ NAME : "có tên"
    NODE ||--o{ ATTRIBUTE : "thông tin khác"
    ATTRIBUTE_TYPE ||--o{ ATTRIBUTE : "type"
    RELATION_TYPE ||--o{ RELATION : "type"
    NODE ||--o{ RELATION : "from_id, to_id"
    FUZZY_DATE |o--o{ RELATION : "start_id, end_id"

    NODE {
        uuid id PK
        text kind FK "person, polity, event"
        text slug UK
        text body "tiểu sử, lịch sử, diễn biến"
        timestamptz deleted_at "xoá mềm"
    }
    NAME {
        uuid node_id FK
        text name
        text name_normalized "bỏ dấu, để tìm kiếm"
        text kind FK "húy, tự, miếu hiệu..."
        boolean is_primary
    }
    ATTRIBUTE {
        uuid node_id FK
        text type FK "quê quán, kinh đô..."
        text value
    }
    RELATION {
        text type FK
        uuid from_id FK
        uuid to_id FK
        text variant "biological, adoptive, step..."
        text label "ví dụ: Hoàng hậu"
        text note
        boolean disputed
        text dispute_note
        smallint confidence "1 đến 5, null là chưa đánh giá"
        smallint importance "1 đến 5"
    }
    RELATION_TYPE {
        text code PK
        text category "family, politics, personal"
        text inverse_code "loại của chiều ngược"
        boolean is_primary "chiều được lưu"
        boolean is_symmetric "hai chiều như nhau"
        boolean is_acyclic "cấm vòng lặp"
        text_array subject_kinds
        text_array object_kinds
        smallint default_importance
    }
```

Quy ước của `kg.relation`:

- **Mỗi sự thật một dòng.** Cặp loại thuận/nghịch (`parent_of` / `child_of`) chỉ lưu chiều chính. Loại đối xứng (`spouse_of`, `ally_of`...) lưu một lần, id nhỏ đứng trước. Unique theo loại, hai đầu và `variant`.
- **Vòng lặp** của loại `is_acyclic` (hiện chỉ có `parent_of`) bị chặn trước khi ghi.
- **`importance`** quyết định liên kết hiện sớm hay muộn trên sơ đồ. Quan hệ mới lấy `default_importance` của loại; đổi giá trị mặc định không ảnh hưởng quan hệ đã có. Liên kết chức vụ lấy mức từ `history.office_type.importance`.

Mỗi nút có đúng một tên chính; quy tắc này kiểm tra ở `validation.ts`, không phải ở database.

## 2. Nhân vật, chính thể, chức vụ

`history.person`, `history.polity` và `history.event` dùng chung khoá chính với `kg.node`.

```mermaid
erDiagram
    NODE ||--o| PERSON : "cùng id"
    NODE ||--o| POLITY : "cùng id"
    PLACE |o--o{ PERSON : "nơi sinh, nơi mất"
    PLACE |o--o{ PLACE : "parent_id"
    PERSON ||--o{ PERSON_DATE : "ngày sinh, mất"
    FUZZY_DATE ||--o{ PERSON_DATE : "date_id"
    FUZZY_DATE |o--o{ POLITY : "started_id, ended_id"
    PERSON ||--o{ TENURE : "person_id"
    POLITY |o--o{ TENURE : "polity_id"
    OFFICE_TYPE ||--o{ TENURE : "office_type"
    FUZZY_DATE |o--o{ TENURE : "start_id, end_id"
    TENURE ||--o{ TENURE_ERA : "niên hiệu"

    PERSON {
        uuid id PK, FK
        text sex "male, female, unknown"
        text historicity "historical, semi_legendary, legendary"
        text summary
        uuid birth_place_id FK
        uuid death_place_id FK
    }
    PERSON_DATE {
        uuid person_id FK
        text kind "birth, death"
        uuid date_id FK
        boolean is_preferred "tối đa một dòng cho mỗi loại"
    }
    POLITY {
        uuid id PK, FK
        text polity_type FK
        uuid started_id FK
        uuid ended_id FK
        text summary
    }
    TENURE {
        uuid person_id FK
        uuid polity_id FK
        text office_type FK
        text succession_mode FK
        uuid start_id FK
        uuid end_id FK
        integer seq "thứ tự trong chính thể"
        boolean disputed
        smallint confidence
        text note "chỉ cho người biên tập"
        text state "accepted, alternative"
    }
    TENURE_ERA {
        uuid tenure_id FK
        text name
        uuid start_id FK
        uuid end_id FK
    }
    OFFICE_TYPE {
        text code PK
        text category
        boolean is_sovereign
        smallint importance "1 đến 5"
    }
    PLACE {
        uuid id PK
        text name
        text place_type "tự do, chưa có danh mục"
        uuid parent_id FK
        double_precision latitude
        double_precision longitude
    }
```

Chức vụ `alternative` là cách hiểu của một sử gia khác về cùng ngôi vị: vẫn hiện trên trang với nhãn "Phiên bản khác", nhưng sơ đồ, tìm quan hệ và kiểm tra trùng thời gian bỏ qua.

## 3. Sự kiện

```mermaid
erDiagram
    NODE ||--o| EVENT : "cùng id"
    EVENT_TYPE ||--o{ EVENT : "event_type"
    EVENT |o--o{ EVENT : "parent_event_id"
    PLACE |o--o{ EVENT : "place_id"
    FUZZY_DATE |o--o{ EVENT : "start_id, end_id"
    EVENT ||--o{ EVENT_PARTICIPANT : "event_id"
    NODE ||--o{ EVENT_PARTICIPANT : "người hoặc chính thể"
    PARTICIPANT_ROLE ||--o{ EVENT_PARTICIPANT : "role"

    EVENT {
        uuid id PK, FK
        text event_type FK
        uuid start_id FK
        uuid end_id FK
        uuid place_id FK
        uuid parent_event_id FK "cuộc chiến chứa trận đánh"
        text summary
        text outcome
    }
    EVENT_PARTICIPANT {
        uuid event_id FK
        uuid node_id FK
        text role FK
        smallint side "phe 1, 2...; null nếu không chia phe"
        text note
        integer sort_order
    }
```

Một nút giữ mỗi vai trò tối đa một lần trong một sự kiện.

## 4. Nguồn và ngày

```mermaid
erDiagram
    SOURCE ||--o{ CITATION : "source_id"

    SOURCE {
        uuid id PK
        text title
        text author
        text url
        text license "hiện công khai"
        smallint reliability "1 đến 5"
    }
    CITATION {
        text subject_table "person, polity, event, tenure, relation"
        uuid subject_id "không có khoá ngoại"
        uuid source_id FK
        text locator "trang, chương, tên bài"
        text quote
        smallint confidence "1 đến 5"
        text stance "supports, disputes, mentions"
    }
    FUZZY_DATE {
        uuid id PK
        text edtf "dạng chữ, ví dụ 1428-04 hoặc 1010~"
        integer earliest_jdn
        integer latest_jdn
        text precision "year, month, day"
    }
```

- Cùng một nguồn và vị trí không dẫn hai lần cho cùng một đối tượng.
- **Ngày:** 1 TCN lưu là `-1`, không có năm 0. Hậu tố `j` là lịch Julius, `~` là ước chừng.
- **Đổi cách tính ngày** thì chạy `pnpm --filter @lineagraph/core db:recompute-dates` để tính lại JDN.

## 5. Danh mục

Thêm giá trị là thêm dòng. Nhãn tiếng Việt nằm ở `kg.label`, khoá `(namespace, code, language)`.

| Sửa được trong admin (Cài đặt)                                                                                                                                                     | Chỉ thêm bằng code/seed                      |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `kg.relation_type`, `kg.name_kind`, `kg.attribute_type`, `history.polity_type`, `history.office_type`, `history.succession_mode`, `history.event_type`, `history.participant_role` | `kg.node_kind`, `kg.language`, `kg.calendar` |

`pnpm db:seed` thêm giá trị còn thiếu và **đặt lại nhãn, nhóm và tính chất của các mã có sẵn trong `seed.ts`** về mặc định. Mức quan trọng mặc định và các mã do admin tự thêm được giữ nguyên.

## 6. Tài khoản và nhật ký

- `auth.admin`: email, mật khẩu đã băm và `token_version`. Đăng xuất hoặc đổi mật khẩu làm tăng `token_version`, mọi phiên cũ mất hiệu lực.
- `kg.audit_log`: ai sửa bảng nào, dòng nào, nội dung gửi lên. Thay đổi ở danh mục và loại quan hệ **không** được ghi. Cột `before` chưa dùng.

## 7. Có trong schema nhưng chưa dùng

- Bảng `kg.collection`, `kg.node_collection`, `kg.external_id`, `history.tenure_succession` và toàn bộ `learning.*`.
- Cột `kg.node.merged_into`, `kg.name.valid_from`, `kg.name.valid_to`. `kg.node.review_state` và `kg.relation.state` luôn được ghi là `approved`, chưa có bước duyệt.
- Chưa có khoá ngoại: `kg.collection.parent_id`, `kg.node.merged_into`, `kg.name.valid_from`, `kg.name.valid_to`, `learning.card.relation_id`.
