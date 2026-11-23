import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { CvAnalysisResult, type CvAnalysisResultT, type CvFills } from "./schema";
import { applyFills, cleanContact, docToText, type Contact } from "./render";
import { buildCvPdf, PDF_TEMPLATES, type PdfTemplate } from "./pdf";
import { listMarkers, stripMarkers } from "./validate";
import { contactFromText, normalizeLink, profileLinks } from "./contact";
import { analyzeCv } from "./analyze";
import { extractFile, extractPasted } from "./extract";
import { isTargetField } from "./constants";
import { transition } from "./events";
import { purgeAfterFrom } from "./purge";
import { sendDeliveryEmail } from "./emails";
import { deliverPack } from "./pack";
import { applyVariant } from "./variants";
import { PDFDocument } from "pdf-lib";

type Row = { aiResult: unknown; fills: unknown; email: string; country: string; targetField: string; extractedText?: string | null };

export function parseAnalysis(raw: unknown): CvAnalysisResultT | null {
  const r = CvAnalysisResult.safeParse(raw);
  if (!r.success) return null;
  // The customer never gets a form to fill in: leftover [ADD: ...] gaps from older results are cut out here, once, for every view.
  return JSON.parse(JSON.stringify(r.data), (_k, v) => (typeof v === "string" ? stripMarkers(v) : v)) as CvAnalysisResultT;
}

/** Contact block: name and phone read from the person's own CV, the request email, and anything they typed in an older version of the form. */
export function contactFor(row: Pick<Row, "email" | "fills" | "extractedText">): Contact {
  const f = (row.fills ?? {}) as CvFills;
  return cleanContact({ ...contactFromText(row.extractedText), email: row.email, ...(f.contact ?? {}) });
}

/** Current state of the rebuilt CV: text with the person's answers applied, the markers still open, and the original marker list. */
export function currentRebuild(row: Row) {
  const a = parseAnalysis(row.aiResult);
  if (!a) return null;
  const fills = (row.fills ?? {}) as CvFills;
  const { doc: filled, unfilled } = applyFills(a.improvedCv, { ...fills, removeUnfilled: true });
  // Profile links written in the original CV always travel with the rebuilt one, unless the person edited the list.
  const links = new Map(filled.links.map((l) => [normalizeLink(l), l]));
  for (const l of [...profileLinks(row.extractedText), ...(fills.autoLinks ?? [])]) if (!links.has(normalizeLink(l))) links.set(normalizeLink(l), l);
  const e = fills.edits;
  const doc = {
    ...filled,
    headline: e?.headline || filled.headline,
    summary: e?.summary || filled.summary,
    skills: e?.skills ?? filled.skills,
    experience: filled.experience.map((x, i) => (e?.experience?.[i] ? { ...x, bullets: e.experience[i].bullets } : x)),
    links: e?.links ?? [...links.values()].slice(0, 6),
  };
  return { analysis: a, doc, unfilled, allMarkers: listMarkers(a), contact: contactFor(row), fills };
}

export const templateOf = (fills: unknown): PdfTemplate => ((PDF_TEMPLATES as string[]).includes((fills as CvFills | null)?.template ?? "") ? ((fills as CvFills).template as PdfTemplate) : "classic");

export async function renderPdf(row: Row, mode: "draft" | "final", template?: PdfTemplate) {
  const cur = currentRebuild(row);
  if (!cur) return null;
  const finalMode = mode === "final" && cur.unfilled.length === 0;
  return buildCvPdf(cur.doc, cur.contact, { mode: finalMode ? "final" : "draft", country: row.country, template: template ?? templateOf(row.fills) });
}

/** The CV worded for one of the top roles: the main CV as the customer has it now, with that version applied. Null when the request has no such version. */
export function variantRebuild(row: Row, jobId: string) {
  const cur = currentRebuild(row);
  const version = cur?.analysis.tailoredCvs?.find((t) => t.jobId === jobId);
  return cur && version ? { ...cur, doc: applyVariant(cur.doc, version), version } : null;
}

export async function renderVariantPdf(row: Row, jobId: string, mode: "draft" | "final", template?: PdfTemplate) {
  const v = variantRebuild(row, jobId);
  if (!v) return null;
  const finalMode = mode === "final" && v.unfilled.length === 0;
  return buildCvPdf(v.doc, v.contact, { mode: finalMode ? "final" : "draft", country: row.country, template: template ?? templateOf(row.fills) });
}

/** What an ATS would trip on in the rendered PDF itself, beyond the checklist: too many pages, and a year joined to a Unicode dash (some import tools drop the date). */
export async function pdfFacts(bytes: Uint8Array, text: string) {
  const pages = await PDFDocument.load(bytes, { updateMetadata: false }).then((d) => d.getPageCount()).catch(() => 0);
  return { pages, unicodeDashDates: /(?:19|20)\d{2}\s*[\u2012\u2013\u2014\u2212]\s*(?:(?:19|20)\d{2}|\p{L}{3,})/u.test(text) };
}

