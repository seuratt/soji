import { appDb } from "@/lib/app/db";
import { getEntitlement } from "@/lib/app/entitlements";
import { appLocale, appPath } from "@/lib/app/copy";
import { CALENDAR_COPY } from "@/lib/app/copy-calendar";
import { calendarItems } from "@/lib/app/reminders/service";
import { addDays, todayIn, zonedToUtc } from "@/lib/app/reminders/engine";
import { absoluteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

/** iCalendar text escaping (RFC 5545 §3.3.11) and 75-octet line folding. */
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
function fold(line: string) {
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > 73) {
      out.push(cur);
      cur = " " + ch;
    } else cur += ch;
  }
  out.push(cur);
  return out.join("\r\n");
}
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/**
 * Private read-only calendar feed (spec ESPECIFICACAO_LEMBRETES_CALENDARIO_2026-11-12): /api/calendar/<token>.ics. The token is
 * the only key (revocable in the app); paid Pro only. Covers 60 days back and 400 days ahead.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const token = (await params).token.replace(/\.ics$/, "");
  if (!/^[a-f0-9]{48}$/.test(token)) return new Response("Not found", { status: 404 });
  const acc = await appDb().academyLearner.findUnique({ where: { calendarToken: token } });
  if (!acc || acc.deletedAt || !getEntitlement(acc, new Date()).can("reminders", "view")) return new Response("Not found", { status: 404 });
  const tz = acc.timezone || "Europe/Lisbon";
  const l = appLocale(acc.locale);
  const c = CALENDAR_COPY[l];
  const today = todayIn(tz, new Date());
  const items = await calendarItems(acc.id, tz, addDays(today, -60), addDays(today, 400), c.one, absoluteUrl(appPath(l)));
  const now = stamp(new Date());
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SOJI//SOJI Pro calendar//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", `X-WR-CALNAME:${esc(`SOJI · ${c.title}`)}`, "X-PUBLISHED-TTL:PT1H"];
  for (const it of items) {
    if (it.status === "SKIPPED") continue;
    lines.push("BEGIN:VEVENT", `UID:${it.id.replace(/[^a-zA-Z0-9:-]/g, "")}@hiring.sojistudio.com`, `DTSTAMP:${now}`);
    if (it.time) {
      const start = zonedToUtc(it.date, it.time, tz);
      lines.push(`DTSTART:${stamp(start)}`, `DTEND:${stamp(new Date(start.getTime() + 30 * 60_000))}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${it.date.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${addDays(it.date, 1).replace(/-/g, "")}`);
    }
    lines.push(`SUMMARY:${esc((it.status === "DONE" ? "✓ " : "") + it.title)}`);
    if (it.sub) lines.push(`DESCRIPTION:${esc(it.sub)}`);
    lines.push(`URL:${it.href ?? absoluteUrl(appPath(l, "/calendar"))}`, "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return new Response(lines.map(fold).join("\r\n") + "\r\n", {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, max-age=900", "Content-Disposition": 'inline; filename="soji.ics"', "X-Robots-Tag": "noindex" },
  });
}
