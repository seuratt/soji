import { trialPreviewPrice } from "@/lib/pro/account-price";
import { PREP } from "@/lib/app/copy-preparation";
import { CardShell } from "@/components/app/card-shell";
import { appDb, appJobReader } from "@/lib/app/db";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { WEEKLY_COPY } from "@/lib/app/copy-weekly";
import { JOBS_COPY } from "@/lib/app/copy-jobs";
import { APPLICATIONS_COPY } from "@/lib/app/copy-applications";
import { WeeklyMatchView, type WeekJob } from "@/components/app/weekly-match";
import { EmptyState, LockedPreview, Pill } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { canApply } from "@/lib/app/eligibility";
import { verifyJob } from "@/lib/app/weekly/verify";
import { cvDocSchema } from "@/lib/app/cv-doc";
import { docToText, type CvDoc } from "@/lib/cv/render";
import { academyPath } from "@/lib/academy/locale";
import { intlLocale } from "@/lib/app/money";

export const dynamic = "force-dynamic";
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: WEEKLY_COPY[appLocale((await params).locale)].title };
}

/** Weekly Market Match (APP-207). Shows DELIVERED weeks only; free plan sees a locked preview; downgraded keep their history. */
export default async function MatchesPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ week?: string }> }) {
  const l = appLocale((await params).locale);
  const c = WEEKLY_COPY[l];
  const jc = JOBS_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return null;
  const header = (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
      <p className="text-muted-foreground">{c.intro}</p>
    </div>
  );
  if (!ent.can("weeklyMatch", "view")) {
    const previewPrice = await trialPreviewPrice(account, l);
    return (
      <div className="flex flex-col gap-4">
        {header}
        <LockedPreview title={c.locked.title} body={c.locked.body} {...previewPrice} href={appPath(l, "/billing")}>
          <ul className="divide-y rounded-xl border bg-card">
            {APPLICATIONS_COPY[l].sample.map((t, i) => (
              <li key={t} className="flex items-center gap-3 px-5 py-3.5">
                <span className="grid size-10 place-items-center rounded-lg bg-muted">{94 - i * 5}</span>
                <span className="flex-1">{t}</span>
                <Pill tone="success">{jc.elig.ok}</Pill>
              </li>
            ))}
          </ul>
        </LockedPreview>
      </div>
    );
  }

  const delivered = await appDb().weeklyMatch.findMany({ where: { accountId: account.id, status: "DELIVERED" }, orderBy: { weekOf: "desc" }, take: 12 });
  const latest=await appDb().weeklyMatch.findFirst({where:{accountId:account.id},orderBy:{weekOf:"desc"},select:{status:true}});
  const preferences=await appDb().matchFeedback.findMany({where:{accountId:account.id,OR:[{minRate:{not:null}},{excludedArea:{not:null}}]}});
  const fb = PREP[l].fb;
  const filters = (latest?.status === "SKIPPED" || preferences.length > 0) && (
    <CardShell title={latest?.status !== "SKIPPED" ? fb.prefs : fb.skipped} bodyClassName="p-0">
      {preferences.length > 0 && (
        <ul>
          {preferences.map((p) => (
            <li key={p.id} className="border-b last:border-0">
              <Link className="flex items-center gap-3 px-5 py-3 text-sm hover:bg-muted" href={appPath(l, "/matches/feedback?" + new URLSearchParams({ match: p.matchId, job: p.jobRef }))}>
                <span className="min-w-0 flex-1 truncate">{[p.excludedArea, p.minRate && p.minRate + " " + p.currency].filter(Boolean).join(" · ")}</span>
                <span className="truncate text-xs text-muted-foreground">{p.jobRef}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="border-t px-5 py-3 first:border-0">
        <Link className="text-sm font-medium text-brand hover:underline" href={appPath(l, "/profile")}>{c.improve}</Link>
      </div>
    </CardShell>
  );
  const fmt = new Intl.DateTimeFormat(intlLocale(l), { day: "numeric", month: "long", timeZone: "UTC" });
  if (!delivered.length) {
    const upcoming = await appDb().weeklyMatch.findFirst({ where: { accountId: account.id, status: { in: ["QUEUED", "CLAIMED", "READY", "FAILED"] } }, orderBy: { weekOf: "desc" } });
    return (
      <div className="flex flex-col gap-4">
        {header}
        {filters || <EmptyState
          icon={<Sparkles />}
          title={upcoming ? (upcoming.lateNotifiedAt ? c.late : c.pending) : c.noWeek}
          body={upcoming ? c.pendingBody : c.noWeekBody}
          action={
            // UX M3: an active next step, not only "wait until Monday".
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild className="bg-brand-button text-white hover:bg-brand-button/90">
                <Link href={appPath(l, "/jobs")}>{jc.title}</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href={appPath(l, "/profile")}>{c.improve}</Link>
              </Button>
            </div>
          }
        />}
      </div>
    );
  }
  const { week } = await searchParams;
  const wm = delivered.find((w) => w.weekOf.toISOString().slice(0, 10) === week) ?? delivered[0]!;
  const [items, profile, apps] = await Promise.all([
    appDb().weeklyMatchItem.findMany({ where: { weeklyMatchId: wm.id }, orderBy: { rank: "asc" } }),
    appDb().proProfile.findUnique({ where: { accountId: account.id } }),
    appDb().proApplication.findMany({ where: { accountId: account.id, jobSlug: { not: null } }, select: { jobSlug: true, status: true } }),
  ]);
  const weekJobs = arr<{ ref: string; slug: string; title: string; company: string; score: number; why: string; verified: boolean; checkedAt: string; preparation?: string; rate?:{min:number|null;max:number|null;currency:string;origin:string} }>(wm.jobs);
  const [rows, versions, modules] = await Promise.all([
    appJobReader().findMany({ where: { slug: { in: weekJobs.map((j) => j.slug) } }, select: { slug: true, location: true, remote: true, meta: true, active: true, verifiedAt: true, referralUrl: true, translations: { where: { locale: "en" }, select: { title: true, description: true } } } }),
    appDb().cvVersion.findMany({ where: { id: { in: items.map((i) => i.cvVersionId).filter((x): x is string => !!x) }, accountId: account.id } }),
    appDb().academyModuleTranslation.findMany({ where: { locale: l }, select: { title: true, module: { select: { slug: true } } } }).catch(() => []),
  ]);
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  const status = new Map(apps.map((a) => [a.jobSlug!, a.status]));
  const prof = { country: profile?.country ?? null, workAuth: arr<{ country: string }>(profile?.workAuth), languages: arr<{ code: string }>(profile?.languages) };
  const contact = { name: account.name || undefined, email: account.email };
  const { detectLanguages } = await import("@/lib/job-facets");
  const jobs: WeekJob[] = weekJobs.map((j) => {
    const row = bySlug.get(j.slug);
    const item = items.find((i) => i.jobRef === j.ref);
    const v = versions.find((x) => x.id === item?.cvVersionId);
    const doc = v ? cvDocSchema.safeParse(v.doc) : null;
    return {
      ref: j.ref, preparation:j.preparation,rate:j.rate,
      title: j.title,
      company: j.company,
      score: j.score,
      why: j.why,
      verified: j.verified,
      checkedAt: j.checkedAt,
      checks: row ? verifyJob({ active: row.active, verifiedAt: row.verifiedAt, referralUrl: row.referralUrl, text: row.translations[0]?.description ?? "" }, new Date(j.checkedAt)).checks : null,
      elig: canApply({ location: row?.location ?? "", remote: row?.remote ?? true, languages: detectLanguages(row?.translations[0]?.title ?? j.title), meta: row?.meta ?? null }, prof),
      jobHref: `${l === "en" ? "" : `/${l}`}/jobs/${j.slug}`,
      status: status.get(j.slug) ?? null,
      item: item ? { cvText: doc?.success ? docToText(doc.data as CvDoc, contact) : "", cvVersionId: v?.id ?? null, message: item.message } : null,
    };
  });
  const moduleTitle = new Map(modules.map((m) => [m.module.slug, m.title]));
  const gaps = arr<{ skill: string; seenIn: number; module: string | null }>(wm.gaps).map((g) => ({
    skill: g.skill,
    seenIn: g.seenIn,
    moduleHref: g.module ? academyPath(l, `/academy/m/${g.module}`) : null,
    moduleLabel: g.module ? (moduleTitle.get(g.module) ?? null) : null,
  }));

  return (
    <>{filters}<WeeklyMatchView
      c={c}
      jc={jc}
      locale={l}
      weekLabel={c.week.replace("{date}", fmt.format(wm.weekOf))}
      weeks={delivered.map((w) => ({ key: w.weekOf.toISOString().slice(0, 10), label: c.week.replace("{date}", fmt.format(w.weekOf)) }))}
      jobs={jobs}
      gaps={gaps}
      canEdit={ent.can("applications", "edit")}
      cvExportBase={appPath(l, "/cv")}
      calculatorHref={appPath(l, "/calculator")}
      feedbackHref={appPath(l,"/matches/feedback?match="+encodeURIComponent(wm.id)+"&job=")}
      weekHref={`${appPath(l, "/matches")}?week=`}
    /></>
  );
}
