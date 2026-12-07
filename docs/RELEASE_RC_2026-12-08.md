# Release candidate 2026-12-08 (release/rc-2026-12-08)

Base: `v2/release-2026-12-07` @ `9e90e51` (current production, build 01a25035).
Worktree: `.claude/worktrees/release-rc` (node_modules = APFS clone of `.claude/worktrees/v2-release/node_modules`, then
`prisma generate` for the 3 schemas). Not pushed.

## SHAs in the RC (update this block on every re-merge)

| Branch | Tip in the RC | Status |
|--------|---------------|--------|
| v2/release-2026-12-07 (base) | `9e90e51` | base |
| fix/newsletter-popup-hint-2026-12-07 | `114bbd5` | final |
| feat/pro-public-launch | `53bbdf8` | round 4 polish; QA still running |
| feat/referrals-invites | `74ce6fc` | round 3 |
| feat/ai-codex-provider | `8cae238` | QA round 4; **round 5 still coming, not in the RC** |

Not in the RC: `claude/edge-guard-2026-12-07` @ `17a0bba` (1 commit on top of 9e90e51, current prod lineage per the
outage notes; merges into the RC without conflict). See "needs a decision".

## Merges (all `--no-ff`, in this order, at the heads below)

| # | Branch | Head merged | Result |
|---|--------|-------------|--------|
| 1 | fix/newsletter-popup-hint-2026-12-07 | `114bbd5` | clean |
| 2 | feat/pro-public-launch | `4d74563` | clean |
| 3 | feat/referrals-invites | `6fb5ae3` | 3 conflicts (below) |
| 4 | feat/ai-codex-provider | `eee22cd` | 2 conflicts (below) |
| 5 | feat/referrals-invites (moved, round 3) | `74ce6fc` | clean |
| 6 | feat/ai-codex-provider (moved, QA round 4) | `8cae238` | 1 conflict (below) |
| 7 | feat/pro-public-launch (moved, QA round 4) | `53bbdf8` | clean (no schema/migration change) |

Merges 5 and 6: both branches got a new commit while the RC was being built; their new commits were merged on top,
same order (referrals before ai-codex), at pinned SHAs.

All four branches were cut from `9e90e51`, so a branch that moved only needs a re-merge of its new commits.
To check what moved: `git log --oneline <head above>..<branch>`.

## Conflicts and resolutions

All conflicts are the "every branch appends a switch to the same line" kind in the App settings. No logic conflict.

Key fact: **feat/referrals-invites renames the invites switch** `gamification_invites` / `gamificationInvites` to
`app_invites` / `appInvites` (the old phase-2 invites code is removed by that branch). Any side that still writes
`gamification_invites` must take the new name.

### Merge 3 (feat/referrals-invites into HEAD that already has pro-public-launch)

1. `src/lib/app/settings.ts`, `AppSettingKey` union and `APP_SETTING_KEYS` array (one line each).
   Took the referrals line (`app_invites` instead of `gamification_invites`) and appended
   `| typeof APP_PUBLIC_LAUNCH_KEY` / `, APP_PUBLIC_LAUNCH_KEY` at the end (from pro-public-launch).
   The `AppSettings` fields and `parseAppSettings` body (`appInvites`, `publicLaunch`) auto-merged.
2. `src/lib/app/settings.test.ts`, the "defaults" `toEqual` object.
   Referrals line (`appInvites: false`) + `publicLaunch: false` at the end.
3. `src/app/admin/app-actions.ts`, the `switches` map in `saveAppSettings`.
   Kept `app_invites: "appInvites",` (referrals) and `[APP_PUBLIC_LAUNCH_KEY]: "publicLaunch",` (pro launch); dropped
   `gamification_invites`. The public-cache refresh block after the map (pro launch) is untouched.

`src/app/admin/(protected)/app/page.tsx` auto-merged (publicLaunch switch + appInvites switch both present).

### Merge 4 (feat/ai-codex-provider)

1. `src/lib/app/settings.ts`, 3 hunks:
   - key union / array: HEAD line + `| "ai_codex_consent"` / `, "ai_codex_consent"` at the end (ai-codex still had
     `gamification_invites`; not taken).
   - `AppSettings` type: both fields, `publicLaunch` then `aiCodexConsent` (with its doc comment).
   - `parseAppSettings` return: both lines, `publicLaunch` then `aiCodexConsent`.
   `codexConsentOn()` auto-merged.
2. `src/lib/app/settings.test.ts`: HEAD defaults line + `aiCodexConsent: false` at the end, then ai-codex's new
   `it("Codex provider: ai_codex_consent ...")` test kept as is.

`src/app/admin/app-actions.ts` (`ai_codex_consent: "aiCodexConsent"`) and the admin page auto-merged.

### Merge 6 (feat/ai-codex-provider @8cae238)

1. `src/app/admin/app-actions.ts`, end of `saveAppSettings`, after `revalidatePath("/admin/app")`.
   Kept both: the pro-launch `if (publicChanged) { expirePublicLaunchCache(); revalidatePublicSite(); }` first, then
   ai-codex R4 `revalidatePath("/[locale]/privacy", "page")`. (Script: `lambda a, b: a + b` on that file.)

