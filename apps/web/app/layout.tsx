import { MotionObserver } from "@/components/MotionObserver";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { motionInitScript } from "@/lib/motion";
import { SITE_URL } from "@/lib/site";
import { themeInitScript } from "@lineagraph/ui";
import type { Metadata, Viewport } from "next";
import "./globals.css";

const description = "Học lịch sử thế giới qua phả hệ, nhân vật và triều đại";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Sử Phả", template: "%s · Sử Phả" },
  description,
  keywords: ["lịch sử thế giới", "phả hệ", "gia phả", "triều đại", "nhân vật lịch sử"],
  openGraph: {
    title: "Sử Phả",
    description,
    siteName: "Sử Phả",
    locale: "vi_VN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Sử Phả",
    description,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfaf8" },
    { media: "(prefers-color-scheme: dark)", color: "#0e0f15" },
  ],
};

type Props = { children: React.ReactNode };

export default function RootLayout({ children }: Props) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript + ";" + motionInitScript }} />
      </head>
      <body>
        <a
          href="#main"
          className="bg-background text-foreground focus:ring-ring sr-only z-[60] rounded-md px-4 py-2 focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:ring-2"
        >
          Bỏ qua, tới nội dung chính
        </a>
        <MotionObserver />
        <div className="flex min-h-screen flex-col">
          <SiteHeader />
          <main id="main" className="container-page flex-1 py-8 md:py-12">
            {children}
          </main>
          <SiteFooter />
        </div>
      </body>
    </html>
  );
}
