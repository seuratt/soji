import { appDb } from "@/lib/app/db";
import { fmtDate } from "@/lib/app/format";
import Link from "next/link";
import { currentAccess } from "@/lib/app/entitlements-server";
import { getAppSettings } from "@/lib/app/settings";
import { appLocale, appPath } from "@/lib/app/copy";
import { INTERVIEW_COPY } from "@/lib/app/copy-interview";
import { PER_WEEK } from "@/lib/app/interview/core";
import { allowance } from "@/lib/app/interview/service";
import { InterviewNew } from "@/components/app/interview-ui";
import { CardShell } from "@/components/app/card-shell";
import { LockedPreview, Pill } from "@/components/app/states";
import { InterviewListScreen } from "@/components/app/v2/screens/interview/interview-screens";
import { PAGES_C_V2_COPY } from "@/lib/app/copy-pages-c-v2";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { pageReady } from "@/lib/app/v2-screens";
import { toSearchParams, type SearchInput } from "@/lib/app/v2-redirects";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: INTERVIEW_COPY[appLocale((await params).locale)].title };
}

/** Interview practice list + new (spec 2026-11-18 §6). */
export default async function InterviewPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SearchInput> }) {
  const l = appLocale((await params).locale);
  const c = INTERVIEW_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return null;
  // APP-532 C: Treino de entrevista v2 for v2 accounts (V2_PAGES.interview; development: `?v2ready=interview`). Same data and actions.
  if ((await currentUiVersion()) === "v2" && pageReady("interview", toSearchParams(await searchParams))) {
    const v = PAGES_C_V2_COPY[l].interview;
    const enabled = (await getAppSettings()).interviewEnabled;
    if (!enabled || !ent.can("aiTools", "edit")) {
      return <InterviewListScreen c={c} v={v} state={!enabled ? "off" : "locked"} apps={[]} sims={[]} left={0} total={PER_WEEK} credits={0} base={appPath(l)} />;
    }
    const now2 = new Date();
    const [sims2, apps2, a2] = await Promise.all([
      appDb().interviewSim.findMany({ where: { accountId: account.id }, orderBy: { createdAt: "desc" }, take: 30, select: { id: true, jobTitle: true, company: true, status: true, createdAt: true } }),
      appDb().proApplication.findMany({ where: { accountId: account.id, status: { in: ["APPLIED", "TEST", "INTERVIEW", "OFFER"] } }, orderBy: { lastChangeAt: "desc" }, take: 30, select: { id: true, title: true, company: true } }),
      allowance(account.id, now2),
    ]);
    const fmt = { format: (d: Date) => fmtDate(d, "list", l, { timeZone: account.timezone }) };
    return (
      <InterviewListScreen
        c={c}
        v={v}
        state="ok"
        apps={apps2.map((x) => ({ id: x.id, label: x.company ? `${x.title} · ${x.company}` : x.title }))}
        sims={sims2.map((s) => ({ id: s.id, title: s.jobTitle, meta: [s.company, fmt.format(s.createdAt)].filter(Boolean).join(" · "), status: s.status as "DRAFT" }))}
        left={a2.left}
        total={PER_WEEK}
        credits={a2.credits}
        base={appPath(l)}
      />
    );
  }
  const head = (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
      <p className="text-muted-foreground">{c.intro}</p>
    </div>
  );
  if (!(await getAppSettings()).interviewEnabled) return <div className="flex flex-col gap-4">{head}<p className="rounded-xl border border-dashed bg-card px-5 py-6 text-sm text-muted-foreground">{c.off}</p></div>;
  if (!ent.can("aiTools", "edit")) return <div className="flex flex-col gap-4">{head}<LockedPreview title={c.title} body={c.locked} cta="SOJI Pro" href={appPath(l, "/billing")}><div className="h-32 rounded-xl border bg-card" /></LockedPreview></div>;
  const now = new Date();
  const [sims, apps, a] = await Promise.all([
    appDb().interviewSim.findMany({ where: { accountId: account.id }, orderBy: { createdAt: "desc" }, take: 30, select: { id: true, jobTitle: true, company: true, status: true, createdAt: true } }),
    appDb().proApplication.findMany({ where: { accountId: account.id, status: { in: ["APPLIED", "TEST", "INTERVIEW", "OFFER"] } }, orderBy: { lastChangeAt: "desc" }, take: 30, select: { id: true, title: true, company: true } }),
    allowance(account.id, now),
  ]);
  const dateFmt = new Intl.DateTimeFormat(l === "pt" ? "pt-PT" : l, { day: "numeric", month: "short" });
  return (
    <div className="flex flex-col gap-4">
      {head}
      <p className="text-sm text-muted-foreground">
        {c.left.replace("{n}", String(a.left)).replace("{total}", String(PER_WEEK))}
        {a.credits > 0 && ` ${c.credits.replace("{n}", String(a.credits))}`}
        {a.left === 0 && a.credits === 0 && ` · ${c.limit}`}
      </p>
      <InterviewNew c={c} apps={apps.map((x) => ({ id: x.id, label: x.company ? `${x.title} · ${x.company}` : x.title }))} base={appPath(l)} canStart={a.left > 0 || a.credits > 0} />
      <CardShell title={c.list} bodyClassName="p-0">
        {sims.length ? (
          <ul className="divide-y">
            {sims.map((s) => (
              <li key={s.id}>
                <Link href={appPath(l, `/interview/${s.id}`)} className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-muted/50">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{s.jobTitle}</span>
                    <span className="block text-xs text-muted-foreground">
                      {[s.company, dateFmt.format(s.createdAt)].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <Pill tone={s.status === "DONE" ? "success" : s.status === "FAILED" ? "danger" : s.status === "DRAFT" ? "warning" : "info"}>{c.status[s.status as keyof typeof c.status] ?? s.status}</Pill>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-6 text-sm text-muted-foreground">{c.none}</p>
        )}
      </CardShell>
    </div>
  );
}