### Quick re-do (same resolutions as a script)

After `git merge --no-ff <branch>` stops, run from the worktree root (resolves only the hunks above; check the
result with `git diff` before committing):

```python
import re
def res(path, fn):
    s = open(path).read()
    pat = re.compile(r'<<<<<<< HEAD\n(.*?)=======\n(.*?)>>>>>>> [^\n]*\n', re.S)
    open(path, 'w').write(pat.sub(lambda m: fn(m.group(1), m.group(2)), s))
# merge 3 (referrals):
res('src/lib/app/settings.ts', lambda a, b: b.replace(' | "ai_soft_flags_mode";', ' | "ai_soft_flags_mode" | typeof APP_PUBLIC_LAUNCH_KEY;').replace('"ai_soft_flags_mode"];', '"ai_soft_flags_mode", APP_PUBLIC_LAUNCH_KEY];'))
res('src/lib/app/settings.test.ts', lambda a, b: b.replace('aiSoftFlagsMode: "soft" });', 'aiSoftFlagsMode: "soft", publicLaunch: false });'))
res('src/app/admin/app-actions.ts', lambda a, b: b + '    [APP_PUBLIC_LAUNCH_KEY]: "publicLaunch",\n')
# merge 4 (ai-codex):
res('src/lib/app/settings.ts', lambda a, b: a.replace('typeof APP_PUBLIC_LAUNCH_KEY;', 'typeof APP_PUBLIC_LAUNCH_KEY | "ai_codex_consent";').replace('APP_PUBLIC_LAUNCH_KEY];', 'APP_PUBLIC_LAUNCH_KEY, "ai_codex_consent"];') if 'AppSettingKey' in a else a + b)
res('src/lib/app/settings.test.ts', lambda a, b: a.replace('publicLaunch: false });', 'publicLaunch: false, aiCodexConsent: false });') + b.split('\n', 1)[1])
```

Afterwards: `grep -rn "gamification_invites\|gamificationInvites" src scripts` must be empty.

## Migrations and schemas (auto-merged, verified)

- `prisma/migrations` and `prisma/supabase/migrations`, new folders in timestamp order:
  `20261207120000_app_invites`, `20261207180000_invites_payment_signals` (referrals),
  `20261207200000_invites_email_hash` (referrals),
  `20261208090000_ai_codex_free_retries`, `20261208100000_ai_codex_r3`, `20261208110000_ai_codex_r4` (ai-codex). pro-public-launch and the newsletter
  fix add no migration.
- `src/lib/app/migration-sql.ts`: all steps present, invites steps (8, ProReferral columns + index) after
  `founder_launch_r4`, Codex steps (2 free-retry + 5 r3 columns) at the end of the AI-worker block (as on ai-codex).
  Steps are idempotent per table/column, so their place in the list does not change the result.
- `prisma/schema.prisma` and `prisma/supabase/schema.prisma` auto-merged; `python3 scripts/gen-supabase-schema.py`
  regenerates the Supabase schema byte-identical to the merged file.
- messages json: only ai-codex touches `src/messages/*.json` (2 lines each), no conflict.

## Checks (latest, on merge commit 63dabec, after merge 7)

- `prisma generate` (main, supabase, world): OK; Supabase schema regenerates byte-identical.
- `tsc --noEmit`: 0 errors.
- `eslint` on the 138 added/modified .ts/.tsx/.mjs/.js files: 0 problems.
- `vitest run`: 354 files passed, 52 skipped (DB integration suites, no stack started); 3511 tests passed, 330 skipped.
- `next build --webpack`: OK. Only the known warnings (next-intl cache parse, unpdf `import.meta`).
- (Same checks were also green at 52f366a (merges 1-4) and 04ac56e (merges 1-6).)

## Not done / needs a decision before deploy

- **Base vs prod:** the brief named `9e90e51` as production, but `claude/edge-guard-2026-12-07` (`17a0bba`, EDGE_SECRET
  header check in the proxy) sits on top of it and is recorded as the prod lineage after the 12-07 Cloudflare move.
  Deploying this RC as is would drop the edge guard. Merge `17a0bba` into the RC (clean in a dry run) or confirm prod.

- The 52 integration suites (Postgres/MariaDB, incl. `invites.integration.test.ts`, `worker-routes.integration.test.ts`,
  `postgres.integration.test.ts`) were not run: Colima/supabase were not started. Rule "ready = tested in target DB":
  run `scripts/test-integration.sh` on a PG stack before calling this RC ready.
- Prod Supabase needs the 6 new migrations applied before the deploy.
- `gamification_invites` → `app_invites` rename: a stored `gamification_invites` row in prod (if any) is ignored from
  now on; `app_invites` starts off.
- ai-codex also changes VPS worker files (`scripts/ai-worker/*`, `ops/world-vps/soji-codex*`): the site deploy does not
  ship them; the worker side is a separate step.
