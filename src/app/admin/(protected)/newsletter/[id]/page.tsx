import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { DAILY_LIMIT, getNewsletterMode } from "@/lib/newsletter";
import { audienceCount } from "@/lib/newsletter-campaigns";
import { appSegmentReport, parseAppSegment } from "@/lib/app-segments";
import { accountsHref } from "@/lib/admin/app-accounts-config";
import {
  CAMPAIGN_LOCALES,
  campaignState,
  campaignTotals,
  parseAudience,
  pickContent,
  renderCampaignHtml,
  versions,
  type SendRow,
} from "@/lib/newsletter-campaign-render";
import {
  duplicateCampaign,
  pauseCampaign,
  resumeCampaign,
  retryFailedCampaign,
  sendCampaignTestAction,
  startCampaign,
  syncCampaignStatsAction,
} from "@/app/admin/campaign-actions";
import { PageHeader } from "@/components/admin/page-header";
import { KpiCard } from "@/components/admin/kpi-card";
import { SectionCard } from "@/components/admin/section-card";
import { StatusPill } from "@/components/admin/status-pill";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const dynamic = "force-dynamic";

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const dt = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
const day = (d: Date) => d.toISOString().slice(0, 10);

export default async function CampaignPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ msg?: string }> }) {
  const { id } = await params;
  const { msg } = await searchParams;
  const c = await prisma.newsletter.findUnique({ where: { id } });
  if (!c) notFound();
  const sends = await prisma.newsletterSend.findMany({ where: { newsletterId: id }, orderBy: { createdAt: "asc" } });
  const state = campaignState(c);
  const mode = getNewsletterMode();
  const audience = parseAudience(c.audience);
  const count = c.startedAt ? null : await audienceCount(c);
  // APP-142: App segment, its saved version and the current auditable count.
  const segment = parseAppSegment(audience.appSegment);
  const segmentNow = segment && !c.startedAt ? await appSegmentReport(segment, c.promotional) : null;
  const totals = campaignTotals(sends as SendRow[]);
  const has = versions(c);
  const links = (Array.isArray(c.linkStats) ? c.linkStats : []) as { url: string; clicks: number; people: number }[];
  const recipients = c.recipients ?? count?.total ?? 0;
  const done = sends.filter((s) => s.status !== "PENDING").length;
  const remaining = Math.max(0, recipients - done);

  const byVersion = CAMPAIGN_LOCALES.map((l) => ({ l, t: campaignTotals(sends.filter((s) => s.locale === l) as SendRow[]) })).filter((x) => x.t.sent + x.t.failed > 0);
  const timeline = new Map<string, { sent: number; opened: number; clicked: number }>();
  const bump = (d: Date | null, k: "sent" | "opened" | "clicked") => {
    if (!d) return;
    const r = timeline.get(day(d)) ?? { sent: 0, opened: 0, clicked: 0 };
    r[k]++;
    timeline.set(day(d), r);
  };
  for (const s of sends) {
    if (s.status === "SENT") bump(s.createdAt, "sent");
    bump(s.openedAt, "opened");
    bump(s.clickedAt, "clicked");
  }
  const audienceText = [
    c.promotional ? "promotional (consent only)" : "topic email (all subscribers)",
    audience.locales?.length ? `languages ${audience.locales.join(", ").toUpperCase()}` : null,
    audience.fields?.length ? `fields ${audience.fields.join(", ")}` : null,
    audience.country ? `country ${audience.country}` : null,
    segment ? `App segment "${segment.label}" v${segment.version}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <PageHeader
        title={c.subject}
        description={audienceText}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill tone={state.tone}>{state.label}</StatusPill>
            {!c.startedAt && (
              <Button asChild size="sm" variant="outline">
                <Link href={`/admin/newsletter/${id}/edit`}>Edit</Link>
              </Button>
            )}
            <form action={duplicateCampaign.bind(null, id)}>
              <Button type="submit" size="sm" variant="outline">
                Duplicate
              </Button>
            </form>
            <Button asChild size="sm" variant="ghost">
              <Link href="/admin/newsletter?tab=campaigns">All campaigns</Link>
            </Button>
          </div>
        }
      />
      {segment && <SectionCard title={`App segment · ${segment.label} (v${segment.version})`}
        description={`Saved ${segment.createdAt.slice(0, 16).replace("T", " ")} by ${segment.createdBy}. Only active newsletter subscribers${c.promotional ? " with marketing consent" : ""} who match the App filter receive it; the segment is checked again at every send run.`}>
        {segmentNow ? <dl className="grid gap-1.5 text-sm sm:grid-cols-2">
          <div className="flex justify-between gap-3"><dt>App accounts in the segment</dt><dd className="tabular-nums">{segmentNow.accounts}</dd></div>
          <div className="flex justify-between gap-3"><dt>Eligible now</dt><dd className="tabular-nums font-semibold">{segmentNow.eligible}</dd></div>
          <div className="flex justify-between gap-3"><dt>Not subscribed (excluded)</dt><dd className="tabular-nums">{segmentNow.notSubscribed}</dd></div>
          <div className="flex justify-between gap-3"><dt>Unsubscribed or bounced (excluded)</dt><dd className="tabular-nums">{segmentNow.unsubscribed}</dd></div>
          <div className="flex justify-between gap-3"><dt>No marketing consent (excluded)</dt><dd className="tabular-nums">{segmentNow.noConsent}</dd></div>
          <div className="flex justify-between gap-3"><dt>Eligible by language</dt><dd className="tabular-nums">{Object.entries(segmentNow.byLocale).map(([l, n]) => `${l.toUpperCase()} ${n}`).join(" · ") || "—"}</dd></div>
        </dl> : <p className="text-sm text-muted-foreground">Sending started: the segment was applied at each send run.</p>}
        <Link href={accountsHref({ ...segment.filters })} className="mt-3 inline-block text-sm underline underline-offset-4">Open these accounts in the App backoffice</Link>
      </SectionCard>}
      {msg && (
        <p role="status" className="rounded-lg border bg-muted/40 px-4 py-2 text-sm">
          {msg}
        </p>
      )}
      {mode !== "on" && (
        <p className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-2 text-sm">
          NEWSLETTER_MODE is <strong>{mode}</strong> on this server: a started campaign is {mode === "off" ? "not sent at all" : "only counted, not sent"}. Test emails still go out.
        </p>
      )}

      {!c.startedAt && count && (
        <SectionCard title="Test and send" description="Send a test of each version to yourself first. Sending cannot be undone.">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 text-sm">
              <p>
                <strong className="text-2xl tabular-nums">{count.total}</strong> recipients now
                {c.promotional && <span className="text-muted-foreground"> (of {count.withConsent} subscribers with offers consent)</span>}
              </p>
              <p className="text-muted-foreground">
                Version they get: {CAMPAIGN_LOCALES.map((l) => `${l.toUpperCase()} ${count.byVersion[l]}${has.includes(l) || l === "en" ? "" : " → EN"}`).join(" · ")}
              </p>
              <p className="text-muted-foreground">
                Subscriber language: {Object.entries(count.bySubscriberLocale).map(([l, n]) => `${l.toUpperCase()} ${n}`).join(" · ") || "none"}
              </p>
              <p className="text-muted-foreground">
                At {DAILY_LIMIT}/day shared with the digest and welcome emails, never on Tuesdays: about {Math.max(1, Math.ceil(count.total / DAILY_LIMIT))} day(s).
              </p>
            </div>
            <div className="space-y-4">
              <form action={sendCampaignTestAction.bind(null, id)} className="flex flex-wrap items-center gap-2">
                <input name="to" type="email" required placeholder="test to…" className="h-9 min-w-48 flex-1 rounded-md border bg-background px-3 text-sm" />
                <select name="locale" className="h-9 rounded-md border bg-background px-2 text-sm" defaultValue="en">
                  {CAMPAIGN_LOCALES.map((l) => (
                    <option key={l} value={l}>
                      {l.toUpperCase()}
                      {has.includes(l) ? "" : " (uses EN)"}
                    </option>
                  ))}
                </select>
                <Button type="submit" variant="outline" size="sm">
                  Send test
                </Button>
              </form>
              <form action={startCampaign.bind(null, id)}>
                <input type="hidden" name="expected" value={count.total} />
                <ConfirmSubmit variant="default" disabled={count.total === 0} message={`Send "${c.subject}" to ${count.total} people? This cannot be undone.`}>
                  Send to {count.total} people
                </ConfirmSubmit>
              </form>
            </div>
          </div>
        </SectionCard>
      )}

      {c.startedAt && (
        <SectionCard
          title="Sending"
          description={`Started ${dt.format(c.startedAt)} UTC${c.sentAt ? ` · finished ${dt.format(c.sentAt)} UTC` : ""}`}
          action={
            !c.sentAt ? (
              <form action={(c.pausedAt ? resumeCampaign : pauseCampaign).bind(null, id)}>
                <Button type="submit" size="sm" variant="outline">
                  {c.pausedAt ? "Resume" : "Pause"}
                </Button>
              </form>
            ) : undefined
          }
        >
          <div className="flex items-baseline gap-2 text-sm">
            <strong className="text-2xl tabular-nums">{totals.sent}</strong> sent of {recipients}
            {totals.failed > 0 && <span className="text-destructive">· {totals.failed} failed</span>}
            {!c.sentAt && remaining > 0 && <span className="text-muted-foreground">· {remaining} to go</span>}
          </div>
          <Progress value={recipients ? (totals.sent / recipients) * 100 : 0} className="h-2" />
          {totals.failed > 0 && (
            <form action={retryFailedCampaign.bind(null, id)}>
              <Button type="submit" size="sm" variant="outline">
                Retry {totals.failed} failed
              </Button>
            </form>
          )}
        </SectionCard>
      )}

      {sends.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Results</h2>
            <form action={syncCampaignStatsAction.bind(null, id)} className="flex items-center gap-2 text-xs text-muted-foreground">
              {c.statsSyncedAt ? `Brevo data from ${dt.format(c.statsSyncedAt)} UTC (refreshes hourly)` : "Not synced with Brevo yet"}
              <Button type="submit" size="sm" variant="outline">
                Update now
              </Button>
            </form>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Delivered" value={totals.delivered} footer={`${totals.bounced} bounced · ${totals.spam} spam`} />
            <KpiCard
              label="Opened"
              value={pct(totals.openRate)}
              footer={`${totals.opened} people${totals.proxyOnly ? ` · ${totals.proxyOnly} only by Apple Mail privacy (not counted)` : ""}`}
              info="Share of delivered emails opened at least once. Apple Mail privacy pre-loads are shown apart because they are not real opens."
            />
            <KpiCard label="Clicked" value={pct(totals.clickRate)} footer={`${totals.clicked} people · ${totals.clicks} clicks · ${pct(totals.clickToOpen)} of openers`} />
            <KpiCard label="Unsubscribed" value={pct(totals.unsubscribeRate)} footer={`${totals.unsubscribed} people, from this email's link`} />
          </div>

          {byVersion.length > 1 && (
            <SectionCard title="By version">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Version</TableHead>
                    <TableHead className="text-right">Sent</TableHead>
                    <TableHead className="text-right">Opened</TableHead>
                    <TableHead className="text-right">Clicked</TableHead>
                    <TableHead className="text-right">Unsubscribed</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {byVersion.map(({ l, t }) => (
                    <TableRow key={l}>
                      <TableCell>{l.toUpperCase()}</TableCell>
                      <TableCell className="text-right tabular-nums">{t.sent}</TableCell>
                      <TableCell className="text-right tabular-nums">{pct(t.openRate)}</TableCell>
                      <TableCell className="text-right tabular-nums">{pct(t.clickRate)}</TableCell>
                      <TableCell className="text-right tabular-nums">{t.unsubscribed}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </SectionCard>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="Links" description="Clicks per link (from Brevo).">
              {links.length === 0 ? (
                <p className="text-sm text-muted-foreground">No clicks yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Link</TableHead>
                      <TableHead className="text-right">Clicks</TableHead>
                      <TableHead className="text-right">People</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {links.map((l) => (
                      <TableRow key={l.url}>
                        <TableCell className="max-w-[22rem] truncate" title={l.url}>
                          {l.url.replace(/^https?:\/\//, "").replace(/[?&]utm_[^&]+/g, "")}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{l.clicks}</TableCell>
                        <TableCell className="text-right tabular-nums">{l.people}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </SectionCard>
            <SectionCard title="By day (UTC)">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Day</TableHead>
                    <TableHead className="text-right">Sent</TableHead>
                    <TableHead className="text-right">First opens</TableHead>
                    <TableHead className="text-right">First clicks</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[...timeline.entries()].sort().map(([d, r]) => (
                    <TableRow key={d}>
                      <TableCell>{d}</TableCell>
                      <TableCell className="text-right tabular-nums">{r.sent}</TableCell>
                      <TableCell className="text-right tabular-nums">{r.opened}</TableCell>
                      <TableCell className="text-right tabular-nums">{r.clicked}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </SectionCard>
          </div>

          <SectionCard title="Recipients" description={sends.length > 500 ? "First 500 shown." : undefined}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Version</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Opens</TableHead>
                  <TableHead className="text-right">Clicks</TableHead>
                  <TableHead>Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sends.slice(0, 500).map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="max-w-[16rem] truncate">{s.email}</TableCell>
                    <TableCell>{s.locale.toUpperCase()}</TableCell>
                    <TableCell>
                      {s.status === "SENT" ? (s.deliveredAt ? "Delivered" : "Sent") : s.status === "FAILED" ? <span className="text-destructive">Failed</span> : "Sending"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{s.openedAt ? s.opens : s.proxyLoads ? "Apple" : "–"}</TableCell>
                    <TableCell className="text-right tabular-nums">{s.clicks || "–"}</TableCell>
                    <TableCell className="max-w-[18rem] truncate text-xs text-muted-foreground" title={s.error ?? s.bounce ?? undefined}>
                      {[s.unsubscribedAt && "unsubscribed", s.spamAt && "spam", s.bounce, s.error].filter(Boolean).join(" · ")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </SectionCard>
        </>
      )}

      <SectionCard title="Content" description={`utm_campaign=${c.utmCampaign ?? "–"}`}>
        {CAMPAIGN_LOCALES.filter((l) => l === "en" || has.includes(l)).map((l) => {
          const v = pickContent(c, l);
          return (
            <details key={l} className="rounded-lg border p-3">
              <summary className="cursor-pointer text-sm font-medium">
                {l.toUpperCase()}: {v.subject}
              </summary>
              <iframe
                title={`Preview ${l}`}
                sandbox=""
                srcDoc={renderCampaignHtml(v.html, { locale: l, unsubscribeUrl: "#unsubscribe", preferencesUrl: "#preferences", utmCampaign: c.utmCampaign })}
                className="mt-3 h-[560px] w-full rounded-lg border bg-white"
              />
            </details>
          );
        })}
      </SectionCard>
    </>
  );
}
