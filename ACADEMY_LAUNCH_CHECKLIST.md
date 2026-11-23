# SOJI Academy: launch checklist

State on 2026-11-07: code deployed (the whole site went up together). Academy is OFF: every `/academy/*` route returns 404 in production, the legal text on `/privacy` and `/terms` already mentions it. Nothing below was run in production by Claude.

## A. Only the owner can do these
| # | Step | How / where | Why it blocks |
|---|---|---|---|
| 1 | Run the migration | `curl -H "x-cron-secret: $CRON_SECRET" https://hiring.sojistudio.com/api/cron/migrate` (idempotent, additive; response lists `applied` and `skipped`) | Academy tables do not exist until it runs |
| 2 | Review the draft content | `/admin/academy` → import draft (arrives UNPUBLISHED), read 12 modules x 3 languages and 108 questions (modules 9-12 are new: re-run the import, it only adds the missing ones), publish what is right | Nothing has been checked by a person; the exam grades on these answers |
| 3 | Legal review of `/academy/legal` | A lawyer (14-day withdrawal waiver on digital content, refunds, data, certificate disclaimer). Then set `academy_legal_approved` in admin settings | Buying stays closed to the public until it is set |
| 4 | Stripe sandbox test | Put the sandbox `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in the host env. Webhook endpoint `https://hiring.sojistudio.com/api/webhooks/stripe` must receive: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `charge.refunded`, `charge.dispute.created`. Buy with card 4242 4242 4242 4242, then refund | The flow was only simulated locally; the Stripe account connected here is a sandbox |
| 5 | Mail provider | `BREVO_API_KEY` (or working SMTP) plus SPF/DKIM/DMARC for the sending domain. SMTP at Hostinger rate-limited before (`451 hostinger_out_ratelimit`) | Verification, receipt, voucher and reset e-mails |
| 6 | Schedule the reminder job | Hostinger cron: daily `GET /api/cron/academy-reminders` with the same secret header | 3-day "come back" reminders |
| 7 | Prices and dates | Admin settings: `academy_price_cents` (3900), `academy_launch_price_cents` (2900), `academy_launch_price_until` (real end date, no fake urgency) | Sales page and checkout read them |
| 8 | VAT and invoices | Accountant: VAT on digital courses (EU OSS), invoice per sale | Legal duty before the first sale |
| 9 | Voucher cost | Run 3 real CV reviews at voucher level 2 and note the time/cost in the CV agent. If above about 3 EUR, set `academy_voucher_level` to 1 | Market Match has no per-call paid API in the app; the cost sits in the agent |
| 10 | Switch on | `academy_enabled` in admin settings, last | Opens the menu link, popup, sales page |

## B. Done and verified
Own study area, stepper, sticky Continue bar, outline sidebar/sheet, one-question quiz, completion notices, arrow keys, scroll resume, time left. Contrast measured (AA on every text pair; lowest 5.0:1 light, 6.6:1 dark). `tsc`, eslint, 419 tests.

## C. Nice to have later
150+ questions per language (84 now; the exam already draws 30 of 84 and a second attempt avoids seen ones), screen reader pass, touch test of the outline sheet on a real phone.
