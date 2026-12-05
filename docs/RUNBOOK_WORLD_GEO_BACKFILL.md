# Runbook: Worldwide location backfill and German EURES duplicates

Status: **not run. Pedro must approve before anyone runs these commands.** Branch `feat/world-location-fix`.
Background: `AUDITORIA_LOCALIZACAO_WORLDWIDE_2026-12-05.md` (P1 and P2.3).

The parser fix only reaches rows that are written again. Stored rows keep `VA`, `NC`, `BW`… until this backfill runs. Until then
the site hides those codes (`src/lib/geo/guard.ts`) and the role page reads the location text again (`src/lib/geo/job-geo.ts`).

## Before
1. The branch is deployed to the VPS app folder (`/opt/soji-world/app`) and `npx vitest run src/lib/geo` passes there.
2. Window: **02:00–05:00 UTC**. Never 21:45–23:30 UTC (nightly Stapply load and snapshots). The script refuses to start
   outside the window and stops by itself at 05:00 UTC or when the 1-minute load average goes above 4.
3. Check nothing heavy is running: `uptime` (load < 2), `pgrep -af world-stapply-load` (empty).
4. Do not touch cron, the snapshot lock or `docker compose`.

## Environment (on the VPS, in `/opt/soji-world/app`)
Same user and URL as the Stapply loads, one connection:
```bash
cd /opt/soji-world && set -a && . ./.env && set +a
export WORLD_DB_LIMIT_GB=150 APP_DB=mysql
export WORLD_DATABASE_URL="mysql://soji_load:${MARIADB_LOAD_PASSWORD}@127.0.0.1:3306/soji_world?sslaccept=accept_invalid_certs&connection_limit=1"
cd app
```
Every statement carries its own cap in code (`SET STATEMENT max_statement_time=5 FOR …`), whatever pool connection runs it. Reads use `FORCE INDEX (WorldJob_closedAt_country_idx)` and an
`id` cursor: `SELECT … WHERE closedAt IS NULL AND country=? AND id>? ORDER BY id LIMIT 500`.

## Step 1: countries (dry run first)
```bash
# Dry run: writes nothing (own cursor in logs/*.dry.state.json). At the end it prints the changes grouped "old → new" with
# up to 5 sample lines each, and saves the same in logs/world-backfill-geo.dry.report.json.
npx tsx scripts/world-backfill-geo.ts geo --codes VA,NC,AZ,MO,KY,MS,VU --max-batches 40
```
Review every group in the report. Rule (QA B 2026-12-05): a row changes only when the text names a country or a state (or an
unshared town and the stored code is a misreading of a code in the text) and the stored country is not one the text supports.
Expected: `Charlotte, NC, United States` NC → US; `Nouméa, NC`, `Owendo, GA`, bare `AZ` and right multi-location rows unchanged.
Send the report to Pedro; a group that looks wrong means stop and fix the parser first.
If they look right and Pedro approves:
```bash
# First night: the small codes (~60 k rows, ~120 batches of 500, 1 s pause → ~5 min).
npx tsx scripts/world-backfill-geo.ts geo --apply --codes VA,NC,AZ,MO,KY,MS,VU,PA,LB,GA,MA,TN,AL,CO,AR,AT,IE,GR,BW,SN,TH,SH,SL,ST,GE,LI,CW,VC,CL,MC,CM,HR,MH,MP,CG,TG,MG,BA,PR,RS,PE,YT
# Second night: Canada (~230 k rows, ~460 batches → ~15 min), then India and the Netherlands.
npx tsx scripts/world-backfill-geo.ts geo --apply --codes CA,IN,NL
```
- Resumable: run the same command again; it continues from `logs/world-backfill-geo.state.json`. Delete that file only to
  start over.
- Undo: every change is in `logs/world-backfill-geo.undo.jsonl` (`id`, old `country`/`countries`/`regions`, new values).
  Reverse with `npx tsx scripts/world-backfill-undo.ts geo` (dry run, prints counts) then `… geo --apply`. It restores a row
  only while it still holds the value the backfill wrote; same window and 5 s cap.
- After each run, wait for one snapshot cycle (`snapshots.sh`, every 10 min) and compare `snap:facets` country counts.
- Then lift the caps of the repaired codes without a code change: `WORLD_GEO_CAPS="AZ:-,MO:-,NC:-"` in the app environment
  (restart), or edit the defaults in `src/lib/geo/guard.ts` with the next deploy. Until then a code is shown only while its
  count is plausible (Azerbaijan up to 1,500 roles…) and hidden above it.

