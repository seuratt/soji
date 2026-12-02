import { appDb } from "@/lib/app/db";
import { fmtDate } from "@/lib/app/format";
import { currentAccess } from "@/lib/app/entitlements-server";
import { getAppSettings } from "@/lib/app/settings";
import { appLocale, appPath } from "@/lib/app/copy";
import { INTERVIEW_COPY } from "@/lib/app/copy-interview";
import { PER_WEEK } from "@/lib/app/interview/core";
import { allowance } from "@/lib/app/interview/service";
import { InterviewListScreen } from "@/components/app/v2/screens/interview/interview-screens";
import { PAGES_C_V2_COPY } from "@/lib/app/copy-pages-c-v2";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: INTERVIEW_COPY[appLocale((await params).locale)].title };
}

/** Interview practice list + new (spec 2026-11-18 §6). */
export default async function InterviewPage({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  const c = INTERVIEW_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return null;
  // APP-532 C: Treino de entrevista v2.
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
