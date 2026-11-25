import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { toBlocks } from "./text";

export const TECH_PAGE_SIZE = 30;
/** Role pages are indexed only with a real description (spec §9/§15). */
export const MIN_INDEX_WORDS = 150;

const cardSelect = { id: true, slug: true, title: true, company: true, location: true, postedAt: true, firstSeenAt: true, source: true } as const;

export async function listTechJobs(q: string, page: number) {
  const term = q.trim().slice(0, 80);
  const where: Prisma.TechJobWhereInput = {
    closedAt: null,
    ...(term && { OR: [{ title: { contains: term } }, { company: { contains: term } }] }),
  };
  const [total, jobs] = await Promise.all([
    prisma.techJob.count({ where }),
    prisma.techJob.findMany({ where, select: cardSelect, orderBy: [{ postedAt: "desc" }, { firstSeenAt: "desc" }], skip: (page - 1) * TECH_PAGE_SIZE, take: TECH_PAGE_SIZE }),
  ]);
  return { total, jobs, totalPages: Math.max(1, Math.ceil(total / TECH_PAGE_SIZE)) };
}

export const getTechJob = (slug: string) => prisma.techJob.findUnique({ where: { slug } });

export const countryList = (raw: unknown): string[] => (Array.isArray(raw) ? raw.filter((c): c is string => typeof c === "string") : []);

export function countryNames(codes: string[], locale: string) {
  const names = new Intl.DisplayNames([locale === "pt" ? "pt-PT" : locale], { type: "region" });
  return codes.filter((c) => /^[A-Z]{2}$/i.test(c)).map((c) => { try { return names.of(c.toUpperCase()) ?? c; } catch { return c; } });
}

const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);
/** The same text the page shows, as simple HTML for JobPosting.description. */
export const descriptionHtml = (text: string) =>
  toBlocks(text).map((b) => (b.kind === "list" ? `<ul>${b.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : `<p>${b.lines.map(esc).join("<br>")}</p>`)).join("");
