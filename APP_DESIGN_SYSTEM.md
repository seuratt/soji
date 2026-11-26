> **Substituído.** Para todo o trabalho novo na SOJI App usar `docs/design-system/SOJI_APP_UI.md` (biblioteca v2, obrigatória desde 26/11/2026). Este documento descreve o v1 e fica só como histórico até o v1 ser removido (APP-539).

# SOJI App design system (`/[locale]/app` only)

Status: decided 2026-11-10 with Pedro, nothing built. Product spec: `Candidaturas em Bulk/Estrategia Social/ESPECIFICACAO_SOJI_APP_SUBSCRICAO_2026-11-10.md`.
Visual references (owner's choice): shadcnuikit.com dashboards — default, project-management/reports, sales, hr, crm, website-analytics, ai-analytics, file-manager, finance.

Never applies to the public site. Builds on the admin system (`ADMIN_DESIGN_SYSTEM.md`, `src/app/admin/admin.css`, `src/components/ui/*`): same shadcn neutral tokens, same components where possible. App-specific pieces go in `src/components/app/`.

## 1. Direction

Monochrome shadcn dashboard: light grey page, white cards with 1 px border, black/near-black for structure, colour only for meaning. SOJI identity = **indigo as the single accent** (primary CTA, focus ring, active nav item, links, main chart series). No emojis in UI chrome: lucide icons only (an emoji is allowed in a celebration toast, e.g. offer received).

Mode: Operate. Precision and restraint over expression.

## 2. Tokens

Scope class `.soji-app` on the app layout root (like `admin.css`). Theme via `next-themes`, `attribute="class"`, default `system`, toggle in the top bar, choice stored.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--background` | `#f5f5f5` | `#0a0a0a` | Page |
| `--card` | `#ffffff` | `#141414` | Card body |
| `--card-header` (new) | `#fafafa` | `#1a1a1a` | Card header band (title row) |
| `--muted` | `#f4f4f5` | `#1f1f1f` | Inset rows, segmented control track |
| `--border` | `#e5e5e5` | `#262626` | 1 px borders |
| `--foreground` | `#0a0a0a` | `#fafafa` | Text, primary numbers |
| `--muted-foreground` | `#737373` | `#a3a3a3` | Labels, captions (must reach 4.5:1 on card) |
| `--primary` | `#171717` | `#fafafa` | Neutral solid buttons (Export, selected day) |
| `--accent-brand` (new) | `#2f5fe0` | `#6366f1` | SOJI accent; same values as site `--color-accent` |
| `--accent-brand-button` | `#2f5fe0` | `#5457e5` | Filled CTA with white text (AA) |
| `--accent-brand-soft` | `#e7edfc` | `rgba(99,102,241,.16)` | Active nav item bg, selected row |
| `--ring` | = accent-brand | = accent-brand | Focus outline 2 px, offset 2 |
| `--success / --warning / --info / --destructive` | admin values | admin values | Status only, always with text |
| `--chart-1` | accent-brand | accent-brand | Current/main series |
| `--chart-2..5` | `#171717 #525252 #a3a3a3 #d4d4d4` | `#fafafa #a3a3a3 #525252 #303030` | Other series |

Radius: card `12px`, inner blocks/inputs/buttons `8px`, pills `999px`. Shadow: none on cards (border only); `shadow-sm` only on popovers, sheets, dialogs.

Typography: **Inter** (as admin, `next/font`), `font-feature-settings: "tnum"` on every number (`tabular-nums`). Scale: page title 24/32 semibold · card title 14/20 semibold · KPI value 32/40 semibold (mobile 28) · body 14/20 · caption 12/16 · input text 16 on mobile (no iOS zoom).

Spacing: 4 px base. Page padding 24 (mobile 16). Grid gap 16 (mobile 12). Card header 16×20, card body 20. Comfortable density: table rows 56–64 px.

## 3. Layout shell

- **Desktop ≥ 1024:** sidebar 256 px (collapsible to icons, button in top bar) + top bar 64 px + content max-width 1440.
- **Top bar:** collapse button · ⌘K search · (spacer) · notifications bell (dot when unread) · theme toggle · avatar menu (Profile, Plan, Settings, Log out). No theme customiser.
- **Sidebar groups (flat, no collapsible sub-menus):**
  - Início
  - Procurar: Market Match · Vagas · Candidaturas
  - Perfil: Perfil · CVs · CV check
  - Aprender: Academy
  - Dinheiro: Calculadora · Finanças
  - Conta: Plano · Definições
  Paid items show a small lock icon on the free plan.
- **Sidebar bottom card (contextual):** free → "Experimenta 7 dias grátis" + CTA; trial → "Faltam X dias" + "Escolher plano"; paid → profile completeness ring or "Próximo Market Match: segunda 08:00".
- **Mobile < 768:** no sidebar. Bottom tab bar (5): Início · Matches · Candidaturas · Dinheiro · Mais (sheet with the rest). Top bar: title, bell, avatar. Safe-area padding. Tablet 768–1023: sidebar collapsed to icons.
- **Page header:** title + one-line description · right: period picker + Export (where data has time: Candidaturas, Finanças) · primary action.

## 4. Components

Reuse from admin: `KpiCard`, `SectionCard`, `StatusPill`, `PageHeader`, `ResponsiveTable`, `InfoPopover`, `chart.tsx`, `sidebar.tsx`, `sheet`, `dialog`, `tabs`, `toggle-group`, `sonner`.

New in `src/components/app/`:

| Component | Reference | Spec |
|---|---|---|
| `CardShell` | all cards | Header band (`--card-header`, title, ⓘ, action slot) + body. Variant of `SectionCard` |
| `KpiTile` | CRM / Project dashboard | Label + icon (top-right, circled) · value · delta pill (`↗ 12%` success / `↘ 3%` destructive) + "vs mês passado" |
| `GoalRing` | "Your target is incomplete 48%" | Ring % + sentence; used for monthly income goal and profile completeness |
| `PipelineBar` | CRM Sales Pipeline | Stacked neutral bar + rows (dot · state · count · mini bar · %) for application funnel |
| `Timeline` | order timeline (image 1) | Vertical line, grouped "Em curso" / "Concluído", done steps struck through with ✓, current step dot in accent, "N itens escondidos" expander, note input on top |
| `ReminderList` | CRM Tasks / Reminder | Checkbox, title, sub, priority pill, due text; done = strike-through |
| `MiniCalendar` | June calendar | Month grid, dots under days with events, selected day solid primary, segmented filter below (Todos / Entrevistas / Testes / Lembretes), day list |
| `BalanceTile` | Finance balances | Flag + amount + currency, chevron to filtered transactions |
| `FxCard` | Exchange rates | Currency pair selects, swap button, 7D/30D/90D/1Y toggle, line chart, "Atualizado às" + refresh |
| `TxList` | Transactions | Date · description + status · signed amount (green +, neutral −) · chevron; tabs Pagos / Pendentes |
| `ThinBars` | Property Overview | Vertical thin bars split by 2 tones + legend rows with % pills (paid vs pending earnings) |
| `JobRow` | — | Score badge · title/company · eligibility icon (✅⚠️❌ as lucide check/alert/x with text) · verified badge · actions |
| `EligibilityBox` | — | Result + reasons + quoted excerpt from the job ad (blockquote style, muted bg) |
| `LockedPreview` | — | Real screen with sample data, `blur(6px)` + `pointer-events:none`, centred card "Desbloqueia com Pro · 7 dias grátis" |
| `EmptyState` | — | Large lucide icon in muted circle, one sentence, one button |
| `TopBanner` | "verification center" yellow bar | Warning/info bar with icon, text, one action, dismiss; for payment failed, trial ending, read-only mode |
| `ViewToggle` | — | Table ↔ Kanban (icons + labels), remembered per user |
| `KanbanBoard` | — | Columns per status, drag with keyboard alternative (menu "Mover para…") |
| `CopyBlock` | — | Generated message/CV text with Copy, Download, "Reportar erro" |

## 5. Screens

**Início** — Row 1 "Procura": Vagas SOJI novas para ti · Matches externos novos · Candidaturas ativas. Row 2 "Progresso": Entrevistas/testes este mês · Ganhos do mês (`GoalRing`) · Perfil/Academy (two small progress bars). Below: Market Match desta semana (card, 3 top jobs + "Ver tudo") · `MiniCalendar` · `ReminderList` (no-reply 7 days, upcoming tests) · `PipelineBar`.

**Market Match** — header with week selector. Desktop: left list of 10 `JobRow` (40%), right detail sheet (60%): job summary, `EligibilityBox`, verified checks with date, tabs CV ajustado / Mensagem (top 3 only) with `CopyBlock`, actions "Candidatei-me" / "Guardar" / "Comparar". Bottom: skill gaps card with Academy module links. Mobile: list → full-screen detail with back.

**Vagas** — filters bar + list of `JobRow`; alert frequency control in header.

**Candidaturas** — `PipelineBar` on top, `ViewToggle` table/kanban, period picker + Export CSV. Row click opens right `Sheet` with `Timeline` (state history), notes, linked CV version, dates.

**Finanças** ("Balances" style) — header with total in base currency + period picker + Export. Row of `BalanceTile` per currency. Left: `TxList` (Pagos / Pendentes) + "+ Ganho" / "+ Despesa". Right column: `GoalRing` (monthly goal), `FxCard`, €/h real per platform list, `ThinBars` paid vs pending. Permanent footer note: not tax advice.

**Calculadora** — tabs: Tarifa alvo · Comparar vagas · Moeda e taxas; Pay Index card on the right of each result.

**Perfil / CVs** — tabbed forms; CV list as cards with version label, source pill, export menu (PDF/DOCX/TXT).

**Onboarding** — full screen, no sidebar, stepper on top (5), one question per screen, Back/Continue sticky bar (same pattern as CV Review JobStep flow and Academy study shell).

**Plano** — current plan card, next charge, Customer Portal button, invoices table, cancel (2-click dialog).

## 6. States and feedback

- **Locked (free/downgrade):** `LockedPreview`; sidebar lock icons; read-only mode = `TopBanner` "Renova para voltar a editar" + disabled edit actions with tooltip.
- **Empty:** `EmptyState` per screen (e.g. Candidaturas: icon `briefcase`, "Ainda não registaste candidaturas.", button "Adicionar candidatura").
- **Loading:** `Skeleton` matching final layout; never spinners for whole pages.
- **Errors:** inline under field; page-level `Alert` with retry; never raw error text.
- **Toasts (sonner):** saved, copied, moved, with "Desfazer" where reversible (5 s).
- **Banners:** payment failed (destructive), trial ends in ≤ 2 days (warning), Market Match late (info).
- **Motion:** 150–250 ms ease-out on card enter, state change, sheet open; `prefers-reduced-motion` disables all. **Offer celebration:** confetti burst (≤ 1.2 s, once, skipped with reduced motion) when an application moves to Oferta.
- **Notifications (bell):** Market Match ready, reminder due, new matching job, payment events; mark all read.
- **⌘K:** jobs, applications, pages, actions ("Adicionar ganho", "Nova candidatura").

## 7. Charts

Neutral series (`--chart-2..5`) with the current/main series in `--chart-1` (accent). Green/red only for +/− deltas and income vs expense. Thin gridlines, no 3D, tooltips with exact values, axes in caption size. Every chart has a visually hidden data table or `aria-label` summary.

## 8. Accessibility (WCAG 2.2 AA)

Contrast AA in light and dark (check `--muted-foreground` on `--card-header`). Full keyboard: sidebar, ⌘K, tables, kanban (menu alternative to drag), sheets trap focus and close with Esc. Visible focus ring in accent. Touch targets ≥ 44 px on mobile (tab bar, row actions). Status never by colour alone. Language attribute per locale. Respect reduced motion.

## 9. Don'ts

No emojis in chrome. No gradients or glass. No card shadows. No decorative colour. No fake numbers or counters. No theme customiser. No "Get this template"-style upsell to paid users.

## 10. Next

1. HTML mockups (light + dark): Início, Market Match, Finanças → owner approval.
2. Then tokens in `src/app/(app)/app.css` + components in `src/components/app/` during F1.
