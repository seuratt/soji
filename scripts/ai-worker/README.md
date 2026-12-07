# SOJI AI worker: providers

The worker (`main.ts`) claims CV, message and cover-letter items from the SOJI server, asks a model, and submits the
answer to the same server checks as always (precheck, forbidden claims, verifier). Usage is recorded per call before
anything else. The full install of the worker itself is in `ops/world-vps/soji-ai-worker.service`.

## Providers

| `AI_PROVIDER` | What runs | Needs |
|---|---|---|
| unset or `anthropic` | The Claude API only. This is the behaviour from before Codex, unchanged. | `ANTHROPIC_API_KEY` |
| `codex` with `ANTHROPIC_API_KEY` | Codex CLI first; the Claude API as the fallback; verifier on Claude Haiku | Codex login + key |
| `codex` without the key | Codex only: no fallback, verifier `skipped` | Codex login |

### How the fallback works (`router.ts`)

- Codex answers with one JSON object that passes the kind's schema: that answer goes on to the server checks.
- Invalid JSON or a schema mismatch: Codex is asked once more, with the validation errors. If the retry also fails, the
  item goes to the Claude API.
- Usage limit, rate limit, expired login, or a binary that does not run: the item goes to the Claude API, and Codex is
  paused (in memory) for `CODEX_COOLDOWN_MS`, 30 min by default. During the pause every item goes straight to the
  Claude API. Once the pause is over, Codex is tried again.
- Timeout or any other Codex error: that item goes to the Claude API. Codex is not paused.
- Once an item has fallen back, its re-asks also go to the Claude API, so one conversation never mixes the two models.
- The Claude API keeps the monthly € cap exactly as before.
- Codex only (no key): a limit, login, timeout or binary failure gives the item back to the queue. The server still caps
  attempts at 3. While Codex is paused the worker claims nothing. An invalid answer after the retry counts as a normal
  "no JSON" attempt.
- Log lines name the task kind, the failure class and the provider switch. They never contain the CV, the message or
  any key.

### Usage records

Codex calls are recorded like every other call, with their tokens, under the model name `codex-<CODEX_MODEL>` (or
`codex-default`). `src/lib/app/ai/pricing.ts` prices every `codex-*` model at 0 €, so these calls show up in the call
counts but never move the € cap or the daily alert. **The server change must be deployed before the worker is switched
to Codex.** Otherwise the server prices `codex-*` as an unknown, expensive model.

### How a Codex run is locked down (`codex.ts`)

`codex exec --json --ephemeral --skip-git-repo-check --ignore-user-config --ignore-rules --sandbox read-only
-c approval_policy="never" -c web_search="disabled" --disable shell_tool --disable unified_exec … --output-schema
<schema> -o <answer file> -`

- The prompt goes in on stdin. The schema and the answer file sit in a private temp dir (mode 700) that is deleted
  after every run. `--ephemeral` keeps Codex from writing session files, so the CV is not stored in `CODEX_HOME`.
- The agent gets no tools: no shell, apps, plugins, browser or web search. It can only answer. When the worker starts,
  it drops any feature name the installed CLI does not know from the disable list, and logs which ones it dropped.
- The child process gets a short allow-listed environment: PATH, HOME, CODEX_HOME, locale and proxy settings.
  `ANTHROPIC_API_KEY`, `APP_AGENT_API_KEY` and `OPENAI_API_KEY` are never passed. An OpenAI key would make Codex bill
  the API instead of the subscription.

## Environment

| Variable | Default | Meaning |
|---|---|---|
| `AI_PROVIDER` | `anthropic` | `codex` = Codex first |
| `CODEX_BIN` | `codex` | CLI path or name on PATH |
| `CODEX_MODEL` | (CLI default) | passed with `-m`; also the name the usage records show |
| `CODEX_TIMEOUT_MS` | `420000` (7 min) | the run is killed after this; allowed range 30 s to 30 min |
| `CODEX_COOLDOWN_MS` | `1800000` (30 min) | how long Codex stays paused after a limit, login or binary failure |
| `CODEX_OUTPUT_SCHEMA` | `on` | `off` = do not pass `--output-schema`; the JSON is then enforced by the prompt and the validator alone |
| `CODEX_REASONING_EFFORT` | (CLI default) | `minimal`, `low`, `medium`, `high` or `xhigh` |
| `CODEX_DISABLE_FEATURES` | `shell_tool,unified_exec,apps,plugins,browser_use,computer_use,image_generation,hooks,memories,multi_agent` | Codex features turned off on every run |
| `CODEX_HOME` | set by the unit: `/var/lib/soji-ai-codex` | where the Codex login lives |

The Claude variables (`ANTHROPIC_API_KEY`, `AI_MODEL_*`, `AI_EFFORT*`, `AI_VERIFIER`, …) work as before. The verifier
always uses the Claude API and is `skipped` when there is no key.

## Install Codex on the VPS (Pedro)

1. As root: `npm i -g @openai/codex`, then check with `codex --version`.
2. Copy the updated `ops/world-vps/soji-ai-worker.service` to `/etc/systemd/system/` and run
   `systemctl daemon-reload`. The unit now creates `/var/lib/soji-ai-codex` (owned by `soji-ai`, mode 700) and sets
   `CODEX_HOME` and `HOME` to it.
3. Create the state dir once, if the unit has not run yet:
   `install -d -o soji-ai -g soji-ai -m 700 /var/lib/soji-ai-codex`.
4. Log in once, yourself, with device auth:
   `sudo -u soji-ai env CODEX_HOME=/var/lib/soji-ai-codex HOME=/var/lib/soji-ai-codex codex login --device-auth`,
   then confirm with `… codex login status`. Use one ChatGPT account; the worker never rotates accounts.
5. Make sure `/var/lib/soji-ai-codex` has no `AGENTS.md` and no `config.toml` with MCP servers. The worker ignores
   `config.toml` anyway.
6. Add `AI_PROVIDER=codex` (and `CODEX_MODEL=…` if you want a fixed model) to `/opt/soji-ai-worker/worker.env`.
   Keep `ANTHROPIC_API_KEY` there to have the fallback.
7. Test with one round: the `systemd-run … main.ts --once` line in the unit file. Then run
   `systemctl restart soji-ai-worker` and `journalctl -u soji-ai-worker -f`. The start line shows
   `provider=codex(…) fallback=claude-api` and the Codex version.

If the log shows `codex auth … the Codex login expired`, repeat step 4.

## Switch back to the Claude API only

Remove `AI_PROVIDER` from `worker.env`, or set it to `anthropic`, then run `systemctl restart soji-ai-worker`. Nothing
else changes. The Codex login can stay where it is, unused, or you can delete it with `codex logout` as the
`soji-ai` user.

## Tuning harness (never the Anthropic API)

`scripts/ai-eval/codex-tune.ts` runs the real worker prompts through Codex on 8 fictitious CVs
(`scripts/ai-eval/codex-fixtures.ts`) against public roles from `jobs.snapshot.json`. It writes each answer plus the
deterministic checks to `scripts/ai-eval/codex-out/<stamp>/`, with a `summary.md`. The folder is git-ignored. The
harness refuses to run unless `CODEX_BIN` works, it has no fallback, and the Codex child process never sees
`ANTHROPIC_API_KEY`.

```
CODEX_BIN=codex CODEX_MODEL=<model> npx tsx scripts/ai-eval/codex-tune.ts --limit 6 --reask
```
