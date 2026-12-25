import type { MetadataRoute } from "next";
import { allCases, caseLastModified, SITE_URL } from "@/lib/cases/load";
import { SHOWCASE } from "@/showcase/entries";

export default function sitemap(): MetadataRoute.Sitemap {
  const cases = allCases().map((c) => ({ slug: c.slug, lastModified: caseLastModified(c) }));
  const latestCase = cases.map((c) => c.lastModified).sort().at(-1);
  return [
    { url: SITE_URL, ...(latestCase ? { lastModified: latestCase } : {}), changeFrequency: "daily" },
    { url: `${SITE_URL}/why`, changeFrequency: "monthly" },
    { url: `${SITE_URL}/cases`, ...(latestCase ? { lastModified: latestCase } : {}), changeFrequency: "daily" },
    { url: `${SITE_URL}/timeline`, ...(latestCase ? { lastModified: latestCase } : {}), changeFrequency: "weekly" },
    { url: `${SITE_URL}/films`, changeFrequency: "monthly" },
    ...SHOWCASE.map((e) => ({ url: `${SITE_URL}/films/${e.slug}`, lastModified: e.made, changeFrequency: "yearly" as const })),
    ...cases.map((c) => ({ url: `${SITE_URL}/cases/${c.slug}`, lastModified: c.lastModified, changeFrequency: "weekly" as const })),
  ];
}
