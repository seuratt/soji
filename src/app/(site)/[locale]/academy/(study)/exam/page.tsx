import { appDb } from "@/lib/app/db";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { ExamClient } from "@/components/academy/exam";
import { requireAcademy } from "@/lib/academy/gate";
import { academyLocale, academyPath } from "@/lib/academy/locale";
import { getLearner } from "@/lib/academy/session";
import { hasPaid } from "@/lib/academy/access";
import { LEARN_COPY } from "@/lib/academy/copy-learn";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function ExamPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAcademy();
  const l = academyLocale(locale);
  const learner = await getLearner();
  if (!learner) redirect(academyPath(l, "/academy/login"));
  if (!hasPaid(learner)) redirect(academyPath(l, "/academy/me#buy"));
  const c = LEARN_COPY[l].exam;
  const open = await appDb().academyAttempt.findFirst({ where: { learnerId: learner.id, submittedAt: null, endsAt: { gt: new Date() } }, select: { id: true } });
  return (
    <Container className="max-w-3xl py-8 sm:py-12">
      <h1 className="font-display text-3xl font-semibold text-text">{c.title}</h1>
      <div className="mt-6"><ExamClient c={c} name={learner.name} resume={!!open} /></div>
    </Container>
  );
}
