import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { feedLocale } from "@/lib/feed";
import { isJobOpen } from "@/lib/jobs";

export const dynamic = "force-dynamic";

/** Public fields of up to 100 roles by slug, for the saved-roles page. Closed roles come back with `open: false`. */
export async function POST(req: Request) {
  let body: { slugs?: unknown; locale?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ jobs: [] }, { status: 400 });
  }
  const slugs = Array.isArray(body.slugs)
    ? [...new Set(body.slugs.filter((s): s is string => typeof s === "string" && /^[a-z0-9-]{1,191}$/.test(s)))].slice(0, 100)
    : [];
  if (slugs.length === 0) return NextResponse.json({ jobs: [] });
  const locale = feedLocale(typeof body.locale === "string" ? body.locale : null);

  const rows = await prisma.job.findMany({ where: { slug: { in: slugs }, OR: [{ publicAt: null }, { publicAt: { lte: new Date() } }] }, include: { translations: true } });
  const jobs = rows.map((j) => {
    const tr = j.translations.find((t) => t.locale === locale) ?? j.translations.find((t) => t.locale === "en") ?? j.translations[0];
    return {
      slug: j.slug,
      company: j.company,
      location: j.location,
      remote: j.remote,
      contractType: j.contractType,
      salaryMin: j.salaryMin,
      salaryMax: j.salaryMax,
      salaryCurrency: j.salaryCurrency,
      featured: j.featured,
      title: tr?.title ?? "",
      summary: tr?.summary ?? "",
      verifiedAt: j.verifiedAt,
      open: isJobOpen(j),
    };
  });
  return NextResponse.json({ jobs }, { headers: { "cache-control": "no-store" } });
}
