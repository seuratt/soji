import Link from "next/link";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getNewsletterMode, previewDigest } from "@/lib/newsletter";
import { getNewsletterAnalytics, getNewsletterSiteReach, summarizeSources } from "@/lib/newsletter-stats";
import { sendNewsletterTest, sendLifecycleTest } from "@/app/admin/actions";
import { StatusPill } from "@/components/admin/status-pill";
import { campaignState, campaignTotals, type SendRow } from "@/lib/newsletter-campaign-render";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { NewsletterAnalyticsSection } from "./newsletter-analytics";
import { SignupSources } from "./signup-sources";
import {
  NewslettersTable,
  SubscribersTable,
  type NewsletterRow,
  type SubscriberRow,
} from "./newsletter-tables";

const TABS = [
  ["weekly", "Weekly digest", "State, preview and tests of the automatic Tuesday email"],
  ["subscribers", "Subscribers", "Who is subscribed and where they signed up"],
  ["campaigns", "Campaigns", "Manual campaigns: write, test, send and measure"],
  ["analytics", "Analytics", "Opens, clicks and growth"],
] as const;

export default async function AdminNewsletterPage({
  searchParams,
}: {
  searchParams: Promise<{ test?: string; tab?: string }>;
}) {
  const { test, tab: tabParam } = await searchParams;
  const tab = TABS.some(([k]) => k === tabParam) ? (tabParam as (typeof TABS)[number][0]) : "weekly";
  const [subscribers, newsletters, sends] = await Promise.all([
    prisma.newsletterSubscriber.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.newsletter.findMany({ orderBy: { updatedAt: "desc" } }),
    tab === "campaigns"
      ? prisma.newsletterSend.findMany({
          select: { newsletterId: true, locale: true, status: true, deliveredAt: true, openedAt: true, proxyLoads: true, clickedAt: true, clicks: true, bounce: true, spamAt: true, unsubscribedAt: true },
        })
      : Promise.resolve([]),
  ]);

  const sendsBy = new Map<string, SendRow[]>();
  for (const s of sends) (sendsBy.get(s.newsletterId) ?? sendsBy.set(s.newsletterId, []).get(s.newsletterId)!).push(s);
  const newsletterRows: NewsletterRow[] = newsletters.map((n) => {
    const t = campaignTotals(sendsBy.get(n.id) ?? []);
    return {
      id: n.id,
      subject: n.subject,
      status: campaignState(n).key as NewsletterRow["status"],
      promotional: n.promotional,
      sent: t.sent,
      recipients: n.recipients,
      openRate: t.sent ? t.openRate : null,
      clickRate: t.sent ? t.clickRate : null,
      startedAt: n.startedAt ? n.startedAt.toISOString() : null,
      sentAt: n.sentAt ? n.sentAt.toISOString() : null,
      createdAt: n.createdAt.toISOString(),
    };
  });

  const analytics = await getNewsletterAnalytics();
  const reach = tab === "analytics" ? await getNewsletterSiteReach(30).catch(() => null) : null;
  const mode = getNewsletterMode();
  const [active, unsubscribed, preview] = await Promise.all([
    prisma.newsletterSubscriber.count({ where: { unsubscribedAt: null } }),
    prisma.newsletterSubscriber.count({ where: { unsubscribedAt: { not: null } } }),
    previewDigest("en"),
  ]);

  const subscriberRows: SubscriberRow[] = subscribers.map((s) => ({
    id: s.id,
    email: s.email,
    locale: s.locale,
    createdAt: s.createdAt.toISOString(),
  }));

  return (
    <>
      <PageHeader
        title="Newsletter"
        description="Weekly digest, subscribers and manual campaigns."
        actions={
          <Button asChild>
            <Link href="/admin/newsletter/new">
              <Plus />
              New campaign
            </Link>
          </Button>
        }
      />
      <nav aria-label="Newsletter sections" className="flex flex-wrap gap-1 border-b">
        {TABS.map(([k, label, hint]) => (
          <Link
            key={k}
            href={`/admin/newsletter?tab=${k}`}
            title={hint}
            aria-current={k === tab ? "page" : undefined}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${k === tab ? "border-primary font-semibold" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      {tab === "weekly" && (
      <div className="rounded-xl border p-5">
        <h2 className="text-base font-semibold">Automatic weekly digest</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Every Tuesday (10:00 UTC) active subscribers get the new roles of the last 7 days via Brevo. Sends spill over
          days within the daily limit. Mode is set with the <code>NEWSLETTER_MODE</code> variable on the host.{" "}
          <StatusPill tone={mode === "on" ? "success" : mode === "dry-run" ? "warning" : "neutral"}>Mode: {mode}</StatusPill>{" "}
          <span className="text-xs">(off: nothing sent · dry-run: counted, not sent · on: sent)</span>
        </p>
        <p className="mt-2 text-sm">
          {active} active · {unsubscribed} unsubscribed · digest preview: {preview.count} new role
          {preview.count === 1 ? "" : "s"} (English)
        </p>
        <form action={sendNewsletterTest} className="mt-4 flex max-w-xl items-center gap-2">
          <input
            name="to"
            type="email"
            required
            placeholder="send a test digest to…"
            className="h-9 flex-1 rounded-md border bg-background px-3 text-sm"
          />
          <Button type="submit" variant="outline">
            Send test
          </Button>
        </form>
        <form action={sendLifecycleTest} className="mt-3 flex max-w-xl flex-wrap items-center gap-2">
          <input name="to" type="email" required placeholder="send a welcome / day-3 test to…" className="h-9 min-w-48 flex-1 rounded-md border bg-background px-3 text-sm" />
          <select name="kind" className="h-9 rounded-md border bg-background px-2 text-sm">
            <option value="welcome">Welcome</option>
            <option value="day3">Day 3</option>
          </select>
          <select name="locale" className="h-9 rounded-md border bg-background px-2 text-sm">
            {["en", "pt", "es", "fr", "de", "it", "hi"].map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
          <Button type="submit" variant="outline">
            Send test
          </Button>
        </form>
        {test && (
          <p className="mt-2 text-sm">
            Test result: <strong>{test}</strong>
          </p>
        )}
        <iframe
          title="Digest preview"
          srcDoc={preview.html}
          className="mt-4 h-[560px] w-full max-w-xl rounded-lg border bg-white"
        />
      </div>
      )}
      {tab === "subscribers" && (
        <>
          <SignupSources rows={summarizeSources(subscribers)} />
          <SubscribersTable initialRows={subscriberRows} />
        </>
      )}
      {tab === "campaigns" && <NewslettersTable initialRows={newsletterRows} />}
      {tab === "analytics" && <NewsletterAnalyticsSection data={analytics} reach={reach} />}
    </>
  );
}
