export const xml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export type RssItem = { id: string; url: string; title: string; summary: string; date: Date; category?: string };

/** RSS 2.0 document. Cached at the edge for an hour; items link to SOJI pages. */
export function rssResponse(opts: { title: string; link: string; self: string; description: string; language: string; items: RssItem[] }) {
  const last = opts.items.reduce((m, i) => (i.date > m ? i.date : m), new Date(0));
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${xml(opts.title)}</title>
<link>${xml(opts.link)}</link>
<atom:link href="${xml(opts.self)}" rel="self" type="application/rss+xml"/>
<description>${xml(opts.description)}</description>
<language>${xml(opts.language)}</language>
<lastBuildDate>${(opts.items.length ? last : new Date()).toUTCString()}</lastBuildDate>
${opts.items
  .map(
    (i) => `<item>
<title>${xml(i.title)}</title>
<link>${xml(i.url)}</link>
<guid isPermaLink="true">${xml(i.url)}</guid>
<pubDate>${i.date.toUTCString()}</pubDate>${i.category ? `\n<category>${xml(i.category)}</category>` : ""}
<description>${xml(i.summary)}</description>
</item>`,
  )
  .join("\n")}
</channel>
</rss>
`;
  return new Response(body, {
    headers: {
      "content-type": "application/rss+xml; charset=utf-8",
      "access-control-allow-origin": "*",
      "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
