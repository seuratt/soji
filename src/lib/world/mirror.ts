import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma-world";
import { wdb } from "./db";
import { dedupKeyOf, primaryCountry } from "./store";
import { roleSignals } from "./signals";
import { summaryOf } from "@/lib/tech-jobs/queries";

/**
 * Remote roles in Worldwide Jobs: every open Tech & Startups role gets a short entry here (no description, techSlug = its page),
 * so the Worldwide list and filters include remote work while each role keeps one page. Roles that closed in Tech & Startups
 * close here. At most `maxNew` new entries per call (the first run copies ~24 000).
 */
export async function mirrorRemote(now = new Date(), maxNew = 3000) {
  const db = wdb();
  const open = new Set((await prisma.techJob.findMany({ where: { closedAt: null }, select: { externalId: true } })).map((r) => r.externalId));
  const mirrored = await db.worldJob.findMany({ where: { techSlug: { not: null }, closedAt: null }, select: { externalId: true } });
  const have = new Set(mirrored.map((r) => r.externalId));
  const toClose = mirrored.map((r) => r.externalId).filter((id) => !open.has(id));
  let closed = 0;
  for (let i = 0; i < toClose.length; i += 500) closed += (await db.worldJob.updateMany({ where: { externalId: { in: toClose.slice(i, i + 500) } }, data: { closedAt: now } })).count;

  const toAdd = [...open].filter((id) => !have.has(id)).slice(0, maxNew);
  let added = 0;
  for (let i = 0; i < toAdd.length; i += 200) {
    const rows = await prisma.techJob.findMany({
      where: { externalId: { in: toAdd.slice(i, i + 200) } },
      select: { externalId: true, source: true, board: true, slug: true, company: true, title: true, url: true, applyUrl: true, location: true, countries: true, regions: true, area: true, description: true, words: true, salary: true, postedAt: true, firstSeenAt: true, lastSeenAt: true },
    });
    for (const r of rows) {
      const countries = Array.isArray(r.countries) ? r.countries.filter((c): c is string => typeof c === "string") : [];
      const data = {
        source: r.source, board: r.board.slice(0, 120), company: r.company, title: r.title, url: r.url, applyUrl: r.applyUrl, location: r.location,
        countries, country: primaryCountry(countries), regions: r.regions, workMode: "remote", area: r.area, summary: summaryOf(r.description).slice(0, 220),
        descZ: null, words: r.words, salary: r.salary,
        ...roleSignals(r.description, { salary: r.salary, country: primaryCountry(countries), workMode: "remote" }), variants: Prisma.DbNull, techSlug: r.slug, dedupKey: dedupKeyOf(r.company, r.title, r.location, "remote"),
        postedAt: r.postedAt, lastSeenAt: r.lastSeenAt, missCount: 0, closedAt: null,
      };
      // A role first stored here in full (a Workday posting read before Tech & Startups had it) becomes a short entry.
      await db.worldJob.upsert({ where: { externalId: r.externalId }, create: { externalId: r.externalId, slug: `r-${r.slug}`.slice(0, 191), firstSeenAt: r.firstSeenAt, ...data }, update: data });
      added++;
    }
  }
  return { added, closed, waiting: Math.max(0, open.size - have.size - added) };
}
