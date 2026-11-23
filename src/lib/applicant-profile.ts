export type EmailState = "sent" | "pending" | "skipped" | "off";

export type ApplicantInfo = {
  /** Follow-up email automation for this application. */
  email: {
    state: EmailState;
    sentAt: string | null;
    skipReason: string | null;
    reminders: number;
    lastReminderAt: string | null;
    clickedAt: string | null;
    completedAt: string | null;
    optOut: boolean;
    locale: string;
  };
  newsletter: "active" | "unsubscribed" | "none";
  cv: { latestId: string; count: number; latestStatus: string; score: number | null; paid: boolean } | null;
};

export function emailState(a: { autoEmail: boolean; emailSentAt: Date | null; emailSkipReason: string | null }): EmailState {
  if (a.emailSentAt) return "sent";
  if (a.emailSkipReason) return "skipped";
  return a.autoEmail ? "pending" : "off";
}

export function newsletterState(sub: { unsubscribedAt: Date | null } | undefined): ApplicantInfo["newsletter"] {
  if (!sub) return "none";
  return sub.unsubscribedAt ? "unsubscribed" : "active";
}
