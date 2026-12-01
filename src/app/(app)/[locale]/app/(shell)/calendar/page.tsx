import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { CALENDAR_COPY } from "@/lib/app/copy-calendar";
import { type SeriesRow } from "@/components/app/calendar-board";
import { calendarItems, ensureCategories, loadReminders, seriesOf } from "@/lib/app/reminders/service";
import { todayIn } from "@/lib/app/reminders/engine";
import { monthGrid } from "@/lib/app/calendar";
import { absoluteUrl } from "@/lib/site";
import { CalendarLocked, CalendarScreen } from "@/components/app/v2/screens/calendar/calendar-screen";
import { SECONDARY_V2_COPY } from "@/lib/app/copy-secondary-v2";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: CALENDAR_COPY[appLocale((await params).locale)].title };
}

/** Reminders & calendar (spec ESPECIFICACAO_LEMBRETES_CALENDARIO_2026-11-12). Paid Pro edits; downgraded reads; others see a locked preview. */
export default async function CalendarPage({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  const c = CALENDAR_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return null;
  // APP-532 A: Agenda v2.
  if (!ent.can("reminders", "view")) return <CalendarLocked c={c} v={SECONDARY_V2_COPY[l].calendar} />;
  const tz = account.timezone || "Europe/Lisbon";
  const editable = ent.can("reminders", "edit");
  if (editable) await ensureCategories(account.id, l);
  const today = todayIn(tz, new Date());
  const grid = monthGrid(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1);
  const range: [string, string] = [grid[0]!.iso, grid[41]!.iso];
  const [items, categories, reminders, profile] = await Promise.all([
    calendarItems(account.id, tz, range[0], range[1], c.one, appPath(l)),
    appDb().proReminderCategory.findMany({ where: { accountId: account.id }, orderBy: { sort: "asc" }, select: { id: true, name: true, color: true } }),
    loadReminders(account.id),
    appDb().proProfile.findUnique({ where: { accountId: account.id }, select: { country: true } }),
  ]);
  const series: SeriesRow[] = reminders.map((r) => ({ id: r.id, title: r.title, notes: r.notes, categoryId: r.categoryId, ...seriesOf(r), leadDays: r.leadDays, email: r.email, sourceUrl: r.sourceUrl, templateKey: r.templateKey }));
  return (
    <CalendarScreen
      c={c}
      v={SECONDARY_V2_COPY[l].calendar}
      locale={l}
      today={today}
      initial={items}
      initialRange={range}
      categories={categories}
      series={series}
      country={profile?.country ?? null}
      readOnly={!editable}
      icsUrl={account.calendarToken ? absoluteUrl(`/api/calendar/${account.calendarToken}.ics`) : null}
    />
  );
}
