import type { MetadataRoute } from "next"

// /sitemap.xml for https://coloradobps.com: the public, indexable pages only. A page with robots index: false is never listed (Search Console error).
// Replaces public/sitemap.xml, which listed the Washington site's pages (live audit 2026-12-10 2:00 PM CT). Test: scripts/test-sitemap.cjs.
export const SITE_ORIGIN = "https://coloradobps.com"

export const SITEMAP_ROUTES: ReadonlyArray<{ path: string; changeFrequency: "weekly" | "monthly" | "yearly"; priority: number }> = [
  { path: "/", changeFrequency: "weekly", priority: 1.0 },
  { path: "/pricing", changeFrequency: "monthly", priority: 0.9 },
  { path: "/about", changeFrequency: "monthly", priority: 0.7 },
  { path: "/accessibility", changeFrequency: "yearly", priority: 0.2 },
  { path: "/privacy-policy", changeFrequency: "yearly", priority: 0.2 },
  { path: "/terms-of-service", changeFrequency: "yearly", priority: 0.2 },
]

/** Pages that exist but are not in the sitemap, and why. */
export const SITEMAP_EXCLUDED: Readonly<Record<string, string>> = {
  "/thank-you": "noindex, confirmation page",
  "/resources/webinar-signup": "noindex",
  "/unsubscribe": "private, email unsubscribe",
}

export default function sitemap(): MetadataRoute.Sitemap {
  return SITEMAP_ROUTES.map(({ path, changeFrequency, priority }) => ({
    url: path === "/" ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${path}`,
    changeFrequency,
    priority,
  }))
}
