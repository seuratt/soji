import { appDb } from "@/lib/app/db";
import { NextResponse } from "next/server";
import { getLearner } from "@/lib/academy/session";
import { isCertificateCode } from "@/lib/academy/crypto";
import { renderCertificatePdf } from "@/lib/academy/certificate-pdf";
import { academyLocale } from "@/lib/academy/locale";
import { absoluteUrl } from "@/lib/site";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The holder's PDF. Rendered on request (not stored) from the certificate row; only the signed-in holder can download it. */
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const learner = await getLearner();
  if (!learner || !isCertificateCode(code)) return new NextResponse(null, { status: 404 });
  const cert = await appDb().academyCertificate.findUnique({ where: { code } });
  if (!cert || cert.learnerId !== learner.id || cert.revokedAt || !cert.displayName) return new NextResponse(null, { status: 404 });
  const bytes = await renderCertificatePdf({ name: cert.displayName, code: cert.code, issuedAt: cert.issuedAt, version: cert.courseVersion, locale: academyLocale(cert.locale), verifyUrl: absoluteUrl(`/verify/${cert.code}`) });
  return new NextResponse(Buffer.from(bytes), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="soji-academy-${cert.code}.pdf"`, "cache-control": "private, no-store" } });
}
