# Release candidate 2026-12-08 (release/rc-2026-12-08)

Base: **`claude/edge-guard-2026-12-07` @ `17a0bba`** (current production, build 01a2510f, deployed 2026-12-07 15:30 UTC;
it is `9e90e51` = `v2/release-2026-12-07`, build 01a25035, plus 1 commit). The branch was cut from `9e90e51` and
`17a0bba` merged in as merge 8, so the RC contains production exactly. Diff the RC against `17a0bba`, not `9e90e51`.
Worktree: `.claude/worktrees/release-rc` (node_modules = APFS clone of `.claude/worktrees/v2-release/node_modules`, then
`prisma generate` for the 3 schemas). Not pushed.

## SHAs in the RC (update this block on every re-merge)

| Branch | Tip in the RC | Status |
|--------|---------------|--------|
| claude/edge-guard-2026-12-07 (**base = prod**) | `17a0bba` | prod build 01a2510f (merge 8) |
| v2/release-2026-12-07 | `9e90e51` | previous prod, parent of `17a0bba`; branch point of the RC |
| fix/newsletter-popup-hint-2026-12-07 | `114bbd5` | final; **GO** |
| feat/pro-public-launch | `1924935` | QA round 5; **GO** |
| feat/referrals-invites | `44d7616` | round 3 + QA round 2 fixes; **GO** |
| feat/ai-codex-provider | `1dca845` | prompt tuning + fact-checker fixes; **GO** (`48d6b4e` was in the deployed RC) |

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
| 8 | claude/edge-guard-2026-12-07 (prod base) | `17a0bba` | clean (touches only `src/proxy.ts`, `src/lib/edge-guard*.ts`) |
| 9 | feat/ai-codex-provider (round 5) | `c14c594` | clean (no schema/migration change) |
| 10 | feat/pro-public-launch (QA round 5) | `1924935` | clean (no schema/migration change) |
| 11 | feat/referrals-invites (QA round 2 fixes) | `44d7616` | clean (no schema/migration change) |
| 12 | feat/ai-codex-provider (round 6) | `48d6b4e` | clean (no schema/migration change; fail-route hardening + ops docs) |
| 13 | feat/ai-codex-provider (prompt tuning) | `1dca845` | clean (no schema/migration change; 8 files: worker prompts/schemas, fact-mentions, job-prep core, tests) |

Merges 5 and 6: both branches got a new commit while the RC was being built; their new commits were merged on top,
same order (referrals before ai-codex), at pinned SHAs.

All four feature branches were cut from `9e90e51`, so a branch that moved only needs a re-merge of its new commits.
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

## Edge-guard integrity check (run after every re-merge)

Production's proxy guard (`x-soji-edge` header vs `EDGE_SECRET`) must survive every merge unchanged:

```sh
for f in src/lib/edge-guard.ts src/lib/edge-guard.test.ts src/proxy.ts; do
  [ "$(git rev-parse 17a0bba:$f)" = "$(git rev-parse HEAD:$f)" ] && echo "same: $f" || echo "DIFFERS: $f"
done
grep -n 'x-soji-edge\|EDGE_SECRET' src/lib/edge-guard.ts   # EDGE_HEADER = "x-soji-edge", env.EDGE_SECRET
```

Result at d4fdc81 (after merge 12): all three files are the same blob as in `17a0bba`; no feature branch touches them
(`git log 9e90e51..HEAD -- src/proxy.ts src/lib/edge-guard.ts` lists only `17a0bba`); `edge-guard.test.ts` 4/4 pass;
the build lists `Proxy (Middleware)`. If a later branch changes `src/proxy.ts`, a DIFFERS line is expected: then read
the diff and confirm the edge-guard block is intact.

## Checks (latest, on merge commit d4fdc81, after merge 12)

- `prisma generate` (main, supabase, world): OK; Supabase schema regenerates byte-identical.
- `tsc --noEmit`: 0 errors.
- `eslint` on the 139 added/modified .ts/.tsx/.mjs/.js files vs `17a0bba`, plus the 3 edge-guard files: 0 problems.
- `vitest run`: 356 files passed, 52 skipped (DB integration suites, not run by design: they run once on the final RC); 3520 tests passed, 333 skipped. `scripts/ai-worker/codex.test.ts` 66/66 pass; the round-6 fail-route test is in `worker-routes.integration.test.ts` (17 skipped here), so it is covered only by the final DB run.
- `next build --webpack`: OK. Only the known warnings (next-intl cache parse, unpdf `import.meta`).
- (Same checks were also green at 52f366a (merges 1-4), 04ac56e (1-6), 63dabec (1-7), ffd01bb (1-8) after merge 9, and 4e872fb (1-11).)
- The 6 new migrations exist in both `prisma/migrations` and `prisma/supabase/migrations`; the Supabase schema regenerates byte-identical.

## Not done / needs a decision before deploy

- The 52 integration suites (Postgres/MariaDB, incl. `invites.integration.test.ts`, `worker-routes.integration.test.ts`,
  `postgres.integration.test.ts`) were not run: Colima/supabase were not started. Rule "ready = tested in target DB":
  run `scripts/test-integration.sh` on a PG stack before calling this RC ready.
- Prod Supabase needs the 6 new migrations applied before the deploy.
- `gamification_invites` → `app_invites` rename: a stored `gamification_invites` row in prod (if any) is ignored from
  now on; `app_invites` starts off.