## Step 2: close German EURES duplicates (after step 1, separate night)
The new loader no longer stores EURES rows for Germany (`WORLD_EURES_SKIP`, default `DE`). The rows already stored are closed
(never deleted):
```bash
npx tsx scripts/world-backfill-geo.ts eures-de --max-batches 20          # dry run: counts EURES rows among the first 20 000 DE rows
npx tsx scripts/world-backfill-geo.ts eures-de --apply                    # ~1 700 batches of 1 000 DE rows, 1 s pause → ~30–45 min
```
- Reads only `country='DE'` open rows through the index; closes those with `source='eures'` (`closedAt=NOW(3)`, `missCount=9`).
- Undo: `logs/world-backfill-eures-de.undo.jsonl` has every id; `npx tsx scripts/world-backfill-undo.ts eures-de [--apply]`
  reopens them (closedAt NULL, missCount 0) in batches of 500.
- The public total drops by about 0.6 M. Tell Pedro before, and do not publish a new "8M" number until the snapshot confirms.

## Step 3: close step of the Stapply loads
Nothing to run by hand. From the next nightly load, `world-stapply-load.ts` closes unseen rows in batches of 1 000 ids
(`closeUnseen`). The first EURES, Oracle and Built In loads after deploy will close many old rows at once (their close never
ran before), so the public total drops on that morning.

Index proposal for that close step (not applied, Pedro decides): `prisma/world/proposals/2026-12-05_worldjob_board_source_index.sql`.
Without it each close batch walks the `board` index past other sources' rows; it works, but slowly for small sources.

## Stop
`Ctrl-C` is safe at any point: each batch is its own short statement and the cursor is saved after it.

## Country/city hubs and the Worldwide menu (switch `world_geo_hubs`, OFF)
Not part of the backfill; listed here so the order is clear. Pedro decides when.
1. Deploy the branch to the VPS app folder so `scripts/world-snapshots.ts` writes `countryAll` (in `snap:facets`).
   City numbers have their own job and lock: `scripts/world-city-snapshots.ts` (40 cities, refreshed when older than 6 h,
   failed ones retried first, 240 s budget per run, 20 s cap per statement, skipped 21:45–23:30 UTC). Pedro adds the cron line
   (proposal: `17,47 * * * *`, same env as the snapshots). Check `snap:worldCitiesRun` says `complete: true` after a few runs.
2. Better after step 1 of the backfill, so country counts are not split between `VA` and `US`.
3. Turn it on: AppSetting `world_geo_hubs` = `true` (same as the other site switches). Off again: set it to anything else, or
   `WORLD_GEO_HUBS=off` in the app environment (kill switch; `WORLD_GEO_HUBS=on` works only outside production).
4. Optional env: `WORLD_HUB_SITEMAP_COUNTRIES` (60), `WORLD_HUB_SITEMAP_CITIES` (40), `WORLD_NAV_SEARCHED` (overrides the
   menu's "most searched" list; default `PT,BR,US,GB,ES,DE,CA,IN,FR,NL`).
5. Hubs and A–Z pages are indexed in EN/PT/ES only (Pedro 2026-12-05); FR/DE/IT/HI are noindex, without hreflang or sitemap.

## Weekly "most searched" list (not scheduled)
Once a week (Pedro decides who runs it), on the server with the site database env:
```bash
npx tsx scripts/world-nav-searched.ts                                   # dry run: prints the ranking
npx tsx scripts/world-nav-searched.ts --gsc ~/Downloads/Queries.csv --gsc ~/Downloads/Pages.csv   # optional GSC exports
npx tsx scripts/world-nav-searched.ts --apply                           # stores AppSetting world_nav_searched
```
Sources: our anonymous page counter (`PageHit`, last 7 days: Worldwide country hubs, visa hubs, AI-jobs country pages) and,
if given, Search Console CSV exports saved locally (the script makes no external calls). Score = visits + 3 × clicks +
impressions / 50. Fewer than 5 countries with data keeps the current list. The `?country=` list filter is not counted (the
counter stores paths only); with the hubs on, most country interest lands on hub paths.
