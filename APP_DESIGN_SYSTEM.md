# SOJI App design system (`/[locale]/app` only)

**Status:** v2, the only App UI since APP-539 (01/12/2026). The v1 system described here until then (shadcn dashboard,
`CardShell`, `KpiTile`, `LockedPreview`) is gone from the App; `card-shell.tsx` survives only for the public support pages.
See git history before APP-539 if you need the old text.

**This file is the overview.** The rules, every component with its props, the patterns and the delivery checklist live
in **[`docs/design-system/SOJI_APP_UI.md`](docs/design-system/SOJI_APP_UI.md)** (Portuguese, mandatory for any App work,
kept in sync with the code by tests). When the two disagree, `SOJI_APP_UI.md` and the code win; fix this file.

Never applies to the public site or `/admin`. Plan and decisions: `Candidaturas em Bulk/Estrategia Social/soji-app/`
(`PLANO_REDESIGN_UX_UI.md` §4 is the source of the values, `DECISIONS.md` the later calls).

## 1. Where things live

| What | Where |
|---|---|
| Tokens and all App styles | `src/app/(app)/app-v2.css`, scoped to `.soji-app[data-ui="v2"]` (the App root layout always sets it) |
| Tailwind entry + shadcn tokens still read by shared site/support pieces | `src/app/(app)/app.css` (imports `app-v2.css`) |
| Primitives | `src/components/app/v2/ui/` |
| Hooks (undo, URL layers, count-up, delayed flag, focus return, navigation) | `src/components/app/v2/hooks/` |
| Shell (sidebar, bottom bar, +, top bar, bell, ⌘K) | `src/components/app/v2/shell/` |
| Screens | `src/components/app/v2/screens/<area>/` |
| Formats (dates, money, hours) | `src/lib/app/format.ts` |
| Live catalogue | `/app/kit` (development only; 404 in production) |
| Library guard | `src/lib/app/v2-library-guard.test.ts` (+ `v2-docs-tokens`, `v2-contrast`, `v2-no-small-text`, `v2-no-raw-motion`, `v2-no-window-confirm`) |

## 2. Principles (detail: SOJI_APP_UI.md §1)

1. **One frame.** The page is the background; sections are a title plus space. Only `List` (clickable rows) and `Panel`
   (reading block) draw a frame, never one inside the other. No cards in cards, no header strips.
2. **One primary per view.** One filled indigo button; the rest is secondary, ghost, link or the ⋯ menu.
3. **Undo instead of confirm.** Delete or change state at once and show a toast with Desfazer (`useUndoable`). Only
   three losses use an `AlertDialog`: deleting a whole CV, deleting the account, cancelling the subscription.
4. **Mobile first.** Designed at 390 px; the sidebar layout starts at 900 px (container queries on the App container).
5. **Complete states.** Hover, pressed, visible focus, disabled with a visible reason (never `opacity: .5`), loading.
6. **Colour means something.** Indigo marks only the main action, the active item, links and the main chart series.
   Green/amber/red are for states and values, always with text. No decorative gradients or glows.
7. **Subtle, functional motion.** Only `transform` and `opacity`, always through the duration/easing tokens; reduced
   motion stops everything (except spinners, which are information).
8. **Accessible by default.** WCAG 2.2 AA: text ≥ 4.5:1, control borders ≥ 3:1, full keyboard, accessible name =
   visible text, 44 px touch targets on phones (24 px on desktop).

## 3. Foundations (values: `app-v2.css`; tables: SOJI_APP_UI.md §3–4)

- **Colour tokens**, light and dark: `--v2-bg`, `--v2-surface`, `--v2-surface-2/-3`, `--v2-surface-raised` (layers),
  `--v2-border`, `--v2-border-strong`, `--v2-border-control`, `--v2-fg`, `--v2-fg-2`, `--v2-fg-3`, `--v2-brand` (+ `-btn`,
  `-btn-hover`, `-btn-press`, `-soft`, `-text`), `--v2-success`/`-warn`/`-danger` (+ `-soft`), `--v2-scrim`.
  Application statuses have their own colours (`--v2-st-*`), always next to a label.
- **Shape and elevation:** radii `--v2-r-*` (14 List/Panel, 10 buttons/inputs, 18–20 dialogs and sheets, pill for
  chips). Shadows only on layers (`--v2-shadow-pop` menus/dialogs/sheets, `--v2-shadow-lift` drag and the + button);
  static surfaces never have a shadow.
- **Type:** Inter via `next/font`, tabular numbers (`.num`). Roles as classes: `v2-display` 28/34, `v2-title` 22/28,
  `v2-heading` 16/22, `v2-body` 15/22, `v2-label` 14/20, `v2-meta` 13/18, `v2-caption` 12/16 (the absolute minimum;
  a test fails below 12 px). Inputs are 16 px on phones. Titles use `text-wrap: balance`.
