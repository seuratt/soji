import { appDb } from "@/lib/app/db";
import { notFound } from "next/navigation";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { INTERVIEW_COPY } from "@/lib/app/copy-interview";
import { feedbackSchema, MAX_ANSWER } from "@/lib/app/interview/core";
import { InterviewSessionScreen } from "@/components/app/v2/screens/interview/interview-screens";
import { PAGES_C_V2_COPY } from "@/lib/app/copy-pages-c-v2";

export const dynamic = "force-dynamic";

/** One interview practice: answer, then feedback (spec 2026-11-18 §6). Only the owner sees it. */
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: INTERVIEW_COPY[appLocale((await params).locale)].title };
}

export default async function InterviewSimPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  const l = appLocale(locale);
  const c = INTERVIEW_COPY[l];
  const { account } = await currentAccess();
  if (!account) return null;
  const sim = await appDb().interviewSim.findFirst({ where: { id, accountId: account.id } });
  if (!sim) notFound();
  const fb = sim.feedback ? feedbackSchema.safeParse(sim.feedback) : null;
  // APP-532 C: v2 session.
  return (
    <InterviewSessionScreen
      c={c}
      v={PAGES_C_V2_COPY[l].interview}
      id={sim.id}
      status={sim.status as "DRAFT"}
      title={sim.jobTitle}
      company={sim.company}
      questions={(sim.questions as string[]) ?? []}
      answers={(sim.answers as string[] | null) ?? null}
      feedback={fb?.success ? fb.data : null}
      maxAnswer={MAX_ANSWER}
      back={{ href: appPath(l, "/interview"), label: c.title }}
    />
  );
}
