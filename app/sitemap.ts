import type { MetadataRoute } from "next";

const SITE = "https://oms.vigs.dev";
// A fixed date: the sitemap is built once, and a clock read would make it dynamic.
const UPDATED = "2026-12-29";

// The pages worth finding. Today, Progress, Food and Me are personal and live in the browser.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE, lastModified: UPDATED, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE}/setup`, lastModified: UPDATED, changeFrequency: "monthly", priority: 0.6 },
  ];
}
