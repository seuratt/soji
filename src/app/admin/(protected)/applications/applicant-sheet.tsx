"use client";

import { Download, ExternalLink } from "lucide-react";
import { StatusPill, type Tone } from "@/components/admin/status-pill";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { ApplicantInfo } from "@/lib/applicant-profile";

export const EMAIL_PILL: Record<ApplicantInfo["email"]["state"], { tone: Tone; label: string }> = {
  sent: { tone: "success", label: "Sent" },
  pending: { tone: "warning", label: "Queued" },
  skipped: { tone: "neutral", label: "Skipped" },
  off: { tone: "neutral", label: "Off" },
};
export const NEWSLETTER_PILL: Record<ApplicantInfo["newsletter"], { tone: Tone; label: string }> = {
  active: { tone: "success", label: "Subscribed" },
  unsubscribed: { tone: "warning", label: "Unsubscribed" },
  none: { tone: "neutral", label: "No" },
};

export function cvPill(cv: ApplicantInfo["cv"]): { tone: Tone; label: string } {
  if (!cv) return { tone: "neutral", label: "No" };
  return cv.paid ? { tone: "success", label: "Paid" } : { tone: "info", label: "Free" };
}

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right break-words">{children}</dd>
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-1 rounded-lg border p-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      <dl className="divide-y">{children}</dl>
    </section>
  );
}

export type SheetApp = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  linkedin: string;
  status: string;
  createdAt: string;
  jobTitle: string;
  info: ApplicantInfo;
};

export function ApplicantSheet({
  app,
  onOpenChange,
  linkedinHref,
}: {
  app: SheetApp | null;
  onOpenChange: (open: boolean) => void;
  linkedinHref: (v: string) => string;
}) {
  const e = app?.info.email;
  return (
    <Sheet open={!!app} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-md">
        {app && e && (
          <>
            <SheetHeader>
              <SheetTitle>
                {app.firstName} {app.lastName}
              </SheetTitle>
              <SheetDescription className="break-all">{app.email}</SheetDescription>
            </SheetHeader>
            <div className="space-y-4 px-4 pb-6">
              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm" variant="outline">
                  <a href={`/admin/applications/${app.id}/resume`} target="_blank" rel="noopener noreferrer">
                    <Download /> Download CV
                  </a>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <a href={linkedinHref(app.linkedin)} target="_blank" rel="noopener noreferrer">
                    <ExternalLink /> LinkedIn
                  </a>
                </Button>
              </div>

              <Block title="Application">
                <Row label="Job">{app.jobTitle}</Row>
                <Row label="Applied">{fmt(app.createdAt)}</Row>
                <Row label="Status">{app.status}</Row>
              </Block>

              <Block title="Follow-up email">
                <Row label="State">
                  <StatusPill tone={EMAIL_PILL[e.state].tone}>{EMAIL_PILL[e.state].label}</StatusPill>
                </Row>
                {e.state === "sent" && <Row label="Sent">{fmt(e.sentAt)}</Row>}
                {e.skipReason && <Row label="Skipped because">{e.skipReason}</Row>}
                <Row label="Language">{e.locale.toUpperCase()}</Row>
                <Row label="Reminders">
                  {e.reminders}
                  {e.lastReminderAt ? ` (last ${fmt(e.lastReminderAt)})` : ""}
                </Row>
                <Row label="Clicked the link">{fmt(e.clickedAt)}</Row>
                <Row label="Completed">{fmt(e.completedAt)}</Row>
                {e.optOut && <Row label="Reminders">Opted out</Row>}
              </Block>

              <Block title="Newsletter">
                <Row label="Membership">
                  <StatusPill tone={NEWSLETTER_PILL[app.info.newsletter].tone}>
                    {NEWSLETTER_PILL[app.info.newsletter].label}
                  </StatusPill>
                </Row>
              </Block>

              <Block title="CV Review">
                <Row label="Used">
                  <StatusPill tone={cvPill(app.info.cv).tone}>{cvPill(app.info.cv).label}</StatusPill>
                </Row>
                {app.info.cv && (
                  <>
                    <Row label="Reviews">{app.info.cv.count}</Row>
                    <Row label="Latest status">{app.info.cv.latestStatus}</Row>
                    <Row label="Latest score">{app.info.cv.score ?? "—"}</Row>
                    <Row label="Details">
                      <a className="underline underline-offset-4" href={`/admin/cv/${app.info.cv.latestId}`}>
                        Open CV review
                      </a>
                    </Row>
                  </>
                )}
              </Block>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
