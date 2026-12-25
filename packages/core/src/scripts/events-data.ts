// Events of the Later Lê period (1416-1789), for add-events.ts. Written in our own words from the
// Vietnamese Wikipedia article named in `article`, which is what the citation points at.
//
// Dates: days before 1582 are Julian, as in those articles (checked against the lunar date each
// one also gives). Where a source only gives a lunar month, just the year is recorded.

type EventDate = { year: number; month?: number; day?: number; calendar?: "julian" };
type Part = {
  slug: string;
  kind?: "polity";
  role:
    | "commander"
    | "belligerent"
    | "signatory"
    | "victim"
    | "vanquished"
    | "organizer"
    | "participant";
  side?: 1 | 2;
  note?: string;
};

export type EventDef = {
  slug: string;
  name: string;
  otherNames?: string[];
  type: string;
  start: EventDate;
  end?: EventDate;
  /** Slug of the longer event this one belongs to; listed before it. */
  parent?: string;
  summary: string;
  outcome?: string;
  article: string;
  parts?: Part[];
};

const julian = (year: number, month: number, day?: number): EventDate => ({
  year,
  month,
  day,
  calendar: "julian",
});

export const events: EventDef[] = [
  {
    slug: "hoi-the-lung-nhai",
    name: "Hội thề Lũng Nhai",
    type: "other",
    start: { year: 1416 },
    summary:
      "Lê Lợi cùng 18 người thề chung sức chống quân Minh, hai năm trước khi khởi nghĩa. Các bộ sử cùng thời không chép việc này; Lê Quý Đôn sưu tầm lại từ gia phả và sắc phong vào thế kỷ 18.",
    article: "Hội thề Lũng Nhai",
    parts: [{ slug: "le-thai-to", role: "organizer" }],
  },
  {
    slug: "khoi-nghia-lam-son",
    name: "Khởi nghĩa Lam Sơn",
    type: "rebellion",
    start: julian(1418, 2, 7),
    end: julian(1427, 12),
    summary:
      "Lê Lợi xưng Bình Định vương, dựng cờ ở Lam Sơn chống ách cai trị của nhà Minh. Từ vùng núi Thanh Hoá, nghĩa quân dần làm chủ từ Thanh Hoá tới Thuận Hoá rồi tiến ra Bắc.",
    outcome: "Quân Minh rút về nước sau hội thề Đông Quan, Đại Việt giành lại độc lập.",
    article: "Khởi nghĩa Lam Sơn",
    parts: [
      { slug: "le-thai-to", role: "organizer" },
      { slug: "nguyen-trai", role: "participant" },
    ],
  },
  {
    slug: "tran-tot-dong-chuc-dong",
    name: "Trận Tốt Động – Chúc Động",
    otherNames: ["Trận Tụy Động"],
    type: "battle",
    start: julian(1426, 11, 5),
    end: julian(1426, 11, 7),
    parent: "khoi-nghia-lam-son",
    summary:
      "Các tướng Lam Sơn là Lý Triện, Đinh Lễ, Nguyễn Xí đánh bại đạo quân đông hơn nhiều lần của Vương Thông.",
    outcome: "Vương Thông phải lui về cố thủ trong thành Đông Quan.",
    article: "Trận Tốt Động – Chúc Động",
  },
  {
    slug: "tran-chi-lang-xuong-giang",
    name: "Trận Chi Lăng – Xương Giang",
    type: "battle",
    start: julian(1427, 9, 18),
    end: julian(1427, 10),
    parent: "khoi-nghia-lam-son",
    summary:
      "Loạt trận chặn hai đạo viện binh nhà Minh do Liễu Thăng và Mộc Thạnh chỉ huy trên đường tới Đông Quan.",
    outcome: "Liễu Thăng tử trận, Mộc Thạnh rút chạy; Vương Thông chấp nhận giảng hoà.",
    article: "Trận Chi Lăng – Xương Giang",
    parts: [{ slug: "le-thai-to", role: "commander", side: 1 }],
  },
  {
    slug: "hoi-the-dong-quan",
    name: "Hội thề Đông Quan",
    type: "treaty",
    start: julian(1427, 12, 10),
    parent: "khoi-nghia-lam-son",
    summary:
      "Lê Lợi và chủ tướng quân Minh Vương Thông lập lời thề: quân Minh rút về nước, nghĩa quân không truy hại.",
    outcome: "Hai bên giữ lời, chấm dứt 20 năm Đại Việt bị nhà Minh cai trị.",
    article: "Hội thề Đông Quan",
    parts: [{ slug: "le-thai-to", role: "signatory", side: 1 }],
  },
  {
    slug: "le-loi-len-ngoi",
    name: "Lê Lợi lên ngôi, lập nhà Hậu Lê",
    type: "founding",
    start: { year: 1428 },
    summary:
      "Lê Lợi lên ngôi vua, đặt niên hiệu Thuận Thiên, khôi phục quốc hiệu Đại Việt và mở đầu nhà Hậu Lê.",
    article: "Bình Ngô đại cáo",
    parts: [
      { slug: "le-thai-to", role: "organizer" },
      { slug: "nha-hau-le", kind: "polity", role: "participant" },
    ],
  },
  {
    slug: "binh-ngo-dai-cao",
    name: "Công bố Bình Ngô đại cáo",
    type: "other",
    start: { year: 1428 },
    summary:
      "Nguyễn Trãi thay lời Lê Lợi soạn bài cáo tuyên bố thắng lợi trước nhà Minh và khẳng định nền độc lập của Đại Việt.",
    article: "Bình Ngô đại cáo",
    parts: [
      { slug: "nguyen-trai", role: "organizer", note: "Người soạn" },
      { slug: "le-thai-to", role: "participant", note: "Bài cáo nhân danh ông" },
    ],
  },
  {
    slug: "vu-an-le-chi-vien",
    name: "Vụ án Lệ Chi viên",
    otherNames: ["Vụ án vườn vải"],
    type: "other",
    start: { year: 1442 },
    summary:
      "Lê Thái Tông đột ngột qua đời. Nguyễn Trãi và vợ là Nguyễn Thị Lộ bị triều đình kết tội giết vua. Nguyên nhân cái chết của nhà vua đến nay vẫn không rõ.",
    outcome: "Nguyễn Trãi bị xử tử cùng ba họ. Năm 1464, Lê Thánh Tông minh oan cho ông.",
    article: "Vụ án Lệ Chi viên",
    parts: [
      { slug: "nguyen-trai", role: "victim", note: "Bị kết tội oan" },
      { slug: "le-thai-tong", role: "participant", note: "Qua đời, dẫn tới vụ án" },
    ],
  },
  {
    slug: "chinh-bien-nghi-dan",
    name: "Lê Nghi Dân cướp ngôi",
    type: "assassination",
    start: { year: 1459 },
    summary:
      "Ban đêm, Lê Nghi Dân cùng hơn 100 quân bắc thang vào cung giết em trai là Lê Nhân Tông rồi tự lập làm vua, niên hiệu Thiên Hưng.",
    outcome: "Lê Nghi Dân giữ ngôi chưa đầy một năm.",
    article: "Lê Nghi Dân",
    parts: [
      { slug: "le-nghi-dan", role: "organizer" },
      { slug: "le-nhan-tong", role: "victim" },
    ],
  },
  {
    slug: "phe-truat-le-nghi-dan",
    name: "Các đại thần phế truất Lê Nghi Dân",
    type: "other",
    start: { year: 1460 },
    summary: "Các đại thần bàn mưu rồi lật đổ Lê Nghi Dân, giáng ông làm Lệ Đức hầu.",
    outcome: "Lê Tư Thành được đưa lên ngôi, tức Lê Thánh Tông.",
    article: "Lê Nghi Dân",
    parts: [
      { slug: "le-nghi-dan", role: "vanquished" },
      { slug: "le-thanh-tong", role: "participant", note: "Được đưa lên ngôi" },
    ],
  },
  {
    slug: "chien-tranh-viet-chiem-1471",
    name: "Chiến tranh Việt – Chiêm 1471",
    type: "war",
    start: julian(1470, 11, 28),
    end: { year: 1471 },
    summary:
      "Sau khi vua Chiêm là Trà Toàn đánh úp Hoá Châu, Lê Thánh Tông thân chinh đem quân thuỷ bộ đánh Chiêm Thành.",
    outcome: "Đại Việt thắng lớn, Trà Toàn dâng biểu xin hàng, Chiêm Thành suy yếu hẳn.",
    article: "Chiến tranh Việt – Chiêm (1471)",
    parts: [
      { slug: "le-thanh-tong", role: "commander", side: 1 },
      { slug: "nha-hau-le", kind: "polity", role: "belligerent", side: 1 },
    ],
  },
  {
    slug: "dung-bia-tien-si-1484",
    name: "Dựng bia tiến sĩ ở Văn Miếu",
    type: "other",
    start: { year: 1484 },
    summary:
      "Những tấm bia tiến sĩ đầu tiên được dựng ở Văn Miếu Thăng Long dưới thời Lê Thánh Tông, ghi tên người đỗ từ khoa thi năm 1442.",
    outcome: "Việc dựng bia kéo dài gần 300 năm; UNESCO ghi danh các bia này năm 2010.",
    article: "Bia tiến sĩ Văn Miếu Thăng Long",
    parts: [{ slug: "le-thanh-tong", role: "organizer" }],
  },
  {
    slug: "khoi-nghia-tran-cao",
    name: "Khởi nghĩa Trần Cảo",
    type: "rebellion",
    start: { year: 1516 },
    summary:
      "Trần Cảo nổi dậy ở Quỳnh Lâm rồi đem quân chiếm kinh thành. Vua Lê Tương Dực từng đích thân cầm quân đánh dẹp.",
    article: "Mạc Đăng Dung",
    parts: [{ slug: "le-tuong-duc", role: "belligerent" }],
  },
  {
    slug: "mac-dang-dung-lap-nha-mac",
    name: "Mạc Đăng Dung lập nhà Mạc",
    type: "abdication",
    start: { year: 1527 },
    summary:
      "Mạc Đăng Dung từ Cổ Trai trở lại kinh đô, ép Lê Cung Hoàng nhường ngôi rồi xưng hoàng đế, niên hiệu Minh Đức.",
    outcome: "Nhà Lê sơ chấm dứt; Lê Cung Hoàng bị giáng làm Cung vương và bị giam.",
    article: "Mạc Đăng Dung",
    parts: [
      { slug: "le-cung-hoang", role: "vanquished", note: "Bị ép nhường ngôi" },
      { slug: "nha-hau-le", kind: "polity", role: "vanquished" },
    ],
  },
  {
    slug: "noi-chien-le-mac",
    name: "Nội chiến Lê – Mạc",
    type: "war",
    start: { year: 1533 },
    end: { year: 1677 },
    summary:
      "Nhà Lê trung hưng chiếm từ Thanh Hoá trở vào, nhà Mạc giữ vùng Bắc Bộ. Sau năm 1592, tàn dư họ Mạc lui lên Cao Bằng.",
    outcome: "Nhà Mạc bị diệt. Mốc kết thúc được ghi khác nhau: 1677 hoặc 1683.",
    article: "Chiến tranh Lê – Mạc",
    parts: [
      { slug: "nha-hau-le", kind: "polity", role: "belligerent", side: 1 },
      { slug: "trinh-kiem", role: "commander", side: 1 },
      { slug: "trinh-tung", role: "commander", side: 1 },
    ],
  },
  {
    slug: "le-trung-hung",
    name: "Nguyễn Kim lập Lê Trang Tông, nhà Lê trung hưng",
    type: "founding",
    start: { year: 1533 },
    parent: "noi-chien-le-mac",
    summary:
      "Nguyễn Kim và các cựu thần chống nhà Mạc đón Lê Ninh từ Ai Lao về làm vua, tức Lê Trang Tông.",
    outcome: "Nhà Hậu Lê được tái lập, mở đầu cục diện Nam – Bắc triều.",
    article: "Lê Trang Tông",
    parts: [
      { slug: "nguyen-kim", role: "organizer" },
      { slug: "le-trang-tong", role: "participant", note: "Lên ngôi" },
      { slug: "trinh-kiem", role: "participant" },
    ],
  },
  {
    slug: "nguyen-hoang-vao-thuan-hoa",
    name: "Nguyễn Hoàng vào trấn thủ Thuận Hoá",
    type: "founding",
    start: { year: 1558 },
    summary:
      "Nguyễn Hoàng cùng gia quyến, tướng lĩnh và hàng nghìn đồng hương Thanh – Nghệ vào Thuận Hoá, đóng ở Ái Tử, Quảng Trị.",
    outcome: "Đặt nền móng cho các chúa Nguyễn ở Đàng Trong.",
    article: "Nguyễn Hoàng",
    parts: [
      { slug: "nguyen-hoang", role: "organizer" },
      { slug: "trinh-kiem", role: "participant", note: "Đồng ý và tâu xin vua cho đi" },
      { slug: "le-anh-tong", role: "participant", note: "Vua đương thời" },
    ],
  },
  {
    slug: "nguyen-hoang-ve-thuan-hoa-1600",
    name: "Nguyễn Hoàng rời Đông Đô về Thuận Hoá",
    type: "other",
    start: { year: 1600 },
    summary:
      "Sau 8 năm ở Đông Đô, Nguyễn Hoàng lấy cớ đi dẹp loạn để đem quân về Thuận Hoá, rồi dời dinh sang phía đông Ái Tử, gọi là Dinh Cát.",
    article: "Nguyễn Hoàng",
    parts: [
      { slug: "nguyen-hoang", role: "organizer" },
      { slug: "trinh-tung", role: "participant" },
    ],
  },
  {
    slug: "trinh-nguyen-phan-tranh",
    name: "Trịnh – Nguyễn phân tranh",
    type: "war",
    start: { year: 1627 },
    end: { year: 1777 },
    summary:
      "Đất nước chia đôi ở sông Gianh: vua Lê chúa Trịnh ở Đàng Ngoài, chúa Nguyễn ở Đàng Trong. Hai bên đều nhận là phò nhà Lê.",
    outcome: "Kết thúc khi chúa Nguyễn sụp đổ năm 1777.",
    article: "Trịnh – Nguyễn phân tranh",
    parts: [
      { slug: "chua-trinh", kind: "polity", role: "belligerent", side: 1 },
      { slug: "chua-nguyen", kind: "polity", role: "belligerent", side: 2 },
    ],
  },
  {
    slug: "trinh-trang-nam-tien-1627",
    name: "Trịnh Tráng nam tiến lần đầu",
    type: "battle",
    start: { year: 1627 },
    parent: "trinh-nguyen-phan-tranh",
    summary:
      "Lấy cớ chúa Nguyễn không nộp thuế cho vua Lê, Trịnh Tráng đem đại quân thuỷ bộ vào cửa Nhật Lệ, mở đầu cuộc chiến.",
    article: "Trịnh – Nguyễn phân tranh",
    parts: [
      { slug: "trinh-trang", role: "commander", side: 1 },
      { slug: "nguyen-phuc-nguyen", role: "belligerent", side: 2 },
    ],
  },
  {
    slug: "trinh-nguyen-giao-tranh-1648",
    name: "Quân Trịnh nam tiến lần thứ tư",
    type: "battle",
    start: { year: 1648 },
    parent: "trinh-nguyen-phan-tranh",
    summary: "Trịnh Tráng sai quân bộ đánh Nam Bố Chính, quân thuỷ đánh cửa Nhật Lệ.",
    outcome:
      "Quân Nguyễn định vượt sông Gianh phản công nhưng lui binh vì Nguyễn Phúc Lan qua đời.",
    article: "Trịnh – Nguyễn phân tranh",
    parts: [
      { slug: "trinh-trang", role: "organizer", side: 1 },
      { slug: "nguyen-phuc-lan", role: "belligerent", side: 2 },
    ],
  },
  {
    slug: "trinh-nguyen-giao-tranh-1672",
    name: "Quân Trịnh nam tiến lần thứ bảy",
    type: "battle",
    start: { year: 1672 },
    parent: "trinh-nguyen-phan-tranh",
    summary:
      "Sau khi đánh họ Mạc ở Cao Bằng, chúa Trịnh lại cử binh vào Nam. Trịnh Căn lĩnh quân thuỷ, Lê Thì Hiến lĩnh quân bộ.",
    outcome: "Sau lần này hai bên ngừng đánh nhau lớn cho tới năm 1774.",
    article: "Trịnh – Nguyễn phân tranh",
    parts: [
      { slug: "trinh-can", role: "commander", side: 1 },
      { slug: "trinh-tac", role: "organizer", side: 1 },
      { slug: "nguyen-phuc-tan", role: "belligerent", side: 2 },
    ],
  },
  {
    slug: "dat-phu-gia-dinh",
    name: "Đặt phủ Gia Định",
    type: "founding",
    start: { year: 1698 },
    summary:
      "Chúa Nguyễn Phúc Chu cử Nguyễn Hữu Cảnh làm Thống suất, vào kinh lược xứ Đồng Nai và đặt phủ Gia Định.",
    outcome: "Vùng Đồng Nai – Gia Định thành đơn vị hành chính của Đàng Trong.",
    article: "Nguyễn Hữu Cảnh",
    parts: [
      { slug: "nguyen-phuc-chu", role: "organizer" },
      { slug: "chua-nguyen", kind: "polity", role: "participant" },
    ],
  },
  {
    slug: "quan-trinh-chiem-phu-xuan",
    name: "Quân Trịnh chiếm Phú Xuân",
    type: "war",
    start: { year: 1774 },
    end: { year: 1775 },
    parent: "trinh-nguyen-phan-tranh",
    summary:
      "Trịnh Sâm sai Hoàng Ngũ Phúc đem quân vào Nam, ban đầu lấy danh nghĩa giúp chúa Nguyễn đánh Tây Sơn.",
    outcome: "Đầu năm 1775 quân Trịnh vào Phú Xuân. Đây là cuộc chiến Trịnh – Nguyễn cuối cùng.",
    article: "Trịnh – Nguyễn phân tranh",
    parts: [
      { slug: "trinh-sam", role: "organizer", side: 1 },
      { slug: "nguyen-phuc-thuan", role: "vanquished", side: 2 },
    ],
  },
  {
    slug: "nan-kieu-binh",
    name: "Nạn kiêu binh",
    otherNames: ["Loạn kiêu binh"],
    type: "rebellion",
    start: { year: 1782 },
    end: { year: 1786 },
    summary:
      "Trịnh Sâm mất, Trịnh Cán được lập làm chúa. Lính tam phủ gốc Thanh – Nghệ nổi dậy, tôn Trịnh Khải lên thay rồi lộng hành ở kinh thành.",
    outcome: "Triều đình Lê – Trịnh rối loạn cho tới khi quân Tây Sơn ra Bắc.",
    article: "Loạn kiêu binh",
    parts: [
      { slug: "trinh-khai", role: "participant", note: "Được lính tôn lên làm chúa" },
      { slug: "trinh-can-2", role: "vanquished", note: "Bị truất ngôi chúa" },
    ],
  },
  {
    slug: "tran-rach-gam-xoai-mut",
    name: "Trận Rạch Gầm – Xoài Mút",
    type: "battle",
    start: { year: 1785, month: 1, day: 19 },
    end: { year: 1785, month: 1, day: 20 },
    summary:
      "Trên khúc sông Rạch Gầm – Xoài Mút, quân Tây Sơn do Nguyễn Huệ chỉ huy phục kích liên quân Xiêm – Nguyễn.",
    outcome: "Quân Tây Sơn thắng chỉ trong khoảng nửa ngày.",
    article: "Trận Rạch Gầm – Xoài Mút",
  },
  {
    slug: "tay-son-ra-bac-1786",
    name: "Quân Tây Sơn ra Bắc, diệt họ Trịnh",
    type: "war",
    start: { year: 1786 },
    summary: "Nguyễn Huệ cùng Nguyễn Hữu Chỉnh đem quân Tây Sơn tiến nhanh ra Bắc Hà.",
    outcome: "Chính quyền chúa Trịnh sụp đổ.",
    article: "Loạn kiêu binh",
    parts: [
      { slug: "trinh-khai", role: "vanquished" },
      { slug: "chua-trinh", kind: "polity", role: "vanquished" },
    ],
  },
  {
    slug: "tran-ngoc-hoi-dong-da",
    name: "Trận Ngọc Hồi – Đống Đa",
    otherNames: ["Chiến thắng Kỷ Dậu"],
    type: "battle",
    start: { year: 1789, month: 1, day: 30 },
    summary:
      "Mồng 5 Tết Kỷ Dậu, vua Quang Trung đánh tan quân Thanh do Tôn Sĩ Nghị chỉ huy, vào Đại Việt theo lời cầu viện của Lê Chiêu Thống.",
    outcome: "Quân Tây Sơn vào Thăng Long ngay chiều hôm đó, Tôn Sĩ Nghị bỏ chạy.",
    article: "Trận Ngọc Hồi – Đống Đa",
    parts: [{ slug: "le-chieu-thong", role: "vanquished", note: "Cầu viện nhà Thanh" }],
  },
];
