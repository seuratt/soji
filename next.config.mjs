// Plain JavaScript on purpose: Hostinger's build host cannot run Next's native SWC (old glibc), and without it Next 16.4 cannot
// load a next.config.ts (build failed 2026-11-11). Keep this file free of TypeScript syntax.
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/** @type {import("next").NextConfig} */
const nextConfig = {
  output: "standalone",
  // APP-550: the ESCO dataset is read from disk by src/lib/app/esco.ts; make sure the standalone build ships it.
  outputFileTracingIncludes: { "/**/*": ["./data/esco-derived/**", "./data/orgs/**", "./data/places/**"] },
  // Do not advertise the framework in response headers.
  poweredByHeader: false,
  // The spell-check dictionaries are read from disk next to their package: keep them out of the bundle.
  serverExternalPackages: ["nspell", "dictionary-en", "dictionary-en-gb", "dictionary-es"],
  // Build host (Hostinger) hits its thread limit with the default 63 workers; keep the build small.
  experimental: { cpus: 4, serverActions: { bodySizeLimit: "6mb" } },
  async headers() {
    // Private CV pages (token in the URL): never indexed, also blocked in robots.txt (spec 18.7.6).
    const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
    // Data files and generated images are for assistants, readers and feed apps, not for search results: Google crawled them and listed
    // them as "crawled, not indexed". A noindex header tidies the report and does not stop anyone from reading them.
    const dataOnly = [{ key: "X-Robots-Tag", value: "noindex" }];
    // Security headers (audit S6). HSTS without includeSubDomains: other sojistudio.com subdomains are not checked here.
    const security = [
      { key: "Strict-Transport-Security", value: "max-age=31536000" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
    ];
    // Pages with a private token in the URL, the admin and the app: send no Referer at all.
    const noReferrer = [{ key: "Referrer-Policy", value: "no-referrer" }];
    return [
      { source: "/:path*", headers: security },
      { source: "/admin/:path*", headers: noReferrer },
      { source: "/:locale(en|pt|es)/app/:path*", headers: noReferrer },
      ...["r", "pack", "verify", "delete", "done", "stop"].flatMap((p) => [
        { source: `/cv-review/${p}/:path*`, headers: noReferrer },
        { source: `/:locale(pt|es|fr|de|it|hi)/cv-review/${p}/:path*`, headers: noReferrer },
      ]),
      ...["r", "pack", "verify", "delete"].flatMap((p) => [
        { source: `/cv-review/${p}/:path*`, headers: noindex },
        { source: `/:locale(pt|es|fr|de|it|hi)/cv-review/${p}/:path*`, headers: noindex },
      ]),
      // Files in /public are served with max-age=0 by default and the host's CDN does not cache them, so every view of a logo or banner
      // reached the Node process. A day in the browser (plus a week of stale-while-revalidate) removes most of those requests. Names that
      // change (banners per campaign, per language) are new URLs, so a long time is safe.
      ...["logos", "partners", "social"].map((dir) => ({
        source: `/${dir}/:path*`,
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      })),
      { source: "/feed/:path*", headers: dataOnly },
      { source: "/og/:path*", headers: dataOnly },
      { source: "/mcp", headers: dataOnly },
    ];
  },
  async redirects() {
    return [
      // The www host served a full duplicate of the site; send it to the canonical host.
      { source: "/:path*", has: [{ type: "host", value: "www.hiring.sojistudio.com" }], destination: "https://hiring.sojistudio.com/:path*", permanent: true },
      // The calculator lives at /freelance-calculator; people (and one old link) type /calculator.
      { source: "/calculator", destination: "/freelance-calculator", permanent: true },
      // Browsers ask for /favicon.ico on every page; the icon lives at /icon.png (QA B-17).
      { source: "/favicon.ico", destination: "/icon.png", permanent: true },
      { source: "/:locale(pt|es|fr|de|it|hi)/calculator", destination: "/:locale/freelance-calculator", permanent: true },
    ];
  },
};

export default withNextIntl(nextConfig);
