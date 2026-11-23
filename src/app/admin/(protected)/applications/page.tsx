import { prisma } from "@/lib/prisma";
import { emailState, newsletterState } from "@/lib/applicant-profile";
import { ApplicationsStats } from "./applications-stats";
import { ApplicationsBoard, type AppRow } from "./applications-board";

export default async function AdminApplicationsPage() {
  // Only the columns the board shows. Never the resume file (`resumeData`, a LongBlob per application) nor every translation of the job:
  // loading those for every application made this page fail once there were enough of them.
  const applications = await prisma.jobApplication.findMany({
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      linkedin: true,
      status: true,
      createdAt: true,
      jobId: true,
      autoEmail: true,
      locale: true,
      emailSentAt: true,
      emailSkipReason: true,
      reminderCount: true,
      lastReminderAt: true,
      clickedAt: true,
      completedAt: true,
      remindersOptOut: true,
      job: { select: { slug: true, translations: { where: { locale: "en" }, select: { title: true } } } },
    },
    orderBy: { createdAt: "desc" },
  });

  // Cross-reference by email (lowercased): newsletter membership and CV Review. Never the CV file or text.
  const emails = [...new Set(applications.map((a) => a.email.toLowerCase()))];
  const [subs, reviews] = await Promise.all([
    prisma.newsletterSubscriber
      .findMany({ where: { email: { in: emails } }, select: { email: true, unsubscribedAt: true } })
      .catch(() => []),
    prisma.cvReview
      .findMany({
        where: { email: { in: emails } },
        select: { id: true, email: true, status: true, score: true, paidAt: true, createdAt: true },
        orderBy: { createdAt: "desc" },
      })
      .catch(() => []),
  ]);
  const subByEmail = new Map(subs.map((s) => [s.email.toLowerCase(), s]));
  const reviewsByEmail = new Map<string, typeof reviews>();
  for (const r of reviews) {
    const k = r.email.toLowerCase();
    reviewsByEmail.set(k, [...(reviewsByEmail.get(k) ?? []), r]);
  }

  const rows: AppRow[] = applications.map((app) => ({
    id: app.id,
    firstName: app.firstName,
    lastName: app.lastName,
    email: app.email,
    linkedin: app.linkedin,
    status: app.status,
    createdAt: app.createdAt.toISOString(),
    jobId: app.jobId,
    jobTitle: app.job.translations[0]?.title ?? app.job.slug,
    info: {
      email: {
        state: emailState(app),
        sentAt: app.emailSentAt?.toISOString() ?? null,
        skipReason: app.emailSkipReason,
        reminders: app.reminderCount,
        lastReminderAt: app.lastReminderAt?.toISOString() ?? null,
        clickedAt: app.clickedAt?.toISOString() ?? null,
        completedAt: app.completedAt?.toISOString() ?? null,
        optOut: app.remindersOptOut,
        locale: app.locale,
      },
      newsletter: newsletterState(subByEmail.get(app.email.toLowerCase())),
      cv: (() => {
        const list = reviewsByEmail.get(app.email.toLowerCase());
        if (!list?.length) return null;
        return {
          latestId: list[0].id,
          count: list.length,
          latestStatus: list[0].status,
          score: list[0].score,
          paid: list.some((r) => r.paidAt),
        };
      })(),
    },
  }));

  const jobsMap = new Map<string, string>();
  for (const row of rows) jobsMap.set(row.jobId, row.jobTitle);
  const jobs = [...jobsMap.entries()].map(([id, title]) => ({ id, title }));

  return (
    <div className="space-y-4">
      <ApplicationsStats rows={rows} />
      <ApplicationsBoard applications={rows} jobs={jobs} />
    </div>
  );
}
