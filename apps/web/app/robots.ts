import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // Search results are not worth crawling. Pages marked noindex (graph, tree...) must stay
    // crawlable, or bots never see the tag.
    rules: { userAgent: "*", allow: "/", disallow: ["/search", "/ngau-nhien"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