- ai-codex also changes VPS worker files (`scripts/ai-worker/*`, `ops/world-vps/soji-codex*`): the site deploy does not
  ship them; the worker side is a separate step.

## Deployed and after (2026-12-07)

- **`dd2808a` deployed** as build 01a25196 (17:45 UTC), after the final DB run below.
- Final DB run on `dd2808a` (isolated Supabase `soji-rc-1208` on the standard ports, throwaway MySQL 9.7 on 33880):
  49/52 suites passed on MySQL and PostgreSQL, 0 failed. Not run on purpose: `stripe-sandbox`, `founder-bonus.sandbox`
  (real Stripe) and `gamification/perf` (benchmark, needs its own seed). Gotchas: the PG suites refuse any port but
  55479; the wizard suite needs a populated `soji_world` (copied read-only from the local one).
- Migration check: PG 17a0bba-era migrations, rows, then the 6 new ones: applied in order, re-run says nothing pending,
  `migrate diff` empty, the raw SQL re-applies harmlessly. MySQL 9.7 and MariaDB 11.4 via `runMigrations`: 21 new steps,
  second run applies 0, no drift. (The MySQL `prisma/migrations` folder cannot build a DB from empty even at 17a0bba:
  `TechJob` comes from the runner. Not an RC issue.)
- **Merge 13** (`1dca845`), RC head `2b19d34`: no migrations (no change under `prisma/` or `migration-sql.ts`); edge-guard
  files byte-identical to `17a0bba`; tsc 0; eslint 0 on 143 files + edge-guard; vitest 3564 passed / 333 skipped;
  `next build --webpack` OK. AI suites (worker-routes, ai-ui, ai-ui-r1, cv-check-quota) on a fresh throwaway stack:
  MySQL 30/30, PostgreSQL 30/30.
- Deploy zip built from `2b19d34`: `../hiring-deploy-2026-12-07-codex-tuning.zip` (43 MB, 3145 entries), script check
  OK, no `.env` entries (`unzip -l`), only non-tracked file is `next-env.d.ts`. Not deployed.

## Round 2026-12-07 evening: world location fix + job match card (on deployed `2b19d34`, build 01a251b6)

| # | Branch | Head merged | Result |
|---|--------|-------------|--------|
| 14 | feat/world-location-fix | `d263649` | 5 conflicts (below); switch `world_geo_hubs` stays off |
| 15 | feat/job-compat-pro | `c306866` | 2 conflicts + 1 test prop; switch `job_match_card` stays off |
| fix | `12443da` | client-safe WORKPLACES, Porto Seguro BR, launch tests on the approved popup wording |

Both branches start at `422e9dd` (already in the RC). Resolutions:
- `site-header.tsx`: props `launch` (Pro launch) and `worldMenu` (geo hubs); no `worldMenu` = the plain link.
- `[locale]/layout.tsx`: both blocks; `worldMenu` spread only when set (same "omit when off" as `launch`).
- `jobs/worldwide/page.tsx`: both import sets (production bot-gate + hub helpers); off = the same `?country=` links.
- `cv/market/eligibility.ts`: the world version (lists moved to `src/lib/geo`).
- `vitest.config.ts`: the world branch's `server-only` alias + the RC includes (ai-worker, ai-eval).
- `pro-apply-gate.tsx` / `apply-gate.ts`: exported dialog (launch tests) + `onMatch`/`match`; launch mode/price + match line.
- `launch-entry.test.ts`: passes `onMatch: () => {}`; terms line updated to the approved wording (Pedro 2026-12-07).
- Build fix: `src/lib/jobs/workplaces.ts` (no imports) holds WORKPLACES; jobs/facts re-exports it; wizard-where imports it,
  so the App v2 wizard (client) no longer reaches the server-only geo lists. Test: `src/lib/jobs/workplaces.test.ts`.
- `src/lib/geo/cities.ts`: `porto seguro` in BR (the RC read it as BR before), test in `eligibility.test.ts`.

Migrations: none (no Supabase migration, no runner step, no schema change). Only
`prisma/world/proposals/2026-12-05_worldjob_board_source_index.sql`, a proposal applied nowhere (Pedro, by hand on the VPS).

Checks on `12443da`: edge guard + proxy + bot-gate byte-identical to prod; tsc 0; eslint: only the pre-existing
`jobs/worldwide/page.tsx:89` error (also in prod); vitest 3864 passed / 333 skipped; `next build --webpack` OK. DB suites on
a throwaway MySQL 9.7: world 10, signals 2, usajobs 4, partners 3, workable 5, tech-jobs 2, workday 7, founders-launch 12.

Off-state comparison (standalone servers of `2b19d34` and the RC, copies of the local site and world DBs, switches absent):
- robots.txt, sitemap.xml and all 87 child sitemaps: identical.
- Header HTML: identical in pt/es and on job, Tech and Pro pages. **de (and fr/it/hi) header label changes**:
  "Worldwide jobs" → "Jobs weltweit" etc. (world branch, Pedro 2026-12-05 decision, not behind the switch).
- Worldwide list: no hub links; the country filter **drops VA (2149) and NC (616)**, US states read as countries
  (the location fix, not behind the switch).
- Job pages: only server-action ids differ (build noise); no match card.
- Hub URLs (/country/…, /city/…, /countries, /cities): 404 on both.
- English unprefixed URLs 308-loop on both builds locally (next-intl rewrite + /en redirect in the proxy); not compared.
