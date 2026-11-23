# Follow-up emails (confirmation + reminders)

What it does
- When someone applies, they get ONE email ~15 min later (applications by the same person in that window are bundled) with a tracked link to the partner platform (`/go/<token>`) and an "I've completed it" link.
- Up to 2 reminders, 3 days apart, only if they did not click or confirm. Every email has a "stop reminders" link.
- Language = the language of the page where they applied (EN / PT / ES).
- Only applications created AFTER this release are touched (`autoEmail = true`); older rows are never emailed.
- Admin: `/admin/emails` (mode Off / Dry run / On, Run now, queue, history, funnel).

Deploy checklist
1. Back up the database.
2. `npm install` (no new deps) and `npx prisma migrate deploy` — migration `20261006120000_application_followup` only ADDS nullable/defaulted columns and two tables.
3. Set env `CRON_SECRET` (long random string). Restart/rebuild.
4. Leave the mode on **Off** (default). In `/admin/emails` switch to **Dry run**, apply with a test and check History; then **On**.
5. Scheduler: Hostinger cron job, every 10 minutes:
   `curl -fsS -m 100 -H "x-cron-secret: $CRON_SECRET" https://hiring.sojistudio.com/api/cron/application-emails > /dev/null`
   (wrong/missing secret returns 404).

Limits and safety
- Max 20 emails per run, 2.5 s apart, failed addresses retried after 30 min (protects the SMTP hourly quota).
- Skips jobs that are inactive/expired, and repeats for the same person+job.
- HEAD requests to `/go/<token>` (link scanners) do not count as clicks.
- Privacy policy (EN/PT/ES) already mentions the emails and click tracking.