/** Each version of the CV rendered, read back and scored the way the main CV is, so the reviewer sees a version that breaks the PDF before it reaches a customer. */
export async function scoreRebuiltVariants(row: Row) {
  const cur = currentRebuild(row);
  const out: { jobId: string; score: number; pages: number; unicodeDashDates: boolean; criticalFormat: string[]; extractionVerified: boolean }[] = [];
  for (const t of cur?.analysis.tailoredCvs ?? []) {
    try {
      const bytes = await renderVariantPdf({ ...row, fills: { ...((row.fills ?? {}) as CvFills), removeUnfilled: true } }, t.jobId, "final");
      if (!bytes) continue;
      const ex = await extractFile(bytes);
      const field = isTargetField(row.targetField) ? row.targetField : "other_expert";
      const a = analyzeCv(ex.result, { field, country: row.country, fileType: "pdf" });
      const facts = await pdfFacts(bytes, ex.result.text);
      out.push({ jobId: t.jobId, score: a.score, pages: facts.pages, unicodeDashDates: facts.unicodeDashDates, criticalFormat: a.findings.filter((f) => f.severity === "critical" && /^R-A/.test(f.id)).map((f) => f.id), extractionVerified: true });
    } catch {
      out.push({ jobId: t.jobId, score: 0, pages: 0, unicodeDashDates: false, criticalFormat: ["pdf_extraction_failed"], extractionVerified: false });
    }
  }
  return out;
}

export const rebuildText = (row: Row) => {
  const cur = currentRebuild(row);
  return cur ? docToText(cur.doc, cur.contact) : "";
};

/** Runs the same rule checklist over the generated PDF itself (extract text back, then score). Used for the reviewer's check and the user's re-check. */
export async function scoreRebuiltPdf(row: Row, opts: { assumeUnfilledRemoved?: boolean } = {}) {
  const asRow = opts.assumeUnfilledRemoved ? { ...row, fills: { ...((row.fills ?? {}) as CvFills), removeUnfilled: true } } : row;
  const bytes = await renderPdf(asRow, "final");
  if (!bytes) return null;
  try {
    const ex = await extractFile(bytes);
    const field = isTargetField(row.targetField) ? row.targetField : "other_expert";
    const a = analyzeCv(ex.result, { field, country: row.country, fileType: "pdf" });
    const criticalFormat = a.findings.filter((f) => f.severity === "critical" && /^R-A/.test(f.id)).map((f) => f.id);
    const open = (a.ledger ?? []).filter((l) => l.category !== "E").map((l) => ({ id: l.id, points: l.effective }));
    const facts = await pdfFacts(bytes, ex.result.text);
    return { score: a.score, criticalFormat, extractionVerified: true, open, pages: facts.pages, unicodeDashDates: facts.unicodeDashDates };
  } catch {
    // A text fallback can help the reviewer, but it does not prove that the PDF is readable.
    const ex = extractPasted(rebuildText(asRow).padEnd(200, " "));
    const field = isTargetField(row.targetField) ? row.targetField : "other_expert";
    return { score: analyzeCv(ex, { field, country: row.country, fileType: "text" }).score, criticalFormat: ["pdf_extraction_failed"], extractionVerified: false, open: [] as { id: string; points: number }[], pages: 0, unicodeDashDates: false };
  }
}

/** Reviewer approved: the request becomes DELIVERED_PAID, the 7-day countdown for the original file starts, and the person gets the link. */
export async function deliverRebuild(id: string) {
  const row = await prisma.cvReview.findUnique({ where: { id } });
  if (!row || !row.paidAt || row.refundedAt) return false;
  const cur = currentRebuild(row);
  if (!cur) return false;
  const now = new Date();
  // The original CV text is deleted a few days after delivery: keep the name, phone and profile links the PDF needs.
  const prev = (row.fills ?? {}) as CvFills;
  const frozen: CvFills = { ...prev, contact: { ...cur.contact, ...(prev.contact ?? {}) }, autoLinks: profileLinks(row.extractedText) };
  await prisma.cvReview.update({ where: { id }, data: { fills: frozen as unknown as Prisma.InputJsonValue } });
  const ok = await transition(id, "REVIEW_PENDING_PAID", "DELIVERED_PAID", "approved", { deliveredAt: now, aiApprovedAt: now, purgeAfter: purgeAfterFrom(now) });
  if (!ok) return false;
  if (row.tier === 2) await deliverPack(id).catch((e) => console.error("cv pack delivery failed", e instanceof Error ? e.message : e));
  await sendDeliveryEmail({ email: row.email, reportLocale: row.reportLocale, token: row.token, gaps: 0 }).catch(async (e) => {
    const why = e instanceof Error ? e.message : "unknown";
    console.error("cv delivery email failed", why);
    // Visible in the admin: the owner can resend it from the request page as many times as needed.
    await prisma.cvEvent.create({ data: { cvId: id, to: "EMAIL_FAILED", note: `delivery: ${why}`.slice(0, 190) } }).catch(() => {});
  });
  return true;
}
