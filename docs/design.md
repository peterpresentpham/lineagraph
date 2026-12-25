# Thiết kế

Vì sao hệ thống được làm như hiện tại. Chi tiết bảng ở [`database.md`](database.md), trang và API ở [`services-and-ui.md`](services-and-ui.md).

## 1. Mục tiêu

Sử Phả giúp học lịch sử thế giới qua quan hệ: ai là con của ai, ai kế vị ai, hai người có họ hàng thế nào. Người đọc đi dọc theo mạng lưới quan hệ thay vì đọc một danh sách mốc thời gian.

Tính năng cốt lõi là **chọn hai người và biết họ có quan hệ gì** (mục 4).

## 2. Nguyên tắc

1. **Thông tin có nguồn và độ chắc chắn.** Nhân vật, chính thể, sự kiện, chức vụ và quan hệ đều gắn được trích dẫn. Trang chất lượng dữ liệu liệt kê mục chưa có nguồn.
2. **Nguồn mâu thuẫn thì hiện cả hai,** không tự chọn thay người đọc: cờ tranh cãi, trích dẫn phản bác, phiên bản khác của chức vụ.
3. **Thời gian có thể mờ:** chỉ biết năm, chỉ biết tháng, hoặc ước chừng.
4. **"Không tìm thấy" nghĩa là chưa có dữ liệu,** không phải hai người không liên quan. Giao diện phải nói đúng như vậy.
5. **Mở rộng bằng dữ liệu, không bằng sửa schema.** Loại quan hệ, chức vụ, loại chính thể, loại sự kiện là dòng trong bảng danh mục.
6. **Chỉ thêm độ phức tạp khi đo thấy cần.** Chưa dùng graph database, hàng đợi hay cron.

## 3. Mô hình dữ liệu

- **Nút (`kg.node`):** nhân vật, chính thể và sự kiện dùng chung danh tính, slug, tên, trích dẫn. Phần riêng của mỗi loại nằm ở bảng `history.*` cùng khoá chính. Nhờ vậy phần chung chỉ viết một lần mà vẫn có khoá ngoại thật.
- **Quan hệ (`kg.relation`):** mọi quan hệ giữa nhân vật và chính thể nằm trong một bảng, kể cả cha mẹ–con và vợ chồng. Mỗi sự thật là đúng một dòng: chỉ lưu chiều chính, chiều ngược suy ra khi đọc.
- **Chức vụ (`history.tenure`):** một người giữ một chức trong một khoảng thời gian. "Vua" không phải một loại người mà là người có chức vụ tương ứng, nên quan lại, tướng lĩnh dùng chung cơ chế.
- **Tên (`kg.name`):** một người có nhiều tên (húy, tự, hiệu, miếu hiệu, thụy hiệu...). Tìm kiếm khớp mọi tên, không cần gõ dấu.
- **Ngày (`kg.fuzzy_date`):** lưu dạng chữ để hiển thị, kèm khoảng số ngày Julius (JDN) sớm nhất và muộn nhất để sắp xếp, so sánh. JDN không phụ thuộc lịch và dùng được cho trước Công nguyên. Không dùng `timestamptz` cho ngày lịch sử.
- **Mức có thật (`historicity`):** có thật, bán huyền thoại, huyền thoại.
- **Địa điểm (`history.place`)** không phải là nút: chỉ dùng cho nơi sinh, nơi mất, nơi xảy ra sự kiện.

Sự kiện chưa nằm trong đồ thị quan hệ. Người và chính thể nối với sự kiện qua danh sách tham gia.

## 4. Tìm quan hệ giữa hai người

`GET /relations?a=&b=` trả ba phần độc lập, vì hai người có thể vừa là cha con vừa là người kế vị:

1. **Họ hàng** (`relations/kinship.ts`): tìm tổ tiên chung gần nhất, tối đa 12 đời, rồi đặt tên gọi theo số đời, bên nội/ngoại, giới tính và tuổi. Trả tên gọi ở cả hai chiều.
2. **Quan hệ trực tiếp** được ghi giữa hai người.
3. **Các chuỗi quan hệ ngắn nhất** (`relations/pathfinder.ts`): tối đa 5 chuỗi, tổng chi phí tối đa 6. Quan hệ tốn 1, chức vụ tốn 2, để không nối mọi vua qua cùng một triều đại quá dễ.

