import { appDb } from "@/lib/app/db";
import { CalendarDays } from "lucide-react";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { CALENDAR_COPY } from "@/lib/app/copy-calendar";
import { CalendarBoard, type SeriesRow } from "@/components/app/calendar-board";
import { LockedPreview } from "@/components/app/states";
import { calendarItems, ensureCategories, loadReminders, seriesOf } from "@/lib/app/reminders/service";
import { todayIn } from "@/lib/app/reminders/engine";
import { monthGrid } from "@/lib/app/calendar";
import { absoluteUrl } from "@/lib/site";
import { CalendarLocked, CalendarScreen } from "@/components/app/v2/screens/calendar/calendar-screen";
import { SECONDARY_V2_COPY } from "@/lib/app/copy-secondary-v2";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { pageReady } from "@/lib/app/v2-screens";
import { toSearchParams, type SearchInput } from "@/lib/app/v2-redirects";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: CALENDAR_COPY[appLocale((await params).locale)].title };
}

/** Reminders & calendar (spec ESPECIFICACAO_LEMBRETES_CALENDARIO_2026-11-12). Paid Pro edits; downgraded reads; others see a locked preview. */
export default async function CalendarPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SearchInput> }) {
  const l = appLocale((await params).locale);
  const c = CALENDAR_COPY[l];
  const { account, ent } = await currentAccess();
  if (!account) return null;
  // APP-532 A: Agenda v2 (V2_PAGES.calendar; development: `?v2ready=calendar`). Same data and actions as v1.
  const v2 = (await currentUiVersion()) === "v2" && pageReady("calendar", toSearchParams(await searchParams));
  if (v2 && !ent.can("reminders", "view")) return <CalendarLocked c={c} v={SECONDARY_V2_COPY[l].calendar} />;
  if (!ent.can("reminders", "view")) {
    return (
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
          <p className="text-muted-foreground">{c.intro}</p>
        </div>
        <LockedPreview title={c.locked.title} body={c.locked.body} cta={c.locked.cta} href={appPath(l, "/billing")}>
          <ul className="grid gap-3 sm:grid-cols-3">
            {[c.one.payment, c.one.interview, c.one.match].map((t) => (
              <li key={t} className="flex items-center gap-3 rounded-xl border bg-card p-4">
                <CalendarDays className="size-5 text-muted-foreground" />
                {t}
              </li>
            ))}
          </ul>
        </LockedPreview>
      </div>
    );
  }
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
  if (v2) {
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
  return (
    <CalendarBoard
      c={c}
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
