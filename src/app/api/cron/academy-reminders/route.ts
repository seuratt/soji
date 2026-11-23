import { appDb } from "@/lib/app/db";
import { NextResponse } from "next/server";
import { cronSecretOk } from "@/lib/cron-auth";
import { absoluteUrl } from "@/lib/site";
import { getAcademySettings } from "@/lib/academy/settings";
import { academyLocale, academyPath, fill } from "@/lib/academy/locale";
import { AUTH_COPY } from "@/lib/academy/copy-auth";
import { sendAcademyMail } from "@/lib/academy/mail";
import { getCourse } from "@/lib/academy/content";

export const dynamic = "force-dynamic";
const DAY = 86_400_000;
const BATCH = 40;

/**
 * The single reminder: a learner with a confirmed e-mail who created an account 3 to 14 days ago and has not done the first step yet.
 * Sent once (`reminderSentAt`), never again. Protected by the same secret as the other cron routes. Does nothing while the Academy is off.
 */
async function handle(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!cronSecretOk(req.headers.get("x-cron-secret"), secret)) return new NextResponse(null, { status: 404 });
  if (!(await getAcademySettings()).enabled) return NextResponse.json({ ok: true, sent: 0, note: "academy off" });
  const now = Date.now();
  const due = await appDb().academyLearner.findMany({
    where: { deletedAt: null, emailVerifiedAt: { not: null }, reminderSentAt: null, createdAt: { lte: new Date(now - 3 * DAY), gte: new Date(now - 14 * DAY) }, stepProgress: { none: {} } },
    take: BATCH,
  });
  let sent = 0;
  for (const l of due) {
    const loc = academyLocale(l.locale);
    const first = (await getCourse(loc)).find((m) => m.free) ?? (await getCourse(loc))[0];
    const url = absoluteUrl(academyPath(loc, first ? `/academy/m/${first.slug}/1` : "/academy"));
    const c = AUTH_COPY[loc].mail;
    // Mark first: if the send fails we do not retry forever (one reminder at most).
    await appDb().academyLearner.update({ where: { id: l.id }, data: { reminderSentAt: new Date() } });
    try {
      await sendAcademyMail({ to: l.email, subject: c.reminderSubject, text: fill(c.reminderBody, { name: l.name.split(" ")[0] || l.name, url }) });
      sent++;
    } catch (e) {
      console.error("academy reminder failed", e instanceof Error ? e.message : e);
    }
  }
  return NextResponse.json({ ok: true, due: due.length, sent });
}
export const GET = handle;
export const POST = handle;
