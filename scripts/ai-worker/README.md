# SOJI AI worker: providers

The worker (`main.ts`) claims CV, message and cover-letter items from the SOJI server, asks a model, and submits the
answer to the same server checks as always (precheck, forbidden claims, verifier). Usage is recorded per call before
anything else. The full install of the worker itself is in `ops/world-vps/soji-ai-worker.service`.

## Providers

| `AI_PROVIDER` | What runs | Needs |
|---|---|---|
| unset or `anthropic` | The Claude API only. This is the behaviour from before Codex, unchanged. | `ANTHROPIC_API_KEY` |
| `codex` with `ANTHROPIC_API_KEY` | Codex CLI first; the Claude API only after a Codex usage/rate limit; verifier on Claude Haiku | soji-codex runner + key |
| `codex` without the key | Codex only: no fallback, verifier `skipped` | soji-codex runner |

### Which provider runs an item (`router.ts`, Pedro 2026-12-08)

The server decides, per item, which providers are allowed (`providers` on every claimed item):

- **The switch `ai_codex_consent` (/admin/app, off by default).** Off: the consent texts and versions are exactly the
  production ones (Anthropic only), the privacy notice does not name OpenAI, and **every item is Claude-only**, whatever
  `AI_PROVIDER` says (a Codex-only worker then gets nothing). Turning it on is the go-live step, together with
  `AI_PROVIDER=codex`.
- **Consent (switch on).** The job-preparation text of 2026-11-30 names Anthropic only; the text of 2026-12-08 names
  Anthropic and OpenAI. Stored consents are never rewritten. An account on the old text is shown the new text and must
  agree again at its next preparation; until then its items go to the Claude API only (a Codex-only worker leaves them
  in the queue). CV review and translation have their own consent: since 2026-12-08 it has a version too, and only the
  2026-12-08 CV-AI text (naming Anthropic and OpenAI) sends them to Codex; the job-preparation consent no longer counts
  for them. A CV built from answers (CREATE) follows the job-preparation consent.
- **€ cap.** Reaching the monthly cap stops only Claude-billed calls (the fallback and the Haiku verifier, which becomes
  `skipped`). Codex keeps claiming and working. New requests of an account are refused ("paused") unless that account's
  consent allows Codex and a Codex worker has claimed in the last 10 minutes.
- **Claim scan.** The queue is filtered in SQL by the account's consent (a join on the account), so items the worker
  cannot run are never read and never starve the ones behind them.
- **Usage records.** The server refuses (403) a `codex-*` usage record for an item whose consent does not allow Codex;
  the worker stops that item.

The worker then:

- Codex answers with one JSON object that passes the kind's schema: that answer goes on to the server checks.
- Invalid JSON or a schema mismatch: Codex is asked once more, with the validation errors (the lease is extended first).
  If the retry also fails, that is a normal "no JSON" attempt: it counts, and the next attempt is Codex again.
- **Usage or rate limit: the only case that goes to the Claude API**, when the item allows it and the worker has a key.
  The lease is extended first. Codex pauses (in memory) for `CODEX_COOLDOWN_MS`, 30 min by default; meanwhile the claims
  offer the Claude API only. Once an item has fallen back, its re-asks also go to the Claude API, so one conversation
  never mixes the two models.
- Timeout or any other Codex error: the item goes back to the queue for Codex. Never to the Claude API.
- Missing runner/binary or a failed start-up check: Codex pauses for the cool-down and the item goes back to the queue.
- An item run that reads as an expired login or a model the account cannot use (HTTP 400): the no-PII probe runs first.
  Only if the probe fails too does Codex pause (and the item go back free). If the probe works, the failure belonged to
  that item (context window, content policy...): it counts as one normal attempt and Codex stays on. A bare HTTP 400 or
  403 is not read as an account problem. While paused, claims say `holdCodex`, so the server
  keeps every item Codex may run queued (no lease, no attempt). When the pause ends, the start-up check runs again.
