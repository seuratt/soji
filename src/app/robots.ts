import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Search and AI-assistant crawlers are welcome on public pages and on the read-only feeds. */
const AI_AGENTS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "GPTBot",
  "PerplexityBot",
  "Perplexity-User",
  "ClaudeBot",
  "Claude-User",
  "Claude-SearchBot",
  "Google-Extended",
  "Applebot-Extended",
  "Bingbot",
];

export default function robots(): MetadataRoute.Robots {
  // Private CV result, pack, confirmation and deletion pages carry a secret token: keep them out (with or without a locale prefix).
  const cvPrivate = ["r", "pack", "verify", "delete"].flatMap((p) => [`/cv-review/${p}/`, `/*/cv-review/${p}/`]);
  // The SOJI App is a private, signed-in area (spec §6): never crawled. Exact prefixes only, so "/apply…" or "/jobs/app…" stay open.
  const appPrivate = ["", "/pt", "/es"].flatMap((p) => [`${p}/app$`, `${p}/app/`]);
  // Filtered and searched lists (noindex anyway): crawlers following every filter link walked rare filter mixes that each scan
  // millions of rows of the Worldwide store and took the site down (2026-12-01). Plain lists and ?page=N stay open.
  const filtered = ["worldwide", "tech-startups"].flatMap((list) =>
    ["q", "loc", "mode", "country", "area", "region", "visa", "salary", "days"].map((k) => `/*jobs/${list}?*${k}=`),
  );
  const disallow = ["/admin", "/api", ...appPrivate, ...cvPrivate, ...filtered];
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow },
      { userAgent: AI_AGENTS, allow: ["/", "/feed/", "/llms.txt", "/llms-full.txt"], disallow },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
