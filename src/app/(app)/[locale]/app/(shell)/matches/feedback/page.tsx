import { notFound, redirect } from "next/navigation";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appDb } from "@/lib/app/db";
import { appLocale, appPath } from "@/lib/app/copy";
import { preparationList } from "@/lib/app/preparation-load";
import { PREP } from "@/lib/app/copy-preparation";
import { MatchFeedbackScreen } from "@/components/app/v2/screens/match-feedback/match-feedback-screen";
import { PAGES_C_V2_COPY } from "@/lib/app/copy-pages-c-v2";

export default async function Feedback({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ match?: string; job?: string }>;
}) {
  const l = appLocale((await params).locale),
    q = await searchParams;
  const { account, ent } = await currentAccess();
  if (!account) return null; // the shell layout already redirects to login
  if (!ent.can("weeklyMatch", "view")) redirect(appPath(l, "/matches"));
  if (!q.match || !q.job) notFound();
  const week = await appDb().weeklyMatch.findFirst({ where: { accountId: account.id, id: q.match, status: "DELIVERED" } });
  const job = Array.isArray(week?.jobs) && week.jobs.find((j) => j && typeof j === "object" && !Array.isArray(j) && j.ref === q.job);
  if (!job || typeof job !== "object" || Array.isArray(job)) notFound();
  const [previous, apps, jobs] = await Promise.all([
    appDb().matchFeedback.findUnique({ where: { accountId_jobRef: { accountId: account.id, jobRef: q.job } } }),
    appDb().proApplication.findMany({ where: { accountId: account.id, jobSlug: null }, select: { id: true, title: true } }),
    preparationList(account.id, l, ent.paid),
  ]);
  const details = jobs.find((j) => j.slug === q.job),
    c = PREP[l],
    f = c.fb;
  const savedRate = job.rate && typeof job.rate === "object" && !Array.isArray(job.rate) ? job.rate : details?.rate;
  const reasons = { applied: f.applied, country: f.country, rate: f.rate, area: f.area } as const;
  const canEdit = ent.can("weeklyMatch", "edit");

  // APP-532 C: feedback on one weekly suggestion.
  const v = PAGES_C_V2_COPY[l].feedback;
  const rateLine = `${c.rate} · ${String(savedRate?.min ?? "—")} – ${String(savedRate?.max ?? "—")} ${String(savedRate?.currency ?? "")} · ${c[(savedRate?.origin ?? "unknown") as "unknown"]}`;
  return (
    <MatchFeedbackScreen
      t={{
        intro: f.intro,
        reasons,
        track: f.track,
        sent: c.sent,
        issues: { residence: c.residence, permit: c.authorization, signup: c.signup, payout: c.payment },
        rateLine,
        wrongRate: f.wrongRate,
        minimum: f.minimum,
        currency: f.currency,
        persist: f.persist,
        submit: f.submit,
        saved: c.saved,
      }}
      v={v}
      matchId={q.match}
      jobRef={q.job}
      title={String(job.title)}
      canEdit={canEdit}
      previous={previous ? { reason: previous.reason as "applied", issue: previous.issue, minRate: previous.minRate, currency: previous.currency, excludedArea: !!previous.excludedArea } : null}
      apps={apps}
      area={details?.area ?? null}
      back={{ href: appPath(l, "/jobs"), label: v.back }}
    />
  );
}
