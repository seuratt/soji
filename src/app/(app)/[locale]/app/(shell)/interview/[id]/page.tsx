import { appDb } from "@/lib/app/db";
import Link from "next/link";
import { notFound } from "next/navigation";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { INTERVIEW_COPY } from "@/lib/app/copy-interview";
import { feedbackSchema, MAX_ANSWER } from "@/lib/app/interview/core";
import { InterviewSessionScreen } from "@/components/app/v2/screens/interview/interview-screens";
import { PAGES_C_V2_COPY } from "@/lib/app/copy-pages-c-v2";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { pageReady } from "@/lib/app/v2-screens";
import { toSearchParams, type SearchInput } from "@/lib/app/v2-redirects";
import { InterviewSession } from "@/components/app/interview-ui";

export const dynamic = "force-dynamic";

/** One interview practice: answer, then feedback (spec 2026-11-18 §6). Only the owner sees it. */
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: INTERVIEW_COPY[appLocale((await params).locale)].title };
}

export default async function InterviewSimPage({ params, searchParams }: { params: Promise<{ locale: string; id: string }>; searchParams: Promise<SearchInput> }) {
  const { locale, id } = await params;
  const l = appLocale(locale);
  const c = INTERVIEW_COPY[l];
  const { account } = await currentAccess();
  if (!account) return null;
  const sim = await appDb().interviewSim.findFirst({ where: { id, accountId: account.id } });
  if (!sim) notFound();
  const fb = sim.feedback ? feedbackSchema.safeParse(sim.feedback) : null;
  // APP-532 C: v2 session for v2 accounts (V2_PAGES.interview). Same data and action.
  if ((await currentUiVersion()) === "v2" && pageReady("interview", toSearchParams(await searchParams))) {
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
