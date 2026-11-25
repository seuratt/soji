import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import { adminDeleteCv, adminPack, adminResendCvDelivery, adminResendCvResult, adminReviewCv } from "@/app/admin/actions";
import { packJobs } from "@/lib/cv/pack";
import { absoluteUrl } from "@/lib/site";
import { extraOf, validationSource } from "@/lib/cv/extra";
import { validateAnalysis } from "@/lib/cv/validate";
import { currentRebuild, parseAnalysis, scoreRebuiltPdf, scoreRebuiltVariants } from "@/lib/cv/rebuild";
import { scoutOf } from "@/lib/cv/scout";

export const dynamic = "force-dynamic";

export default async function AdminCvDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ msg?: string }> }) {
  const { id } = await params;
  const { msg } = await searchParams;
  const r = await prisma.cvReview.findUnique({ where: { id }, omit: { fileData: true } });
  if (!r) notFound();
  const events = await prisma.cvEvent.findMany({ where: { cvId: id }, orderBy: { createdAt: "asc" } });
  const hasFile = !!(await prisma.cvReview.count({ where: { id, fileData: { not: null } } }));

  // Same person elsewhere in SOJI (matched by email).
  const emailLc = r.email.toLowerCase();
  const [personApps, personSub] = await Promise.all([
    prisma.jobApplication.count({ where: { email: emailLc } }).catch(() => 0),
    prisma.newsletterSubscriber.findUnique({ where: { email: emailLc }, select: { unsubscribedAt: true } }).catch(() => null),
  ]);

  const paidFlow = !!r.paidAt;
  const pack = await prisma.cvPack.findUnique({ where: { cvId: id } });
  const { packValidationCtx } = await import("@/lib/cv/pack");
  const extra = extraOf(r.fills);
  const view = extra.pending ? { ...r, aiResult: extra.pending as never } : r;
  const validation = view.aiResult ? validateAnalysis(view.aiResult, { sourceText: validationSource(r), jobText: extra.jobText, originalUrls: (r.originalUrls as string[] | null) ?? [], injectionByRules: r.injectionSuspected, ...(await packValidationCtx(id)) }) : null;
  const rebuilt = view.aiResult && parseAnalysis(view.aiResult) ? await scoreRebuiltPdf(view, { assumeUnfilledRemoved: true }).catch(() => null) : null;
  const cur = view.aiResult ? currentRebuild(view) : null;
  const analysis = view.aiResult ? parseAnalysis(view.aiResult) : null;
  const versions = analysis?.tailoredCvs ?? [];
  const versionScores = versions.length ? await scoreRebuiltVariants(view).catch(() => []) : [];
  const roleOf = new Map(packJobs(pack).map((j) => [j.id, j]));
  const scout = scoutOf(r.fills);
  const selection = parseAnalysis(view.aiResult)?.marketSelection ?? [];
  const picks = new Map(selection.map((x, i) => [x.jobId, { ...x, rank: i + 1 }]));
  const canReview = r.status === "REVIEW_PENDING_PAID";

  return (
    <>
      {msg && <p role="status" className="rounded-md border bg-muted p-3 text-sm">{msg}</p>}
      <PageHeader title={`CV ${r.id.slice(0, 8)}`} description={`${r.status} · ${r.targetField} · ${r.country} (${r.priceTier}) · report ${r.reportLocale} · score ${r.score ?? "–"}`} />
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="outline" size="sm"><Link href="/admin/cv">Back</Link></Button>
        {hasFile && <Button asChild variant="outline" size="sm"><a href={`/api/admin/cv/${r.id}/file`}>Download original</a></Button>}
        {r.status === "DELIVERED_PAID" && !r.refundedAt && (
          <form action={adminResendCvDelivery}>
            <input type="hidden" name="id" value={r.id} />
            <Button type="submit" size="sm">Resend delivery email</Button>
          </form>
        )}
        {r.status !== "PURGED" && r.ruleResult != null && (
          <form action={adminResendCvResult}>
            <input type="hidden" name="id" value={r.id} />
            <Button type="submit" variant="outline" size="sm">Resend result email</Button>
          </form>
        )}
        {r.status !== "PURGED" && (
          <form action={adminDeleteCv}>
            <input type="hidden" name="id" value={r.id} />
            <Button type="submit" variant="destructive" size="sm">Delete data now</Button>
          </form>
        )}
      </div>
      <Card>
        <CardHeader><CardTitle>Request</CardTitle></CardHeader>
        <CardContent className="grid gap-1 text-sm">
          <div>Email: {r.email}</div>
          <div className="break-all">Customer link: {absoluteUrl(`/${r.reportLocale === "en" ? "" : `${r.reportLocale}/`}cv-review/r/${r.token}`)}</div>
          <div>Role/platform: {r.targetRoleOrPlatform ?? "–"}</div>
          <div>CV language: {r.detectedCvLanguage ?? "–"} · source: {r.src ?? "direct"}</div>
          <div>Created {r.createdAt.toISOString()} · verified {r.verifiedAt?.toISOString() ?? "–"} · purge after {r.purgeAfter.toISOString()}</div>
          <div>Consent analysis {r.consentAnalysisAt?.toISOString() ?? "–"} ({r.consentAnalysisVer}) · newsletter {r.consentNewsletterAt?.toISOString() ?? "–"}</div>
          {r.injectionSuspected && <div className="font-medium text-red-500">Injection suspected in this CV text.</div>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>This person elsewhere</CardTitle></CardHeader>
        <CardContent className="grid gap-1 text-sm">
          <div>
            Job applications: {personApps}
            {personApps > 0 && <> · <Link className="underline" href="/admin/applications">Open Applications</Link> and search the email</>}
          </div>
          <div>Newsletter: {personSub ? (personSub.unsubscribedAt ? "unsubscribed" : "subscribed") : "not subscribed"}</div>
        </CardContent>
      </Card>
      {paidFlow && (
        <Card>
          <CardHeader><CardTitle>CV Rebuild (paid)</CardTitle></CardHeader>
          <CardContent className="grid gap-3 text-sm">
            <div>
              Paid {r.paidAt?.toISOString().slice(0, 16).replace("T", " ")} · {r.amountCents != null ? `${(r.amountCents / 100).toFixed(2)} ${r.currency?.toUpperCase()}` : "–"} · Stripe {r.stripePaymentIntent ?? "–"}
              {(() => {
                // Gross, discount and net of the campaign, from the checkout event written when the session was created.
                const n = [...events].reverse().find((e) => e.to === "CHECKOUT" && /code:SOJICV/.test(e.note ?? ""))?.note ?? "";
                const m = /base:(\d+);discount:(\d+);final:(\d+)/.exec(n);
                return m ? <span className="ml-2 text-xs text-muted-foreground">SOJICV: gross {(Number(m[1]) / 100).toFixed(2)} − discount {(Number(m[2]) / 100).toFixed(2)} = net {(Number(m[3]) / 100).toFixed(2)}</span> : null;
              })()}
              {r.refundedAt && <span className="ml-2 font-medium text-red-500">REFUNDED {r.refundedAt.toISOString().slice(0, 10)}</span>}
              {r.refundRequestedAt && !r.refundedAt && <span className="ml-2 font-medium text-amber-600">Refund requested {r.refundRequestedAt.toISOString().slice(0, 10)}</span>}
            </div>
            <div>Attempts {r.attempts} · updates used {r.regenCount} · re-check {r.recheckScore ?? "–"} · fail reason {r.failReason ?? "–"}</div>
            {validation && (
              <ul className="space-y-1">
                {validation.checks.map((c) => (
                  <li key={c.id} className={c.ok ? "text-green-600" : c.blocking ? "font-medium text-red-500" : "text-amber-600"}>
                    {c.ok ? "✓" : c.blocking ? "✗" : "!"} {c.id}{c.detail ? `: ${c.detail}` : ""}
                  </li>
                ))}
              </ul>
            )}
            {rebuilt && (
              <div className={rebuilt.extractionVerified && rebuilt.criticalFormat.length === 0 ? "text-green-600" : "font-medium text-amber-600"}>
                Rebuilt PDF checklist v2: {rebuilt.score}/100 · PDF extraction: {rebuilt.extractionVerified ? "verified" : "not verified"} · critical format issues: {rebuilt.criticalFormat.join(", ") || "none"} · pages: {rebuilt.pages || "?"}{rebuilt.pages > 2 ? " (more than 2)" : ""}{rebuilt.unicodeDashDates ? " · dates use a Unicode dash (some ATS drop the date)" : ""}. Saved original: {r.score ?? "–"} (may use a different checklist). Review factual accuracy and relevance; a fixed point gain is not an approval criterion.
              </div>
            )}
            {rebuilt && (() => {
              const claimed = parseAnalysis(view.aiResult)?.engineResolution ?? [];
              const open = rebuilt.open ?? [];
              const wrong = claimed.filter((x) => x.status === "resolved" && open.some((o) => o.id === x.id));
              return (
                <div className="text-xs">
                  <div className={open.length ? "text-amber-600" : "text-green-600"}>
                    Findings the checker still sees in the rebuilt CV: {open.length ? open.map((o) => `${o.id} (−${o.points})`).join(", ") : "none"}
                  </div>
                  {claimed.length > 0 && <div className="text-muted-foreground">Analyst says: {claimed.map((x) => `${x.id} ${x.status}`).join(", ")}</div>}
                  {wrong.length > 0 && <div className="font-medium text-red-500">Analyst said resolved but the checker disagrees: {wrong.map((x) => x.id).join(", ")}. Check before approving.</div>}
                </div>
              );
            })()}
            {cur && (
              <div>
                <div className="mb-1 text-xs text-muted-foreground">Rebuilt CV as the customer will see it ({cur.unfilled.length} open fields)</div>
                <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-md border p-3 text-xs">{JSON.stringify(cur.doc, null, 2)}</pre>
              </div>
            )}
            {(analysis?.engineDisagreements?.length ?? 0) > 0 && (
              <div className="rounded-md border p-3 text-xs">
                <div className="mb-1 font-medium">Where the analyst read the CV differently from the checker (for you only)</div>
                <ul className="space-y-1">
                  {analysis!.engineDisagreements!.map((x, i) => (
                    <li key={`${x.id}-${i}`}><b>{x.kind === "disagree" ? `Disagrees with ${x.id}` : `Checker missed (${x.id})`}:</b> {x.note}{x.evidenceQuote ? <span className="text-muted-foreground"> — “{x.evidenceQuote}”</span> : null}</li>
                  ))}
                </ul>
              </div>
            )}
            {versions.length > 0 && (
              <div className="grid gap-3 rounded-md border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-medium">Versions for the top roles ({versions.length}) — approving delivers them with the main CV</div>
                  <Button asChild variant="outline" size="sm"><a href={`/api/admin/cv/${r.id}/variant`} target="_blank" rel="noreferrer">Main CV (PDF)</a></Button>
                </div>
                {versions.map((t) => {
                  const job = roleOf.get(t.jobId);
                  const score = versionScores.find((x) => x.jobId === t.jobId);
                  const main = cur?.doc;
                  return (
                    <div key={t.jobId} className="rounded-md border p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-sm font-medium">{job ? `${job.title} · ${job.company}` : t.jobId}{picks.get(t.jobId) ? <span className="ml-2 text-xs font-normal text-green-600">#{picks.get(t.jobId)!.rank} · {picks.get(t.jobId)!.fit}% fit</span> : null}</div>
                        <Button asChild variant="outline" size="sm"><a href={`/api/admin/cv/${r.id}/variant?job=${encodeURIComponent(t.jobId)}`} target="_blank" rel="noreferrer">Open PDF</a></Button>
                      </div>
                      {score && (
                        <div className={score.extractionVerified && score.criticalFormat.length === 0 && score.pages <= 2 && !score.unicodeDashDates ? "mt-1 text-green-600" : "mt-1 font-medium text-amber-600"}>
                          PDF checklist {score.score}/100 · extraction {score.extractionVerified ? "verified" : "not verified"} · pages {score.pages || "?"}{score.pages > 2 ? " (more than 2)" : ""} · critical format: {score.criticalFormat.join(", ") || "none"}{score.unicodeDashDates ? " · Unicode dash in dates" : ""}
                        </div>
                      )}
                      {main && t.headline !== main.headline && <p className="mt-2"><b>Headline:</b> <s className="text-muted-foreground">{main.headline}</s> → {t.headline}</p>}
                      {main && t.summary !== main.summary && <p className="mt-1"><b>Summary:</b> <s className="text-muted-foreground">{main.summary}</s> → {t.summary}</p>}
                      {t.skills.length > 0 && <p className="mt-1"><b>Skills (in this order):</b> {t.skills.join(", ")}</p>}
                      {t.bulletRewrites.map((b, i) => (
                        <p key={i} className="mt-1"><b>Role {b.role + 1}, bullet {b.bullet + 1}:</b> <s className="text-muted-foreground">{b.before}</s> → {b.text}</p>
                      ))}
                      {t.bulletOrder.length > 0 && <p className="mt-1 text-muted-foreground">Bullet order changed in role(s): {t.bulletOrder.map((o) => o.role + 1).join(", ")}</p>}
                    </div>
                  );
                })}
              </div>
            )}
            {(extra.jobText || extra.answers?.length || extra.submittedAt) && (
              <div className="rounded-md border p-3">
                <div className="mb-1 text-xs font-medium text-muted-foreground">
                  Customer details · rounds {extra.rounds ?? 0}{extra.submittedAt ? ` · sent ${extra.submittedAt.slice(0, 16).replace("T", " ")}` : ""}{extra.pending ? " · a re-run result is waiting below" : ""}
                </div>
                {extra.jobText && <pre className="max-h-40 overflow-auto whitespace-pre-wrap text-xs"><b>Job posting:</b>{"\n"}{extra.jobText}</pre>}
                {extra.answers?.map((a) => (
                  <p key={a.id} className="mt-1 text-xs"><b>{a.question}</b> {a.skipped ? `(${a.skipped === "unknown" ? "doesn't know" : "prefers not to say"})` : a.answer}</p>
                ))}
                {r.status === "DELIVERED_PAID" && extra.submittedAt && (
                  <form action={adminReviewCv} className="mt-2">
                    <input type="hidden" name="id" value={r.id} />
                    <Button type="submit" name="intent" value="rerun" size="sm">Re-run with the customer&apos;s details</Button>
                  </form>
                )}
              </div>
            )}
            {view.aiResult && (
              <form action={adminReviewCv} className="grid gap-2">
                <input type="hidden" name="id" value={r.id} />
                <label className="text-xs text-muted-foreground">Analysis JSON (edit, then Save)</label>
                <textarea name="json" defaultValue={JSON.stringify(view.aiResult, null, 2)} rows={18} className="w-full rounded-md border bg-background p-2 font-mono text-xs" />
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" name="intent" value="save" variant="outline" size="sm">Save edits</Button>
                  {canReview && <Button type="submit" name="intent" value="approve" size="sm">Approve and deliver</Button>}
                </div>
              </form>
            )}
            <form action={adminReviewCv} className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="id" value={r.id} />
              {r.deliveredAt && ["QUEUED_PAID", "ANALYZING_PAID", "REVIEW_PENDING_PAID"].includes(r.status) ? <Button type="submit" name="intent" value="discard_pending" variant="outline" size="sm">Discard the re-run (keep the delivered CV)</Button> : null}
              {canReview || r.status === "FAILED" ? <Button type="submit" name="intent" value="requeue" variant="outline" size="sm">Ask for a new analysis</Button> : null}
              {canReview && !r.deliveredAt && (
                <>
                  <input name="note" placeholder="Reason (internal)" className="rounded-md border bg-background px-2 py-1.5 text-sm" />
                  <Button type="submit" name="intent" value="reject" variant="destructive" size="sm">Reject and refund</Button>
                </>
              )}
              {!r.refundedAt && <Button type="submit" name="intent" value="refund" variant="destructive" size="sm">Refund in Stripe</Button>}
            </form>
          </CardContent>
        </Card>
      )}
      {(paidFlow || pack) && (
        <Card>
          <CardHeader><CardTitle>Market Match pack {pack ? `· ${pack.status}` : ""}</CardTitle></CardHeader>
          <CardContent className="grid gap-3 text-sm">
            <form action={adminPack} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="id" value={r.id} />
              <Button type="submit" name="intent" value="build" variant="outline" size="sm">{pack ? "Rebuild from live sources" : "Build pack"}</Button>
              {pack && <Button asChild variant="outline" size="sm"><a href={`/cv-review/pack/${pack.token}`} target="_blank" rel="noreferrer">Open page</a></Button>}
              <span className="text-xs text-muted-foreground">Verified {pack?.verifiedAt?.toISOString() ?? "–"} · {r.tier === 2 ? "paid level 2" : "level 1 (test build)"}</span>
            </form>
            {scout && (
              <p className="rounded-md border p-2 text-xs">
                Role scout · round {scout.round} · {scout.status === "wanted" ? (scout.nextAt ? `next search ${scout.nextAt.slice(0, 16).replace("T", " ")}` : "waiting for the scout") : "answered"} · added {scout.added} role(s)
                {scout.rejected && Object.keys(scout.rejected).length > 0 ? ` · turned down: ${Object.entries(scout.rejected).map(([k, n]) => `${k} ${n}`).join(", ")}` : ""}
                {scout.gaveUpAt ? ` · stopped on ${scout.gaveUpAt.slice(0, 10)} with fewer than 3 roles` : ""}
              </p>
            )}
            {pack?.sources ? <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-md border p-2 text-xs">{JSON.stringify(pack.sources, null, 1)}</pre> : null}
            {packJobs(pack).length === 0 && pack?.status === "READY" && <p className="font-medium text-red-500">No verified role. Do not deliver level 2: reject and refund, or rebuild.</p>}
            {packJobs(pack).length > 0 && packJobs(pack).length < 3 && <p className="font-medium text-amber-500">Fewer than 3 verified roles: decide whether to deliver and refund the difference by hand, or reject.</p>}
            <p className="text-xs text-muted-foreground">
              {selection.length > 0
                ? `The customer sees only the ${selection.length} roles the analysis selected (ranked, with its reason). The other ${Math.max(0, packJobs(pack).length - selection.length)} verified roles are the raw pool it chose from.`
                : "No analysis yet: until the analysis runs, this is the raw pool of verified roles. The customer page shows only the roles the analysis selects."}
            </p>
            <ul className="grid gap-2">
              {[...packJobs(pack)].sort((a, b) => (picks.get(a.id)?.rank ?? 999) - (picks.get(b.id)?.rank ?? 999)).map((j) => (
                <li key={j.id} className={`flex flex-wrap items-center justify-between gap-2 rounded-md border p-2 ${j.hidden ? "opacity-50" : ""}`}>
                  <span className="min-w-0">
                    <a href={j.url} target="_blank" rel="noreferrer" className="font-medium underline">{j.title}</a> · {j.company} · {j.location} · {j.countries === "worldwide" ? "worldwide" : j.countries.join(", ")}
                    <span className="block text-xs text-muted-foreground">{j.attribution.name} · verified {j.verifiedAt}</span>
                    {picks.get(j.id) ? (
                      <span className="mt-1 block text-xs"><span className="font-semibold text-green-600">Selected #{picks.get(j.id)!.rank} · {picks.get(j.id)!.fit}% fit</span> · {picks.get(j.id)!.why}</span>
                    ) : selection.length > 0 ? (
                      <span className="mt-1 block text-xs text-muted-foreground">Not selected (not shown to the customer)</span>
                    ) : null}
                  </span>
                  <form action={adminPack}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="jobId" value={j.id} />
                    <Button type="submit" name="intent" value="toggle" variant="outline" size="sm">{j.hidden ? "Show" : "Hide"}</Button>
                  </form>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader><CardTitle>Rule result</CardTitle></CardHeader>
        <CardContent><pre className="max-h-96 overflow-auto whitespace-pre-wrap text-xs">{JSON.stringify(r.ruleResult, null, 2)}</pre></CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Extracted text</CardTitle></CardHeader>
        <CardContent><pre className="max-h-[32rem] overflow-auto whitespace-pre-wrap text-xs">{r.extractedText ?? "(deleted)"}</pre></CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Events</CardTitle></CardHeader>
        <CardContent className="text-sm">
          {events.map((e) => <div key={e.id}>{e.createdAt.toISOString().slice(0, 19)} · {e.from ?? "–"} → {e.to}{e.note ? ` (${e.note})` : ""}</div>)}
        </CardContent>
      </Card>
    </>
  );
}