Quy tắc:

- Cha/mẹ kế không tính là huyết thống. Cha/mẹ nuôi có tính, kết quả ghi "có quan hệ nuôi".
- Quan hệ còn tranh cãi chỉ được xét khi người dùng bật.
- Thiếu giới tính hoặc năm sinh thì dùng từ trung tính ("bác/chú", "anh chị em"), không đoán.
- Chỉ ghi "cùng cha khác mẹ" khi cả hai người đều có đủ hai cha mẹ trong dữ liệu.
- `terms=neutral` dùng từ gọi chung cho gia đình ngoài văn hoá Việt.
- Chưa suy ra họ hàng qua hôn nhân (bố vợ, anh rể); những mối đó chỉ hiện ở phần chuỗi quan hệ.

Hai file trên là hàm thuần, không chạm database, và có test với kết quả mong đợi. Sửa thuật toán thì thêm ca test trước.

## 5. Kiểm tra dữ liệu

- **Chặn khi ghi:** quan hệ sai loại đối tượng, tự nối với chính mình, trùng lặp, vòng lặp tổ tiên, sự kiện nằm trong chính nó.
- **Báo ở trang Chất lượng dữ liệu** (`services/consistency.ts`, tính ngay khi mở):
  - Lỗi: vòng lặp tổ tiên, cha mẹ sinh sau con, mất trước khi sinh, chức vụ kết thúc trước khi bắt đầu.
  - Cảnh báo: cha/mẹ mất quá lâu trước khi con ra đời, hai người giữ cùng chức cùng lúc, sự kiện không có người tham gia, người tham gia không còn sống lúc đó.
  - Thông tin: mục chưa có nguồn.

## 6. Quyết định và đánh đổi

| Quyết định                                | Lý do                                                  | Đánh đổi                                                |
| ----------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------- |
| Một bảng quan hệ thay cho nhiều bảng      | Thêm loại quan hệ không cần migration                  | Kiểm tra loại đối tượng và vòng lặp nằm ở tầng dịch vụ  |
| Trích dẫn đa hình (`subject_table`, `id`) | Một bảng cho mọi loại thông tin                        | Không có khoá ngoại tới đối tượng được dẫn              |
| Bảng danh mục thay cho `ENUM`             | Admin thêm giá trị được ngay                           | Nhãn nằm ở bảng riêng `kg.label`                        |
| Postgres thay cho graph database          | Đủ cho quy mô hiện tại, chỉ phải vận hành một hệ thống | Tìm đường đi nạp cả đồ thị vào bộ nhớ API (giữ 30 giây) |
| Admin là app Vite riêng                   | Luôn sau đăng nhập, không cần SEO                      | Component dùng chung không được dùng API riêng của Next |
| Xoá mềm nhân vật, chính thể, sự kiện      | Hoàn tác được                                          | Mọi truy vấn phải lọc `deleted_at`                      |

## 7. Hướng mở rộng

Chưa làm, xếp theo mức gần với hệ thống hiện tại:

- **Học và ôn tập:** sinh câu hỏi từ quan hệ, ôn ngắt quãng. Không ra câu hỏi từ thông tin còn tranh cãi hoặc độ chắc chắn thấp.
- **Nhập hàng loạt:** mặc định chỉ xem trước, có `--apply` mới ghi; cần khử trùng lặp và hàng đợi duyệt trước khi công khai.
- **Sự kiện trong đồ thị,** gồm quan hệ nguyên nhân – kết quả.
- **Loại nút mới:** dòng họ/nhóm, tác phẩm. Thêm vào `kg.node_kind` và một bảng riêng, dùng lại toàn bộ `kg`.
- **Bản đồ:** `history.place` đã có toạ độ.
- **Bảng tổ tiên tính sẵn** (`services/closure.ts` mới là khung): chỉ làm khi đo thấy truy vấn tổ tiên chậm.
