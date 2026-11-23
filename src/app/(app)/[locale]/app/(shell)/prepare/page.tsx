import Link from "next/link";
import { AlertTriangle, ArrowRight, Check, ExternalLink, FileText, Search, X } from "lucide-react";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appDb } from "@/lib/app/db";
import { appLocale, appPath } from "@/lib/app/copy";
import { PREP } from "@/lib/app/copy-preparation";
import { OUTLIER, entrySlug } from "@/lib/app/preparation";
import { preparationList } from "@/lib/app/preparation-load";
import { rememberJobForTrial, prepareJob, preparationAlert } from "@/app/actions/app-preparation";
import { CardShell } from "@/components/app/card-shell";
import { EmptyState, Pill, type PillTone } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const BRAND = "bg-brand-button text-white hover:bg-brand-button/90";
const SELECT = "h-10 w-full rounded-lg border bg-card px-3 text-base md:text-sm";
const TONE: Record<"ok" | "check" | "no", { tone: PillTone; icon: React.ReactNode }> = {
  ok: { tone: "success", icon: <Check aria-hidden /> },
  check: { tone: "warning", icon: <AlertTriangle aria-hidden /> },
  no: { tone: "danger", icon: <X aria-hidden /> },
};

export default async function PreparePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ job?: string; notice?: string }>;
}) {
  const l = appLocale((await params).locale),
    c = PREP[l],
    q = await searchParams;
  const { account, ent } = await currentAccess();
  if (!account) return null;
  const slug = entrySlug(q.job) ?? account.entryJobSlug;
  const jobs = await preparationList(account.id, l, ent.paid);
  const job = jobs.find((j) => j.slug === slug);
  const eligible = jobs.filter((j) => j.status === "ok");
  const toCheck = jobs.filter((j) => j.status === "check");
  const edit = ent.can("applications", "edit");
  const [versions, draft, week] = await Promise.all([
    edit && job?.status === "ok"
      ? appDb().cvVersion.findMany({ where: { accountId: account.id }, orderBy: { createdAt: "desc" }, select: { id: true, label: true } })
      : [],
    slug ? appDb().proApplication.findFirst({ where: { accountId: account.id, jobSlug: slug }, orderBy: { createdAt: "asc" } }) : null,
    edit ? appDb().weeklyMatch.findFirst({ where: { accountId: account.id }, orderBy: { createdAt: "desc" }, select: { id: true, status: true } }) : null,
  ]);
  const material =
    week?.status === "DELIVERED" && slug ? await appDb().weeklyMatchItem.findFirst({ where: { weeklyMatchId: week.id, jobRef: slug } }) : null;
  const action = prepareJob.bind(null, l, slug ?? "");
  const notice = q.notice && ["saved", "alertOk", "sentOk", "invalid"].includes(q.notice) ? q.notice : null;
  const jobLink = (s: string) => appPath(l, "/prepare?job=" + encodeURIComponent(s));

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
        <p className="text-muted-foreground">{c.intro}</p>
      </div>

      {notice && (
        <p
          role="status"
          className={
            notice === "invalid"
              ? "rounded-lg border border-destructive/30 bg-destructive-soft px-3 py-2 text-sm text-destructive"
              : "rounded-lg border border-success/30 bg-success-soft px-3 py-2 text-sm text-success"
          }
        >
          {c[notice as "saved"]}
        </p>
      )}
      {slug && !job && (
        <p role="status" className="rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-sm text-warning">
          {c.closed}
        </p>
      )}

      {job && (
        <>
          <CardShell
            title={job.title}
            subtitle={job.company}
            action={<Pill tone={TONE[job.status].tone} icon={TONE[job.status].icon}>{c[job.status]}</Pill>}
            bodyClassName="p-0"
          >
            <p className="border-b px-5 py-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">{c.requirements}</p>
            <dl>
              {(Object.keys(job.checks) as (keyof typeof job.checks)[]).map((k) => {
                const detail =
                  k === "residence" ? job.location : k === "language" && job.required.length ? job.required.join(", ") : k === "authorization" ? job.permit : null;
                return (
                  <div key={k} className="flex items-start gap-3 border-b px-5 py-3 text-sm">
                    <dt className="min-w-0 flex-1">
                      <span className="font-medium">{c[k]}</span>
                      {detail && <span className="block text-xs text-muted-foreground">{detail}</span>}
                    </dt>
                    <dd>
                      <Pill tone={TONE[job.checks[k]].tone} icon={TONE[job.checks[k]].icon}>{c[job.checks[k]]}</Pill>
                    </dd>
                  </div>
                );
              })}
              <div className="flex items-start gap-3 border-b px-5 py-3 text-sm">
                <dt className="flex-1 font-medium">{c.rate}</dt>
                <dd className="text-right tabular-nums">
                  {(job.rate.min != null || job.rate.max != null) && (
                    <span className="block">{`${[job.rate.min, job.rate.max].filter((v) => v != null).join("–")} ${job.rate.currency}`}</span>
                  )}
                  <span className="text-xs text-muted-foreground">{c[job.rate.origin as "unknown"]}</span>
                </dd>
              </div>
            </dl>
            {(job.url || job.source || job.pilot) && (
              <div className="flex flex-wrap gap-x-4 gap-y-2 px-5 py-3 text-sm">
                {job.url && (
                  <a className="inline-flex items-center gap-1 text-brand hover:underline" href={job.url} target="_blank" rel="noopener noreferrer">
                    {c.source}
                    <ExternalLink className="size-3.5" aria-hidden />
                  </a>
                )}
                {job.source && (
                  <a className="inline-flex items-center gap-1 text-brand hover:underline" href={job.source} target="_blank" rel="noopener noreferrer">
                    {c.rules} · {job.date}
                    <ExternalLink className="size-3.5" aria-hidden />
                  </a>
                )}
                {job.pilot && (
                  <span className="text-muted-foreground">
                    <a href={OUTLIER.location} className="text-brand hover:underline" target="_blank" rel="noopener noreferrer">
                      Outlier · {c.residence}
                    </a>{" "}
                    ·{" "}
                    <a href={OUTLIER.payment} className="text-brand hover:underline" target="_blank" rel="noopener noreferrer">
                      {c.payment}
                    </a>{" "}
                    · {OUTLIER.checkedAt}
                  </span>
                )}
              </div>
            )}
          </CardShell>

          {job.status === "ok" && edit && (
            <CardShell
              title={c.materials}
              icon={<FileText />}
              action={
                <Pill tone={material ? "success" : week?.status === "FAILED" ? "danger" : "neutral"}>
                  {c.auto} · {material ? c.ready : week?.status === "FAILED" ? c.failed : c.pending}
                </Pill>
              }
            >
              <form action={action} className="grid gap-4">
                <div className="grid gap-1.5">
                  <Label htmlFor="prep-version">{c.cv}</Label>
                  <select id="prep-version" className={SELECT} name="version" defaultValue={draft?.cvVersionId ?? material?.cvVersionId ?? ""}>
                    <option value="">{c.manual}</option>
                    {versions.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="prep-fact">{c.fact}</Label>
                  <Textarea id="prep-fact" name="fact" maxLength={1200} className="bg-card" />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="prep-message">{c.message}</Label>
                  <Textarea
                    id="prep-message"
                    name="message"
                    maxLength={6000}
                    required
                    className="min-h-40 bg-card"
                    defaultValue={draft?.preparedMessage ?? material?.message ?? ""}
                  />
                </div>
                <Button name="mode" value="prepare" className={`justify-self-start ${BRAND}`}>
                  {c.save}
                </Button>
              </form>
            </CardShell>
          )}

          {edit && (job.status === "check" || draft?.preparedAt) && (
            <CardShell title={c.next}>
              <div className="flex flex-wrap gap-2">
                {job.status === "check" && (
                  <form action={action}>
                    <Button variant="outline" name="mode" value="review">
                      {c.review}
                    </Button>
                  </form>
                )}
                {draft?.preparedAt && (
                  <form action={action}>
                    <Button name="mode" value="sent" className={BRAND} disabled={draft.status !== "SAVED"}>
                      {draft.status === "SAVED" ? c.sent : c.sentOk}
                    </Button>
                  </form>
                )}
                <Button asChild variant="ghost">
                  <Link href={appPath(l, "/applications")}>
                    {c.board}
                    <ArrowRight aria-hidden />
                  </Link>
                </Button>
              </div>
            </CardShell>
          )}
        </>
      )}

      {!edit && (
        <div className="flex flex-wrap items-center gap-2">
          {slug ? (
            <form action={rememberJobForTrial.bind(null, l, slug)}>
              <Button className={BRAND}>{c.billing}</Button>
            </form>
          ) : (
            <Button asChild className={BRAND}>
              <Link href={appPath(l, "/billing")}>{c.billing}</Link>
            </Button>
          )}
        </div>
      )}

      {eligible.length ? (
        <CardShell title={c.choose} action={<Pill>{eligible.length}</Pill>} bodyClassName="p-0">
          <ul>
            {eligible.map((j) => (
              <li key={j.slug} className="border-b last:border-0">
                <Link href={jobLink(j.slug)} aria-current={j.slug === slug ? "page" : undefined} className="flex items-center gap-3 px-5 py-3.5 text-sm hover:bg-muted aria-[current=page]:bg-brand-soft">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{j.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">{j.company}</span>
                  </span>
                  <Pill tone="success" icon={<Check aria-hidden />}>{c.ok}</Pill>
                  <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </CardShell>
      ) : (
        <EmptyState
          icon={<Search />}
          title={c.choose}
          body={c.empty}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {edit && (
                <form action={preparationAlert.bind(null, l, slug ?? "")}>
                  <Button className={BRAND}>{c.alert}</Button>
                </form>
              )}
              <Button asChild variant="outline">
                <Link href={appPath(l, "/profile")}>{c.profile}</Link>
              </Button>
            </div>
          }
        />
      )}

      {toCheck.length > 0 && (
        <CardShell title={c.check} action={<Pill tone="warning">{toCheck.length}</Pill>} bodyClassName="p-0">
          <ul>
            {toCheck.map((j) => (
              <li key={j.slug} className="border-b last:border-0">
                <Link href={jobLink(j.slug)} className="flex items-center gap-3 px-5 py-3.5 text-sm hover:bg-muted">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{j.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">{j.company}</span>
                  </span>
                  <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </CardShell>
      )}

      {eligible.length > 0 && (
        <Link className="text-sm text-brand hover:underline" href={appPath(l, "/profile")}>
          {c.profile}
        </Link>
      )}
    </div>
  );
}
