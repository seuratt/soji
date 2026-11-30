import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { EditionStats, NewsletterAnalytics, RecipientStat, SiteReach } from "@/lib/newsletter-stats";

const TZ = "Europe/Lisbon";

function when(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-GB", { timeZone: TZ, day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

function day(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-GB", { timeZone: TZ, day: "2-digit", month: "short", year: "numeric" });
}

function pct(n: number, of: number) {
  return of > 0 ? `${Math.round((n / of) * 100)}%` : "—";
}

function shortUrl(url: string) {
  try {
    const u = new URL(url);
    return (u.host.replace(/^www\./, "") + u.pathname).replace(/\/$/, "").slice(0, 70);
  } catch {
    return url.slice(0, 70);
  }
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-lg border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-semibold">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

function RecipientRow({ r }: { r: RecipientStat }) {
  return (
    <TableRow>
      <TableCell className="font-medium">{r.email}</TableCell>
      <TableCell>{r.locale?.toUpperCase() ?? "—"}</TableCell>
      <TableCell>{when(r.sentAt)}</TableCell>
      <TableCell>
        {r.bounce ? <Badge variant="destructive">{r.bounce}</Badge> : r.delivered ? <Badge variant="secondary">Delivered</Badge> : <Badge variant="outline">Pending</Badge>}
        {r.spam && <Badge variant="destructive" className="ml-1">Spam</Badge>}
      </TableCell>
      <TableCell>
        {r.opens > 0 ? `${r.opens}× (first ${when(r.firstOpenAt)}, last ${when(r.lastOpenAt)})` : r.proxyLoads > 0 ? <span className="text-muted-foreground">image preload only</span> : "—"}
      </TableCell>
      <TableCell className="whitespace-normal">
        {r.clicks.length === 0 ? "—" : r.clicks.map((c) => (
          <div key={c.url} className="text-xs">
            <a href={c.url} target="_blank" rel="noreferrer" className="underline">{shortUrl(c.url)}</a> · {c.count}×
          </div>
        ))}
      </TableCell>
      <TableCell>{r.unsubscribedAt ? <Badge variant="outline">Unsubscribed {day(r.unsubscribedAt)}</Badge> : "—"}</TableCell>
    </TableRow>
  );
}

function Edition({ ed, open }: { ed: EditionStats; open: boolean }) {
  const bounces = ed.hardBounces + ed.softBounces + ed.blocked;
  return (
    <details open={open} className="rounded-xl border">
      <summary className="flex cursor-pointer flex-wrap items-center gap-3 p-4">
        <span className="font-semibold">Weekly digest · week of {day(ed.start)}</span>
        <Badge variant={ed.health === "ok" ? "default" : "destructive"}>{ed.health === "ok" ? "All good" : "Needs attention"}</Badge>
        <span className="text-sm text-muted-foreground">
          {ed.sent} sent · {ed.delivered} delivered · {ed.openedPeople} opened ({pct(ed.openedPeople, ed.delivered)}) · {ed.clickedPeople} clicked ({pct(ed.clickedPeople, ed.delivered)})
        </span>
      </summary>
      <div className="space-y-5 border-t p-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          <Stat label="Sent" value={ed.sent} hint={`${when(ed.firstSentAt)} → ${when(ed.lastSentAt)}`} />
          <Stat label="Delivered" value={ed.delivered} hint={pct(ed.delivered, ed.sent)} />
          <Stat label="People who opened" value={ed.openedPeople} hint={`${ed.opens} opens in total`} />
          <Stat label="People who clicked" value={ed.clickedPeople} hint={`${ed.clicks} clicks in total`} />
          <Stat label="Bounced / blocked" value={bounces} hint={`${ed.hardBounces} hard · ${ed.softBounces} soft · ${ed.blocked} blocked`} />
          <Stat label="Unsubscribed after" value={ed.unsubscribedAfter} hint={`${ed.spam} spam complaints`} />
        </div>
        {ed.notes.length > 0 && (
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {ed.notes.map((n) => <li key={n}>{n}</li>)}
          </ul>
        )}
        <p className="text-xs text-muted-foreground">
          Opens come from a tracking pixel: mail apps that preload images (Apple Mail, Gmail) can register an open the reader never made,
          and some real opens are blocked. Read opens as a trend, clicks as the stronger signal.
          {ed.proxyLoadedPeople > 0 && ` ${ed.proxyLoadedPeople} people had images preloaded by their mail provider.`}
        </p>

        <div>
          <h3 className="mb-2 text-sm font-semibold">Links clicked</h3>
          {ed.links.length === 0 ? (
            <p className="text-sm text-muted-foreground">No clicks yet.</p>
          ) : (
            <Table>
              <TableHeader><TableRow><TableHead>Link</TableHead><TableHead>Clicks</TableHead><TableHead>People</TableHead></TableRow></TableHeader>
              <TableBody>
                {ed.links.map((l) => (
                  <TableRow key={l.url}>
                    <TableCell className="whitespace-normal"><a href={l.url} target="_blank" rel="noreferrer" className="underline">{shortUrl(l.url)}</a></TableCell>
                    <TableCell>{l.clicks}</TableCell>
                    <TableCell>{l.people}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold">Recipients ({ed.recipients.length})</h3>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead><TableHead>Lang</TableHead><TableHead>Sent</TableHead><TableHead>Status</TableHead>
                <TableHead>Opens</TableHead><TableHead>Links clicked</TableHead><TableHead>Unsubscribe</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>{ed.recipients.map((r) => <RecipientRow key={r.email} r={r} />)}</TableBody>
          </Table>
        </div>
      </div>
    </details>
  );
}

/** Own-counter view of the newsletter: visits per subscriber, landings per link and edition, preferences (traffic plan T6). */
function SiteReachPanel({ r }: { r: SiteReach }) {
  return (
    <div className="rounded-xl border p-4">
      <h3 className="text-base font-semibold">Visits from the newsletter · last {r.days} days</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Own cookieless counter. &quot;Views&quot; counts every page of a visit that landed from an e-mail link (utm_medium=email, so welcome, day-3 and
        campaigns too). &quot;Landings&quot; counts the first page of a visit per newsletter link (utm_content), grouped by the week of the digest.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Views from e-mail links" value={r.emailViews} />
        <Stat label="Views per active subscriber" value={r.viewsPerSubscriber ?? "—"} hint={`${r.activeSubscribers} active`} />
        <Stat label="Subscribers with preferences" value={r.prefs.any} hint={pct(r.prefs.any, r.activeSubscribers)} />
        <Stat label="Field / country / min. pay" value={`${r.prefs.fields} / ${r.prefs.country} / ${r.prefs.minPay}`} />
      </div>
      {r.byEdition.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">No landings from tagged newsletter links counted yet.</p>
      ) : (
        <Table className="mt-3">
          <TableHeader>
            <TableRow>
              <TableHead>Week of</TableHead>
              <TableHead>Campaign</TableHead>
              <TableHead>Link (utm_content)</TableHead>
              <TableHead className="text-right">Landings</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {r.byEdition.flatMap((e) =>
              e.byContent.map((c) => (
                <TableRow key={`${e.edition}/${c.campaign}/${c.content}`}>
                  <TableCell>{e.edition}</TableCell>
                  <TableCell>{c.campaign}</TableCell>
                  <TableCell>{c.content}</TableCell>
                  <TableCell className="text-right tabular-nums">{c.count}</TableCell>
                </TableRow>
              )),
            )}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

export function NewsletterAnalyticsSection({ data, reach }: { data: NewsletterAnalytics; reach?: SiteReach | null }) {
  return (
    <section className="mb-8 space-y-4">
      {reach && <SiteReachPanel r={reach} />}
      <div>
        <h2 className="text-base font-semibold">Digest analytics</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          One block per weekly digest: how many went out, whether everything arrived, who opened it, which links were clicked and who unsubscribed.
          Data comes live from Brevo (cached for 5 minutes) and from our own send log.
        </p>
      </div>
      {data.error && (
        <div className="rounded-lg border border-destructive/50 p-3 text-sm">
          Could not load the Brevo statistics: <strong>{data.error}</strong>. The unsubscribe section below still works.
        </div>
      )}
      {!data.error && data.editions.length === 0 && (
        <p className="text-sm text-muted-foreground">No digest has been sent in the last 90 days.</p>
      )}
      <div className="space-y-3">
        {data.editions.map((ed, i) => <Edition key={ed.key} ed={ed} open={i === 0} />)}
      </div>

      <div className="rounded-xl border p-4">
        <h3 className="text-base font-semibold">People who unsubscribed</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {data.totals.unsubscribed} of {data.totals.subscribers} subscribers ({(data.totals.unsubscribeRate * 100).toFixed(1)}%) · {data.totals.active} still active.
          &quot;Last digest&quot; is the last one they received before leaving, and whether they opened or clicked it.
        </p>
        {data.unsubscribed.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">Nobody has unsubscribed yet.</p>
        ) : (
          <Table className="mt-3">
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead><TableHead>Lang</TableHead><TableHead>Subscribed</TableHead><TableHead>Unsubscribed</TableHead>
                <TableHead>Days subscribed</TableHead><TableHead>Last digest before leaving</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.unsubscribed.map((u) => (
                <TableRow key={u.email}>
                  <TableCell className="font-medium">{u.email}</TableCell>
                  <TableCell>{u.locale.toUpperCase()}</TableCell>
                  <TableCell>{day(u.subscribedAt)}</TableCell>
                  <TableCell>{day(u.unsubscribedAt)}</TableCell>
                  <TableCell>{u.daysSubscribed}</TableCell>
                  <TableCell className="whitespace-normal">
                    {u.lastDigestSentAt ? (
                      <>
                        {when(u.lastDigestSentAt)} · {u.clickedLast ? "clicked" : u.openedLast ? "opened, no click" : "not opened"}
                      </>
                    ) : "never received one"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </section>
  );
}
