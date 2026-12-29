import type { MetadataRoute } from "next";

const SITE = "https://oms.vigs.dev";

// Search engines may read the pages, not the API routes.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/dev/"] },
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}
