# Admin design system (`/admin` only)

Never applies to the public site. Tokens live in `src/app/admin/admin.css`; shared pieces in `src/components/admin/`.

## Tokens
- Neutral shadcn palette (`--background`, `--card`, `--muted`, `--border`, `--primary`…), light and `.dark`.
- Status colours (added 2026-11-06): `--success`, `--warning`, `--info`, plus `--destructive`. Use as `bg-success/10 text-success`. Never colour alone: always text beside it.
- Chart colours `--chart-1..5`.

## Components
| Component | File | Use |
|---|---|---|
| `KpiCard` | `kpi-card.tsx` | Every headline number: label (+ ⓘ), value `text-3xl tabular-nums`, optional footer/progress |
| `SectionCard` | `section-card.tsx` | Card with title, ⓘ, description, action slot |
| `InfoPopover` | `info-popover.tsx` | ⓘ that explains a metric in plain words |
| `StatusPill` | `status-pill.tsx` | Small status label, tones `neutral/info/success/warning/danger` |
| `PeriodSwitch` | `period-switch.tsx` | 7 / 28 / 90 days via `?days=`; `parsePeriod()` on the server |
| `PageHeader` | `page-header.tsx` | Title, description, actions |
| `ResponsiveTable` | `responsive-table.tsx` | Read-only lists; cards on mobile (grid `minmax(0,1fr)`) |
| `DataTable` and the Jobs / Blog / Applications tables | unchanged | Owner's table rules, see below |

## Patterns
- **One period per page**, in the header. If a source cannot follow it (Clarity: 3 days), say so in a source badge.
- **Source badge** on each block: where the number comes from and for how long (`Own counter · 28 days`, `Database`, `Microsoft Clarity · last 3 days`).
- **Sidebar groups:** Hiring (Jobs, Applications, Emails) · Audience (Blog, Newsletter, CV Review) · Insights (Analytics, Experiments).
- **Tabs by section** use `?tab=` links (server-rendered), with a `title` hint. Old tab names stay mapped (CV Review: `LEGACY_TAB`).
- **Person view:** side panel from Applications (`applicant-sheet.tsx`) shows application, follow-up email, newsletter and CV Review; links to `/admin/cv/<id>`.

## Table rules (owner's, do not change)
Search + filters + total count; sortable headers; checkbox selection with bulk actions and confirmation; row actions; status pills; pagination with page size; clear filters; Applications also has date range and select-all-filtered; mobile cards; empty text.

## Checks done 2026-11-06
No horizontal overflow at 375, 768 and desktop on: dashboard, jobs, applications, emails, blog, newsletter (all tabs), analytics, CV Review (all areas), CV data, experiments. Fixed: Analytics cards and `ResponsiveTable` mobile grid.
Not checked: keyboard-only walk, screen reader, contrast measurements, dark-mode pass on every page.

## Open
- Clarity is capped at 3 days by its API.
- Newsletter mode (`NEWSLETTER_MODE`) is still a host variable; making it editable is a functional change.
- Legal basis per data item on `/admin/cv/data` is intentionally blank: needs a lawyer.