- **Attempts.** Technical failures (timeout, expired login, missing binary, a limit with no fallback, the worker's own
  crash or lost lease) go back with fail mode `free`: none of the person's 3 attempts is used. The server allows 8 free
  returns per item (`MAX_FREE_RETRIES`), then they count like before. After each free return the item waits before it
  can be claimed again (1 min, doubling per free return, at most 1 h), so a failing item does not block the queue head. Only a bad model answer (invalid after the retry,
  or the server's checks rejecting the content) uses an attempt.
- A batch stops at the first pause: items it can no longer run go back unstarted (free).
- Log lines name the task kind, the failure class and the provider switch. They never contain the CV, the message or
  any key.

### Usage records

Codex calls are recorded like every other call, with their tokens, under the model name `codex-<CODEX_MODEL>` (or
`codex-default`). `src/lib/app/ai/pricing.ts` prices every `codex-*` model at 0 €, so these calls show up in the call
counts but never move the € cap or the daily alert. **The server change (and its migration) must be deployed before
the worker is switched to Codex.** Otherwise the server prices `codex-*` as an unknown, expensive model, sends no
`providers`, and the worker treats every item as Claude-only.

### Isolation: Codex runs as the user `soji-codex`

The worker never runs Codex. Each run is one JSON job sent over the unix socket `/run/soji-codex/codex.sock`
(`ops/world-vps/soji-codex.socket`, `Accept=yes`). systemd starts one `soji-codex@.service` per connection, as the
separate user `soji-codex`, with the connection as stdin/stdout; `codex-runner.ts` reads the job, `codex-wrapper.ts`
validates every field, runs Codex and writes one JSON result back.

- Why not sudo: the worker unit has `NoNewPrivileges=true` and `RestrictSUIDSGID=true`, so sudo cannot run from it.
  Socket activation needs no privilege on the worker side and no sudoers rule.
- The job is ONE JSON line. The worker keeps the connection open while the run lasts: if the worker goes away (crash,
  restart, its own deadline), the runner sees the hang-up and kills the run's whole process group.
- The job carries only the prompt, the schema, the model, the reasoning effort, the feature list and the timeout
  (capped at 10 min). No environment, no binary path, no file path. A model name must start with a letter or digit.
- The runner does not trust the job's feature list: a list without `shell_tool` and `unified_exec` is refused, and the
  list actually used is the job's plus the default list plus every tool-like feature the CLI itself reports as enabled
  (its own `features list`, run before every job). A test checks that nothing of the worker's
  environment reaches the job or the spawned command.
- `soji-codex` owns `/var/lib/soji-codex` (mode 700, the Codex login). It cannot read `worker.env` (root:root 600).
  Its environment is the unit's own: `CODEX_HOME`, `HOME`, `PATH`, `LANG`, `CODEX_BIN`.
- Temp files (schema, answer) live in that job's private `/tmp` and are deleted after each run.
- Only members of the group `soji-ai` may connect to the socket (mode 0660).
- In production (`NODE_ENV=production`) the worker refuses to start with `AI_PROVIDER=codex` and no `CODEX_SOCKET`.
  Without `CODEX_SOCKET` (local development, the tuning harness) Codex runs in-process.

### How a Codex run is locked down (`codex.ts`)

`codex exec --json --ephemeral --skip-git-repo-check --ignore-user-config --ignore-rules --sandbox read-only
-c approval_policy="never" -c web_search="disabled" --disable shell_tool --disable unified_exec … --output-schema
<schema> -o <answer file> -`

- The prompt goes in on stdin. `--ephemeral` keeps Codex from writing session files, so the CV is not stored in
  `CODEX_HOME`.
- **Start-up check (fails closed).** Codex is refused (treated as missing, items wait) unless the CLI answers
  `--version` and `features list`, knows `shell_tool` and `unified_exec`, and, with every tool-like feature it reports as
  enabled turned off (plus the default list), `codex debug prompt-input` (with the run's read-only sandbox, model and
  reasoning effort) shows the model **no tool at all**. Feature
  names the installed CLI does not know are not passed (they would make every run fail). Then, unless `CODEX_PROBE=off`,
  one tiny real run (`{"ok": true}`, no personal data) reports a model the account cannot use yet, an expired login or a
  usage limit before any item is claimed.
- Every run has a hard deadline: at the timeout the process group gets SIGTERM, then SIGKILL; the run always ends at
  timeout + 10 s at the latest, with its pipes closed, even if a child keeps them open.
- The child process gets a short allow-listed environment: PATH, HOME, CODEX_HOME, locale and proxy settings.
  `ANTHROPIC_API_KEY`, `APP_AGENT_API_KEY` and `OPENAI_API_KEY` are never passed. An OpenAI key would make Codex bill
  the API instead of the subscription.

## Environment

| Variable | Default | Meaning |
|---|---|---|
| `AI_PROVIDER` | `anthropic` | `codex` = Codex first |
| `CODEX_SOCKET` | (none) | the soji-codex runner socket; set by the drop-in `soji-ai-worker.service.d/codex.conf`; required in production |
| `CODEX_MODEL` | `gpt-6.1-sol` in `ai-worker.env.example` | GPT-6.1 Sol. Some accounts get HTTP 400 until access rolls out: the start-up check logs `codex model … HTTP 400` and Codex stays paused (Codex items wait) until you change `CODEX_MODEL` or access arrives. Also the name the usage records show |
| `CODEX_TIMEOUT_MS` | `420000` (7 min) | the run is killed after this; allowed range 30 s to 10 min |
| `CODEX_COOLDOWN_MS` | `1800000` (30 min) | how long Codex stays paused after a limit, login, binary, model or start-up failure |
| `CODEX_OUTPUT_SCHEMA` | `on` | `off` = do not pass `--output-schema`; the JSON is then enforced by the prompt and the validator alone |
| `CODEX_REASONING_EFFORT` | (CLI default) | `minimal`, `low`, `medium`, `high` or `xhigh` |
| `CODEX_PROBE` | `on` | `off` = skip the tiny real run of the start-up check |
| `CODEX_DISABLE_FEATURES` | (none) | extra features to turn off; the default list and every enabled tool-like feature are turned off anyway |
| `CODEX_BIN` | `codex` | only where Codex is spawned: the soji-codex unit, or local runs without `CODEX_SOCKET` |

The Claude variables (`ANTHROPIC_API_KEY`, `AI_MODEL_*`, `AI_EFFORT*`, `AI_VERIFIER`, …) work as before. The verifier
always uses the Claude API and is `skipped` when there is no key or the item does not allow the Claude API.

## Install Codex on the VPS (Pedro)

The server (with the migration `20261208090000_ai_codex_free_retries`) goes first. Then, as root on the VPS:

1. Codex's Linux sandbox runs through bubblewrap: `apt-get install -y bubblewrap`.
   Ubuntu 24.04 has `kernel.apparmor_restrict_unprivileged_userns=1`, so `bwrap` needs an AppArmor profile that lets it
   (and only it) create user namespaces. Do not turn the sysctl off. Install the narrow profile:
   `install -m 644 ops/world-vps/apparmor-soji-bwrap /etc/apparmor.d/soji-bwrap && apparmor_parser -r /etc/apparmor.d/soji-bwrap`.
   Check it is loaded: `aa-status | grep soji-bwrap`. Revert: `apparmor_parser -R /etc/apparmor.d/soji-bwrap && rm /etc/apparmor.d/soji-bwrap`
   (Codex runs then fail their sandbox and Codex stays paused; the worker keeps serving Claude-only items).
   `useradd --system --home-dir /var/lib/soji-codex/home --shell /usr/sbin/nologin soji-codex`. The home is
   `/var/lib/soji-codex/home` (it holds the Codex login); its parent `/var/lib/soji-codex` must belong to `soji-codex`
   too (step 4).
   Then limit who may run `bwrap` (the AppArmor profile above lets any user create user namespaces through it):
   `dpkg-statoverride --update --add root soji-codex 0750 /usr/bin/bwrap` (bwrap becomes 750 root:soji-codex and stays
   so across package upgrades). Check: `ls -l /usr/bin/bwrap` shows `-rwxr-x--- root soji-codex`. Revert:
   `dpkg-statoverride --remove /usr/bin/bwrap && chmod 755 /usr/bin/bwrap`.
2. `npm i -g @openai/codex@0.172.0` (the version the offline checks ran on; pin a newer one only after re-running
   them), then check with `codex --version`. Node and `codex` must be in `/usr/local/bin:/usr/bin:/bin` (the runner's
   PATH): a node installed with nvm under `/root` is not visible to `soji-codex` and the runner will not start.
3. `cp ops/world-vps/soji-codex.socket ops/world-vps/soji-codex@.service ops/world-vps/soji-codex.slice /etc/systemd/system/`,
   `mkdir -p /etc/systemd/system/soji-ai-worker.service.d`,
   `cp ops/world-vps/soji-ai-worker.service.d/codex.conf /etc/systemd/system/soji-ai-worker.service.d/`,
   `systemctl daemon-reload && systemctl enable --now soji-codex.socket`.
   The base `soji-ai-worker.service` does not change.
4. `install -d -o soji-codex -g soji-codex -m 700 /var/lib/soji-codex /var/lib/soji-codex/home` (both directories
   owned by `soji-codex`, mode 700; same as `chown soji-codex: /var/lib/soji-codex` + `chmod 700` on both).
5. Log in once, yourself, with device auth (exactly this command; `env -i` keeps your root environment out):
   `sudo -u soji-codex env -i PATH=/usr/local/bin:/usr/bin:/bin CODEX_HOME=/var/lib/soji-codex/home HOME=/var/lib/soji-codex/home codex login --device-auth`,
   then confirm with the same prefix and `codex login status`. Use one ChatGPT account; the worker never rotates accounts.
6. Make sure `/var/lib/soji-codex/home` has no `AGENTS.md` and no `config.toml` with MCP servers. Runs ignore
   `config.toml` anyway.
7. In `/opt/soji-ai-worker/worker.env`: `AI_PROVIDER=codex` and `CODEX_MODEL=gpt-6.1-sol`. Keep `ANTHROPIC_API_KEY`
   there to have the limit fallback, the verifier, and the Claude route for accounts on the old consent.
8. `systemctl restart soji-ai-worker` and `journalctl -u soji-ai-worker -f`. The start line shows
   `provider=codex(socket …) fallback=claude-api(limit only)`, then `start-up check passed (… features off, no tools
   visible)`. If it shows `codex model … HTTP 400`, the account has no GPT-6.1 Sol access yet: set another
   `CODEX_MODEL` or wait. `codex unsafe` means the installed CLI cannot turn its tools off: pin a CLI version that can.
9. **Privacy check after the first real run.** With a test account, run one preparation with a fictitious CV that
   contains a unique made-up string (for example `Zyxwv Analytics 4711`). When it is ready, as root:
   `grep -rla "Zyxwv Analytics 4711" /var/lib/soji-codex /var/lib/soji-ai* /opt/soji-ai-worker /tmp /var/tmp 2>/dev/null; journalctl -u 'soji-codex@*' -u soji-codex.socket -u soji-ai-worker --since today | grep -ac "Zyxwv"`.
   `-a` reads binary files too (Codex keeps SQLite state; each run's SQLite/log databases go to its own temp dir,
   `sqlite_home`/`log_dir`, deleted after the run). Both must find nothing (no file, count 0). If a file under `/var/lib/soji-codex` matches, stop the worker
   (`AI_PROVIDER` back to `anthropic`) and report it.
10. **Which bwrap runs.** The Codex npm package ships its own copy at
    `…/codex-linux-x64/vendor/x86_64-unknown-linux-musl/codex-resources/bwrap`; the AppArmor profile and the
    statoverride cover only `/usr/bin/bwrap`. During a run with tools (the start-up check, or a preparation), check
    which one starts: `ps -eo pid,user,args | grep [b]wrap`, or attach to the runner with
    `strace -f -e trace=execve -p <pid of the soji-codex@ unit's main process> 2>&1 | grep bwrap`. It must show
    `/usr/bin/bwrap`. If it shows the bundled copy, that is a known gap (not fixed here): report it.
11. **Optional tightening (L2).** The unit leaves `ProtectProc` and `ProtectKernelLogs` out for bwrap's `/proc`
    mount. To try them anyway, one at a time and in this order: add `ProtectProc=invisible` to
    `/etc/systemd/system/soji-codex@.service`, `systemctl daemon-reload && systemctl restart soji-ai-worker`, and keep
    it only if the start-up check passes; then the same with `ProtectKernelLogs=true`. Remove a line again if its
    check fails.

If the start-up check fails with no clear cause, check `TasksMax` first (it counts threads; one run uses about 45-65):
`journalctl -u 'soji-codex@*' --since -10min | grep -i -E "tasks|fork|resource"` and `systemctl show soji-codex.slice -p TasksCurrent,TasksMax`.

If the log shows `codex auth … log in again as soji-codex`, repeat step 5. Items wait in the queue meanwhile; no
attempt is used.

## Switch back to the Claude API only

Remove `AI_PROVIDER` from `worker.env`, or set it to `anthropic`, then run `systemctl restart soji-ai-worker`. Nothing
else changes. Optionally `systemctl disable --now soji-codex.socket`; the Codex login can stay, unused, or you can
delete it with `codex logout` as `soji-codex`.

## Tuning harness (never the Anthropic API)

`scripts/ai-eval/codex-tune.ts` runs the real worker prompts through Codex on 8 fictitious CVs
(`scripts/ai-eval/codex-fixtures.ts`) against public roles from `jobs.snapshot.json`. It writes each answer plus the
deterministic checks to `scripts/ai-eval/codex-out/<stamp>/`, with a `summary.md`. The folder is git-ignored. The
harness refuses to run unless the start-up check passes (the probe makes one tiny real run), it has no fallback, and the
Codex child process never sees `ANTHROPIC_API_KEY`.

```
CODEX_BIN=codex CODEX_MODEL=<model> npx tsx scripts/ai-eval/codex-tune.ts --limit 6 --reask
```
