import { appDb } from "@/lib/app/db";
import Link from "next/link";
import { notFound } from "next/navigation";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { INTERVIEW_COPY } from "@/lib/app/copy-interview";
import { feedbackSchema } from "@/lib/app/interview/core";
import { InterviewSession } from "@/components/app/interview-ui";

export const dynamic = "force-dynamic";

/** One interview practice: answer, then feedback (spec 2026-11-18 §6). Only the owner sees it. */
export default async function InterviewSimPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  const l = appLocale(locale);
  const c = INTERVIEW_COPY[l];
  const { account } = await currentAccess();
  if (!account) return null;
  const sim = await appDb().interviewSim.findFirst({ where: { id, accountId: account.id } });
  if (!sim) notFound();
  const fb = sim.feedback ? feedbackSchema.safeParse(sim.feedback) : null;
  return (
    <div className="flex flex-col gap-4">
      <Link href={appPath(l, "/interview")} className="text-sm text-brand hover:underline">
        ← {c.back}
      </Link>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{sim.jobTitle}</h1>
        {sim.company && <p className="text-muted-foreground">{sim.company}</p>}
      </div>
      <InterviewSession c={c} id={sim.id} status={sim.status} questions={(sim.questions as string[]) ?? []} answers={(sim.answers as string[] | null) ?? null} feedback={fb?.success ? fb.data : null} />
    </div>
  );
}
