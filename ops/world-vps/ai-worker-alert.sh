#!/bin/sh
# APP-556 fix round 1 (I8) · called by soji-ai-worker-alert@.service when the AI worker unit fails.
# Reads SOJI_BASE_URL and APP_AGENT_API_KEY from the worker env file (root only) and POSTs to /api/app/agent/ai/alert, which
# e-mails the owner. The key goes to curl through stdin (--config -), so it never appears in argv or `ps`.
set -eu
UNIT="${1:-soji-ai-worker.service}"
ENV_FILE="${SOJI_AI_ENV:-/opt/soji-ai-worker/worker.env}"
# Last exit status and result, for the e-mail (short, no log lines).
RESULT="$(systemctl show -p Result --value "$UNIT" 2>/dev/null || echo unknown)"
STATUS="$(systemctl show -p ExecMainStatus --value "$UNIT" 2>/dev/null || echo "?")"
case "$STATUS" in
  2) REASON="missing configuration (exit 2)" ;;
  3) REASON="the provider rejected the API key (exit 3)" ;;
  *) REASON="${RESULT} (exit ${STATUS})" ;;
esac
(
  set -a
  # shellcheck disable=SC1090
  . "$ENV_FILE"
  set +a
  printf 'url = "%s/api/app/agent/ai/alert"\nheader = "authorization: Bearer %s"\nheader = "content-type: application/json"\n' "${SOJI_BASE_URL%/}" "$APP_AGENT_API_KEY" |
    curl --silent --show-error --fail --max-time 20 --config - --data "{\"reason\":\"${REASON}\",\"unit\":\"${UNIT}\"}" >/dev/null
)
