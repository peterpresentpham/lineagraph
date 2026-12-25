import Link from "next/link";
import { Logo } from "@/components/Logo";
import { nav } from "@/lib/nav";

const about = [
  { href: "/gioi-thieu", label: "Giới thiệu" },
  { href: "/nguon", label: "Nguồn tư liệu" },
  { href: "/bao-loi", label: "Báo lỗi" },
  { href: "/quyen-rieng-tu", label: "Quyền riêng tư" },
  { href: "/dieu-khoan", label: "Điều khoản" },
];

type ColumnProps = { title: string; links: { href: string; label: string }[]; split?: boolean };

function Column({ title, links, split }: ColumnProps) {
  return (
    <div>
      <h2 className="text-muted-foreground font-sans text-sm font-normal">{title}</h2>
      <ul
        className={split ? "mt-2 grid grid-cols-2 gap-x-6" : "mt-2 grid gap-x-6 max-md:grid-cols-2"}
      >
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="text-foreground inline-block py-1.5 text-[0.9375rem]">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="on-lacquer mt-20 print:mt-8 print:bg-transparent print:text-black">
      <div className="container-page py-12">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1.2fr_0.8fr]">
          <div className="max-w-sm">
            <Logo />
            <p className="text-muted-foreground mt-4 text-[0.9375rem]">
              Học lịch sử thế giới qua từng dòng phả hệ: ai là cha của ai, ai kế vị ai, và hai người
              có họ hàng thế nào.
            </p>
          </div>
          <Column title="Khám phá" links={nav} split />
          <Column title="Về Sử Phả" links={about} />
        </div>
        <p className="text-muted-foreground mt-10 border-t pt-5 text-sm">
          Dữ liệu được chia sẻ theo giấy phép{" "}
          <a
            href="https://creativecommons.org/licenses/by-sa/4.0/deed.vi"
            rel="license noreferrer"
            className="text-foreground underline"
          >
            CC BY-SA 4.0
          </a>
          . Xem cách ghi nguồn ở trang{" "}
          <Link href="/gioi-thieu#giay-phep" className="text-foreground underline">
            Giới thiệu
          </Link>
          .
        </p>
      </div>
    </footer>
  );
}