- **Space:** scale `--v2-s1` … `--v2-s12` (4–48 px). Page padding 20/16 on phones (120 px at the bottom for the bar and +),
  8/32/64 with `max-width: 1120px` on desktop. Every grid column is `minmax(0, …)`.
- **Motion:** `--v2-dur-instant` 80 ms, `-quick` 150, `-base` 220, `-slow` 320, `--v2-ease-out` / `--v2-ease-in`.
  Lists rise with a 30 ms stagger (max 8), numbers count only when they change, skeletons only after 300 ms.
- **Layers** (`--v2-z-*`): `Sheet` (right 560 px on desktop, full screen from below on phones), `Dialog` (460/860 px,
  bottom sheet on phones), `Menu`, `CommandDialog`, toasts (one `Toaster`, `v2/ui/toast`). Esc and the scrim close;
  focus goes to the title and back to the trigger; the URL reflects the open object (`?job=`, `?app=`…).
- **Icons and formats:** Lucide only (1.75 stroke, 18 px), `aria-hidden` next to text, no emoji in the UI. Dates,
  money (`useGrouping: 'always'`) and hours only through `format.ts`, in the App locale.
- **Empty states:** `EmptyState` = illustration + heading + one sentence + at most one primary (and a quiet one).

## 4. Components (one line each; API and rules: SOJI_APP_UI.md §5)

Actions `Button` · page header `PageHeader`, `BackLink` · structure `Section`, `List`, `Panel`, `Row` (stretched-title
pattern: the row is a `div`, the title is the real link/button), `RowIcon`, `RowControl`, `RowGroup`, `StatStrip`,
`BarChart`, `ProgressRing`, `Chip`, `EligibilityIcon`, `FitScore`, `CountFilters`, `Banner` · controls `Segmented`,
`PageTabs`, `Field`, `Input`, `Textarea`, `Select` (native on phones, never `<select>` in screens), `Combobox`,
`Checkbox`, `Switch`, `FileDrop`, `ChoiceList` · layers `Sheet`, `Dialog`, `AlertDialog`, `Menu`, `CommandDialog`,
`toast` · empty and loading `EmptyState`, `Illustration`, `Skeleton`, `RowSkeleton`, `PageSkeleton` · other `Tip`,
`FloatingBar`, `CelebrationLayer` + `playCelebration`. A new component goes in `v2/ui/` only when none fits, with a kit demo, a section in
SOJI_APP_UI.md, tests and the Lead Designer's review (SOJI_APP_UI.md §8).

## 5. Navigation (PLANO_REDESIGN_UX_UI.md §5)

Five destinations: **Hoje** `/app`, **Vagas** `/app/jobs`, **Candidaturas** `/app/applications`, **Dinheiro**
`/app/finance` (Resumo · Movimentos · Plataformas; Ferramentas menu with the tax vault, annual report, calculator and
ways to get paid), **Perfil** `/app/profile`. Avatar menu: Academy, Plano, Definições, Ajuda, Tema, Sair. Desktop:
232 px sidebar with Registar, the destinations, the plan note and the person. Phones: bottom bar with the five, the
floating + and a top bar. Old routes (`/platforms`, `/work`, `/cv`, `/cv-check`, `/matches`, `/prepare`, `/preview`)
redirect and keep their query (SOJI_APP_UI.md §7.8).

## 6. Rules that are enforced

- Screens import only from the library (`v2/ui`, `v2/hooks`), never from `src/components/ui/*` (shadcn) or App code
  outside `v2/`; no literal colours, palette classes, arbitrary font sizes, `<select>`, `window.confirm`, `CardShell`
  or `LockedPreview`. The guard test lists any temporary exception with the ticket that removes it.
- Every delivery: library only, one primary, one frame, undo; empty/loading/error states; texts in EN/PT/ES;
  `npx tsc --noEmit`, `npm run lint`, `npm test`; the screenshot bank (`scripts/ux/shots.mjs`, 6 variants) with
  0 horizontal overflow, 0 text under 12 px, 0 axe serious/critical; SOJI_APP_UI.md updated in the same commit;
  Lead Designer review (SOJI_APP_UI.md §11).

## 7. History

- 2026-11-10: v1 decided (monochrome shadcn dashboard, CardShell/KpiTile). Built through November.
- 2026-11-26: v2 plan and library made mandatory (APP-500…541), behind the `app_v2` switch.
- 2026-12-01: APP-539 removed the v1 screens, components and the switch. Rolling back after it ships means
  redeploying the previous build; there is no switch to turn off.
