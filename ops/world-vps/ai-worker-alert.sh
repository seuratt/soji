#!/bin/sh
# APP-556 · called by soji-ai-worker-alert@.service when the AI worker unit fails. POSTs to /api/app/agent/ai/alert, which
# e-mails the owner (unit name and exit code only, no personal data).
# Round 2 (R2-M4): the env file is NEVER sourced (it is systemd format, and this runs as root): only the two values needed
# are read as plain text. ANTHROPIC_API_KEY is never read, so it never reaches curl's environment. The agent key goes to curl
# through stdin (--config -), so it never appears in argv or `ps`.
set -eu
UNIT="${1:-soji-ai-worker.service}"
ENV_FILE="${SOJI_AI_ENV:-/opt/soji-ai-worker/worker.env}"
# Last value of KEY=value (no shell expansion; surrounding quotes removed).
value() { sed -n "s/^[[:space:]]*$1=//p" "$ENV_FILE" | tail -n 1 | sed -e 's/^"\(.*\)"$/\1/' -e "s/^'\(.*\)'$/\1/"; }
BASE_URL="$(value SOJI_BASE_URL)"
AGENT_KEY="$(value APP_AGENT_API_KEY)"
[ -n "$BASE_URL" ] && [ -n "$AGENT_KEY" ] || { echo "soji-ai-worker-alert: SOJI_BASE_URL or APP_AGENT_API_KEY missing" >&2; exit 1; }
case "$BASE_URL" in https://*|http://localhost*|http://127.0.0.1*) ;; *) echo "soji-ai-worker-alert: unexpected SOJI_BASE_URL" >&2; exit 1 ;; esac
# R3-M4 (cosmetic): without systemctl (or no answer) the reason says so instead of "unknown (exit )".
if command -v systemctl >/dev/null 2>&1; then
  RESULT="$(systemctl show -p Result --value "$UNIT" 2>/dev/null || true)"
  STATUS="$(systemctl show -p ExecMainStatus --value "$UNIT" 2>/dev/null || true)"
else
  RESULT=""
  STATUS=""
fi
case "$STATUS" in
  2) REASON="missing configuration (exit 2)" ;;
  3) REASON="the provider rejected the API key (exit 3)" ;;
  "") REASON="${RESULT:-stopped} (exit code not available)" ;;
  *) REASON="${RESULT:-stopped} (exit ${STATUS})" ;;
esac
# Only safe characters go into the JSON body.
REASON="$(printf '%s' "$REASON" | tr -cd 'A-Za-z0-9 ():._-')"
UNIT_SAFE="$(printf '%s' "$UNIT" | tr -cd 'A-Za-z0-9@._-')"
printf 'url = "%s/api/app/agent/ai/alert"\nheader = "authorization: Bearer %s"\nheader = "content-type: application/json"\n' "${BASE_URL%/}" "$AGENT_KEY" |
  env -i PATH=/usr/bin:/bin curl --silent --show-error --fail --max-time 20 --config - --data "{\"reason\":\"${REASON}\",\"unit\":\"${UNIT_SAFE}\"}" >/dev/null
