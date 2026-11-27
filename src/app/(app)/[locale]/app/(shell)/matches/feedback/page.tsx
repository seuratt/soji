import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Ban, CheckCircle2, Coins, Globe2 } from "lucide-react";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appDb } from "@/lib/app/db";
import { appLocale, appPath } from "@/lib/app/copy";
import { preparationList } from "@/lib/app/preparation-load";
import { saveMatchFeedback } from "@/app/actions/app-match-feedback";
import { PREP } from "@/lib/app/copy-preparation";
import { CardShell } from "@/components/app/card-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MatchFeedbackScreen } from "@/components/app/v2/screens/match-feedback/match-feedback-screen";
import { PAGES_C_V2_COPY } from "@/lib/app/copy-pages-c-v2";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { pageReady } from "@/lib/app/v2-screens";
import { toSearchParams } from "@/lib/app/v2-redirects";

const SELECT = "h-10 w-full rounded-lg border bg-card px-3 text-base md:text-sm";
const CHECK = "flex items-start gap-2 text-sm [&>input]:mt-0.5 [&>input]:size-4 [&>input]:accent-brand";
const ICON = { applied: <CheckCircle2 />, country: <Globe2 />, rate: <Coins />, area: <Ban /> } as const;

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
  const save = saveMatchFeedback.bind(null, q.match, q.job);
  const reasons = { applied: f.applied, country: f.country, rate: f.rate, area: f.area } as const;
  const canEdit = ent.can("weeklyMatch", "edit");

  // APP-532 C: v2 page for v2 accounts (V2_PAGES.matchFeedback; development: `?v2ready=matchFeedback`). Same data and action.
  if ((await currentUiVersion()) === "v2" && pageReady("matchFeedback", toSearchParams(q as Record<string, string>))) {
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

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <Link className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground" href={appPath(l, "/matches")}>
        <ArrowLeft className="size-4" aria-hidden />
        Market Match
      </Link>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{String(job.title)}</h1>
        <p className="text-muted-foreground">{f.intro}</p>
      </div>
      {previous && (
        <p role="status" className="rounded-lg border border-success/30 bg-success-soft px-3 py-2 text-sm text-success">
          {c.saved} · {reasons[previous.reason as keyof typeof reasons]}
        </p>
      )}
      {(Object.keys(reasons) as (keyof typeof reasons)[]).map((key) => (
        <CardShell key={key} title={reasons[key]} icon={ICON[key]} as="div">
          <form action={save}>
            <fieldset disabled={!canEdit} className="grid gap-3">
              <legend className="sr-only">{reasons[key]}</legend>
              <input type="hidden" name="reason" value={key} />
              {key === "applied" && (
                <>
                  <select aria-label={reasons[key]} name="application" className={SELECT}>
                    <option value="">{f.track}</option>
                    {apps.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title}
                      </option>
                    ))}
                  </select>
                  <label className={CHECK}>
                    <input type="checkbox" required name="confirm" /> {c.sent}
                  </label>
                </>
              )}
              {key === "country" && (
                <select aria-label={reasons[key]} name="issue" defaultValue={previous?.issue ?? "residence"} className={SELECT}>
                  {Object.entries({ residence: c.residence, permit: c.authorization, signup: c.signup, payout: c.payment }).map(([v, n]) => (
                    <option key={v} value={v}>
                      {n}
                    </option>
                  ))}
                </select>
              )}
              {key === "rate" && (
                <>
                  <p className="text-sm text-muted-foreground tabular-nums">
                    {c.rate} · {String(savedRate?.min ?? "—")} – {String(savedRate?.max ?? "—")} {String(savedRate?.currency ?? "")} ·{" "}
                    {c[(savedRate?.origin ?? "unknown") as "unknown"]}
                  </p>
                  <label className={CHECK}>
                    <input type="checkbox" name="error" defaultChecked={previous?.issue === "rate"} /> {f.wrongRate}
                  </label>
                  <div className="grid grid-cols-[1fr_6rem] gap-3">
                    <div className="grid gap-1.5">
                      <Label htmlFor="fb-min">{f.minimum}</Label>
                      <Input id="fb-min" type="number" min="1" name="minimum" defaultValue={previous?.minRate ?? ""} className="h-10 bg-card tabular-nums" />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="fb-cur">{f.currency}</Label>
                      <Input
                        id="fb-cur"
                        name="currency"
                        maxLength={3}
                        defaultValue={previous?.currency ?? details?.rate.currency ?? "EUR"}
                        className="h-10 bg-card uppercase"
                      />
                    </div>
                  </div>
                </>
              )}
              {(key === "area" || key === "rate") && (
                <label className={CHECK}>
                  <input name="persist" type="checkbox" defaultChecked={key === "area" ? !!previous?.excludedArea : !!previous?.minRate} />
                  <span>
                    {f.persist}
                    {key === "area" && details?.area && <span className="text-muted-foreground"> · {details.area}</span>}
                  </span>
                </label>
              )}
              <Button variant="outline" className="justify-self-start">
                {f.submit}
              </Button>
            </fieldset>
          </form>
        </CardShell>
      ))}
    </div>
  );
}
