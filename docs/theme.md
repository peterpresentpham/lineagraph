# Giao diện

Web và admin dùng chung theme trong `packages/ui/src/theme/`. Muốn đổi diện mạo thì sửa theme, không sửa từng component.

## Bốn lớp

| File            | Nội dung                                                                               |
| --------------- | -------------------------------------------------------------------------------------- |
| `tokens.css`    | Nguyên liệu: thang màu, khoảng cách, bo góc, đổ bóng, cỡ chữ, chuyển động              |
| `semantic.css`  | Ý nghĩa: `background`, `card`, `primary`, `border`..., mỗi biến có giá trị sáng và tối |
| `base.css`      | Mặc định cho thẻ HTML, tôn trọng "giảm chuyển động"                                    |
| `utilities.css` | Lớp ghép sẵn: `surface`, `surface-interactive`, `container-page`, `on-lacquer`...      |

`fonts.css` nạp font tự lưu, không gọi Google Fonts: Be Vietnam Pro cho nội dung (`font-sans`), Newsreader cho tiêu đề (`font-serif`).

**Component chỉ dùng tên ý nghĩa** (`bg-card`, `text-muted-foreground`), không dùng bậc màu thô như `bg-brand-600`.

## Token hay dùng

- **Màu:** `brand` (đỏ son, hành động chính), `indigo` (thông tin), `gold` (điểm nhấn), `stone` (nền, chữ khi sáng), `night` (nền, chữ khi tối).
- **Sáng/tối:** mỗi biến khai báo một lần bằng `light-dark()`. Mặc định theo hệ điều hành, `ThemeToggle` ép bằng `data-theme` trên `<html>`.
- **Khoảng cách bố cục:** `gutter` (lề trang), `section` (giữa các mục), `stack` (giữa các khối), `header`, `sidebar`. Dùng như `px-gutter`, `mt-section`.
- **Bề rộng:** `max-w-page`, `max-w-narrow`, `max-w-prose-page`.
- **Chữ:** `text-display`, `text-headline`, `text-title`.
- **Bo góc:** mọi cỡ `rounded-*` suy ra từ `--radius`.

Đổi màu thì chạy `pnpm check:contrast` để kiểm tra độ tương phản.

## Riêng web công khai

`apps/web/app/globals.css` ghi đè vài token: bo góc nhỏ hơn (`0.5rem`), trang hẹp hơn (`80rem`), gần như không đổ bóng.

- **Nhận diện là nền đỏ sơn son, điểm vàng** (`--lacquer*`), dùng ở đầu trang chủ, kết quả họ hàng, thử thách, chân trang. `on-lacquer` tô nền và đổi luôn các token bên trong, nên component thường đặt vào vẫn đọc được.
- **Không dùng:** gradient, chữ in hoa giãn cách phía trên tiêu đề, tiêu đề tô một phần màu khác. Các lớp như `text-gradient`, `eyebrow` còn trong theme nhưng không dùng ở web.
- **Hoạ tiết duy nhất là `BronzeDrum`** (mặt trống đồng), chỉ đặt trên nền sơn.

### Chuyển động

- Gắn `data-reveal` để phần tử hiện dần khi cuộn tới. `data-reveal="draw"` vẽ đường dọc, `data-reveal="pop"` bật lên. Thêm `style={order(i)}` (`lib/motion.ts`) để cả nhóm hiện lần lượt.
- `MotionObserver` phát animation khi phần tử vào màn hình. Nội dung chỉ bị ẩn khi `<html>` có class `motion`, tức là khi người dùng không bật "giảm chuyển động". Nếu script của trang lỗi, class tự gỡ sau 8 giây.
- Không gắn `data-reveal` lên khối có danh sách gợi ý bật ra, trừ khi khối đó có `relative z-10`.

### Component chính

Nằm trong `apps/web/components/`:

- `SpanChart`: mỗi hàng một tên và một thanh trên cùng trục năm. Dùng cho chính thể, dòng thời gian, người giữ chức. Khoảng trống dài được rút ngắn (`lib/time-scale.ts`).
- `Lineage`: cha mẹ, người đó, vợ/chồng, con.
- `EventTimeline`: sự kiện trên một trục dọc, chia theo thế kỷ.
- `DetailPage`: khung chung của trang nhân vật, chính thể, sự kiện. Mỗi thông tin chỉ nên xuất hiện một lần trên trang.

## Dùng theme cho app mới

1. Thêm dependency `@lineagraph/ui`.
2. Trong CSS gốc: `@import "tailwindcss"; @import "@lineagraph/ui/src/theme.css";`.
3. Chạy `themeInitScript` trong `<head>` để không bị nháy màu khi tải trang. Admin dùng file riêng `public/theme-init.js` vì chính sách bảo mật của nó không cho script viết thẳng trong trang.
