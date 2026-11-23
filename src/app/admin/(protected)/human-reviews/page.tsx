import { appDb } from "@/lib/app/db";
import { PageHeader } from "@/components/admin/page-header";
import { SectionCard } from "@/components/admin/section-card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { plusCapacity } from "@/lib/app/plus";
import { answerHumanReview } from "../../human-review-actions";

export const dynamic = "force-dynamic";

/** Human review requests (spec 2026-11-18 §10–11): Pro+ monthly reviews and one-off credits. */
export default async function HumanReviewsAdmin() {
  const month = new Date().toISOString().slice(0, 7);
  const [open, done, plusThisMonth, capacity] = await Promise.all([
    appDb().humanReview.findMany({ where: { status: { in: ["REQUESTED", "IN_PROGRESS"] } }, orderBy: { createdAt: "asc" }, take: 50 }),
    appDb().humanReview.findMany({ where: { status: { in: ["DONE", "CANCELLED"] } }, orderBy: { doneAt: "desc" }, take: 20 }),
    appDb().humanReview.count({ where: { via: "PLUS", month, status: { not: "CANCELLED" } } }),
    plusCapacity(),
  ]);
  const accounts = await appDb().academyLearner.findMany({ where: { id: { in: [...new Set([...open, ...done].map((r) => r.accountId))] } }, select: { id: true, email: true, name: true } });
  const who = (id: string) => accounts.find((a) => a.id === id);
  const cvIds = open.map((r) => r.cvVersionId).filter((x): x is string => !!x);
  const cvs = cvIds.length ? await appDb().cvVersion.findMany({ where: { id: { in: cvIds } }, select: { id: true, label: true } }) : [];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Human reviews" description={`Pro+ reviews this month: ${plusThisMonth} / ${capacity} (capacity set in SOJI App → Switches). One-off credits are always accepted.`} />
      <SectionCard title={`Open (${open.length})`}>
        {open.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing waiting.</p>
        ) : (
          <ul className="grid gap-4">
            {open.map((r) => (
              <li key={r.id} className="rounded-xl border p-4">
                <p className="text-sm font-medium">
                  {r.kind} · {r.via} · {r.status} · {r.createdAt.toISOString().slice(0, 10)} · {who(r.accountId)?.name || who(r.accountId)?.email}
                </p>
                {r.cvVersionId && <p className="text-sm text-muted-foreground">CV: {cvs.find((v) => v.id === r.cvVersionId)?.label ?? r.cvVersionId} (open it in the account&apos;s CV list)</p>}
                {r.jobUrl && (
                  <p className="text-sm">
                    Job:{" "}
                    <a href={r.jobUrl} target="_blank" rel="noopener noreferrer" className="underline">
                      {r.jobUrl}
                    </a>
                  </p>
                )}
                {r.note && <p className="mt-1 text-sm whitespace-pre-wrap">{r.note}</p>}
                <form action={answerHumanReview} className="mt-3 grid gap-2">
                  <input type="hidden" name="id" value={r.id} />
                  <Textarea name="response" rows={6} defaultValue={r.response ?? ""} placeholder="Your review (the person sees this text)" />
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" name="status" value="DONE" size="sm">
                      Send review
                    </Button>
                    <Button type="submit" name="status" value="IN_PROGRESS" size="sm" variant="outline">
                      Mark in progress
                    </Button>
                    <Button type="submit" name="status" value="CANCELLED" size="sm" variant="ghost">
                      Cancel (credit back)
                    </Button>
                  </div>
                </form>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
      <SectionCard title="Recently closed">
        <ul className="grid gap-1 text-sm">
          {done.map((r) => (
            <li key={r.id}>
              {r.doneAt?.toISOString().slice(0, 10) ?? "—"} · {r.kind} · {r.via} · {r.status} · {who(r.accountId)?.email}
            </li>
          ))}
        </ul>
      </SectionCard>
    </div>
  );
}
