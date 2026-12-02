import { appDb } from "@/lib/app/db";
import { requireApp } from "@/lib/app/gate";
import { currentAccess } from "@/lib/app/entitlements-server";
import { buildDocx } from "@/lib/app/cv-doc";
import { buildCvPdf } from "@/lib/cv/pdf";
import { cvSectionLabels, type CvDoc } from "@/lib/cv/render";

export const dynamic = "force-dynamic";

/**
 * APP-557 (Lead decision 4) · the cover letter of a ready preparation as ?format=pdf | docx, with the same renderers and
 * look as the CV (name and e-mail on top, the letter's paragraphs, no section heading). Only the person's own letters.
 */
export async function GET(req: Request, { params }: { params: Promise<{ locale: string; prepId: string }> }) {
  await requireApp();
  const { prepId } = await params;
  const { account, ent } = await currentAccess();
  if (!account) return new Response(null, { status: 401 });
  if (!ent.can("cvVersions", "view")) return new Response(null, { status: 403 });
  const row = await appDb().jobPrep.findFirst({ where: { id: prepId, accountId: account.id, kind: "LETTER", status: "READY" }, select: { message: true, jobTitle: true, company: true, language: true, messageLocale: true } });
  if (!row?.message) return new Response(null, { status: 404 });
  const format = new URL(req.url).searchParams.get("format") ?? "pdf";
  if (!["pdf", "docx"].includes(format)) return new Response(null, { status: 400 });
  const doc = { headline: "", summary: row.message, experience: [], education: [], skills: [], languages: [], certifications: [], links: [] } as unknown as CvDoc;
  const contact = { name: account.name || undefined, email: account.email };
  const labels = { ...cvSectionLabels(row.language ?? row.messageLocale ?? account.locale), summary: "" };
  const base = `${account.name || "carta"}-${row.jobTitle}-${row.company}`.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "carta";
  const ascii = base.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w.-]+/g, "-");
  const headers = (type: string, ext: string) => ({ "content-type": type, "content-disposition": `attachment; filename="${ascii}.${ext}"; filename*=UTF-8''${encodeURIComponent(base)}.${ext}`, "cache-control": "no-store" });
  if (format === "docx") return new Response(Buffer.from(buildDocx(doc, contact, labels, "classic", ["summary"])), { headers: headers("application/vnd.openxmlformats-officedocument.wordprocessingml.document", "docx") });
  const pdf = await buildCvPdf(doc, contact, { mode: "final", country: "", title: `${row.jobTitle} · ${row.company}`, template: "classic", labels, order: ["summary"] });
  return new Response(Buffer.from(pdf), { headers: headers("application/pdf", "pdf") });
}
