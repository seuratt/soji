/** Common Crawl board discovery (scripts/world-cc-discover.ts): index URL patterns per ATS and the board id in a crawled URL. */
export const CC_PATTERNS = {
  greenhouse: ["boards.greenhouse.io/*", "job-boards.greenhouse.io/*", "job-boards.eu.greenhouse.io/*"],
  lever: ["jobs.lever.co/*", "jobs.eu.lever.co/*"],
  ashby: ["jobs.ashbyhq.com/*"],
  personio: ["*.jobs.personio.de", "*.jobs.personio.com"],
  recruitee: ["*.recruitee.com"],
  teamtailor: ["*.teamtailor.com"],
  workable: ["apply.workable.com/*"],
  bamboohr: ["*.bamboohr.com"],
  smartrecruiters: ["jobs.smartrecruiters.com/*", "careers.smartrecruiters.com/*"],
  paylocity: ["recruiting.paylocity.com/*"],
  breezy: ["*.breezy.hr"],
} as const;
export type CcAts = keyof typeof CC_PATTERNS;

/** Sub-domains and first path parts that belong to the ATS itself, not to a company. */
const RESERVED = new Set(["www", "app", "api", "help", "support", "status", "blog", "docs", "careers", "career", "jobs", "assets", "static", "cdn", "marketplace",
  "partners", "embed", "j", "v1", "oneclick-ui", "sr-jobs", "login", "signup", "en", "de", "fr", "es", "search", "sitemap.xml", "robots.txt", "favicon.ico", "info", "mail"]);

const ok = (id: string | undefined, re = /^[a-z0-9][a-z0-9._-]{1,80}$/i) => (id && re.test(id) && !RESERVED.has(id.toLowerCase()) ? id : null);

/** The company board id a crawled URL belongs to, or null (ATS pages, assets, malformed URLs). */
export function extractTenant(ats: CcAts, raw: string): string | null {
  let u: URL;
  try { u = new URL(raw.startsWith("http") ? raw : `https://${raw}`); } catch { return null; }
  const host = u.hostname.toLowerCase();
  const seg = u.pathname.split("/").filter(Boolean);
  switch (ats) {
    case "greenhouse":
      if (seg[0] === "embed") return ok(u.searchParams.get("for")?.toLowerCase());
      return ok(seg[0]?.toLowerCase());
    case "lever":
    case "ashby":
    case "workable":
      return ok(seg[0]?.toLowerCase());
    case "smartrecruiters":
      return ok(seg[0]);
    case "personio":
    case "recruitee":
    case "teamtailor":
    case "breezy":
      return ok(host.split(".")[0]);
    case "bamboohr":
      return /^\/(careers|jobs)/i.test(u.pathname) ? ok(host.split(".")[0]) : null;
    case "paylocity": {
      const m = /\/recruiting\/jobs\/all\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i.exec(u.pathname);
      return m ? m[1].toLowerCase() : null;
    }
  }
}
