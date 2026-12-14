import { appDb } from "@/lib/app/db";
import { requireApp } from "@/lib/app/gate";
import { currentAccess } from "@/lib/app/entitlements-server";
import { buildDocx, cvDocSchema } from "@/lib/app/cv-doc";
import { buildCvPdf, isCvTemplate } from "@/lib/cv/pdf";
import { cvSectionLabels, docToText, versionContact, type CvDoc } from "@/lib/cv/render";
import { normalizeOrder } from "@/lib/cv/cv-options";
import { appLocale } from "@/lib/app/copy";
import { CV_V2_COPY } from "@/lib/app/copy-cv-v2";
import { cvDisplayLabel } from "@/lib/app/cv-rows";

export const dynamic = "force-dynamic";

/**
 * Download one CV version (APP-063) as ?format=pdf | docx | txt. Allowed whenever the person may view versions
 * (read-only included: the documents stay theirs). PDF uses the CV Review's builder in final mode.
 * Model: the version's own (`template`); `?template=` overrides it for a preview without saving. `?inline=1` opens it in the browser.
 * Section titles follow the version's language (`v.locale`), not the app language (spec CV IA §8.2).
 */
export async function GET(req: Request, { params }: { params: Promise<{ locale: string; id: string }> }) {
  await requireApp();
  const { id } = await params;
  const { account, ent } = await currentAccess();
  if (!account) return new Response(null, { status: 401 });
  if (!ent.can("cvVersions", "view")) return new Response(null, { status: 403 });
  const v = await appDb().cvVersion.findFirst({ where: { id, accountId: account.id } });
  if (!v) return new Response(null, { status: 404 });
  const parsed = cvDocSchema.safeParse(v.doc);
  if (!parsed.success) return new Response(null, { status: 422 });
  const doc = parsed.data as CvDoc;
  const p = await appDb().proProfile.findUnique({ where: { accountId: account.id }, select: { country: true } });
  const contact = versionContact(v.contact, account);
  const labels = cvSectionLabels(v.locale);
  const order = normalizeOrder(v.sectionOrder);
  // Weekly "Market Match · …" names come out as "Preparado com IA · …" in files and the PDF title too (APP-530 QA M2).
  const label = cvDisplayLabel(v.label, CV_V2_COPY[appLocale(account.locale)].source.MM_WEEKLY);
  const base = `${(account.name || "cv").replace(/[^\p{L}\p{N}]+/gu, "-")}-${label.replace(/[^\p{L}\p{N}]+/gu, "-")}`.replace(/^-+|-+$/g, "").slice(0, 80) || "cv";
  const q = new URL(req.url).searchParams;
  const format = q.get("format") ?? "pdf";
  const asked = q.get("template");
  const template = isCvTemplate(asked) ? asked : isCvTemplate(v.template) ? v.template : "classic";
  const disposition = q.get("inline") === "1" ? "inline" : "attachment";
  if (!["pdf", "docx", "txt"].includes(format)) return new Response(null, { status: 400 });
  // QA B-15: ASCII fallback + RFC 5987 UTF-8 name, so "José" downloads as José, not Jos%C3%A9.
  const ascii = base.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w.-]+/g, "-");
  const headers = (type: string, ext: string) => ({ "content-type": type, "content-disposition": `${disposition}; filename="${ascii}.${ext}"; filename*=UTF-8''${encodeURIComponent(base)}.${ext}`, "cache-control": "no-store" });

  if (format === "txt") return new Response(docToText(doc, contact, order, labels), { headers: headers("text/plain; charset=utf-8", "txt") });
  if (format === "docx") {
    const bytes = buildDocx(doc, contact, labels, template, order, v.accent);
    return new Response(Buffer.from(bytes), { headers: headers("application/vnd.openxmlformats-officedocument.wordprocessingml.document", "docx") });
  }
  const pdf = await buildCvPdf(doc, contact, { mode: "final", country: p?.country ?? "", title: label, template, labels, order, accent: q.has("accent") ? q.get("accent") : v.accent });
  return new Response(Buffer.from(pdf), { headers: headers("application/pdf", "pdf") });
}
