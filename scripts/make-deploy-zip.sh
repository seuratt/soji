#!/bin/sh
# Builds the Hostinger deploy zip and REFUSES it if it holds any .env file, other private paths, or any secret value.
# Usage: sh scripts/make-deploy-zip.sh ../hiring-deploy-YYYY-MM-DD-name.zip
# Spec ESPECIFICACAO_SUPABASE_APP_FUNDADORES_2026-11-19 §0 rule 3. Secrets live only in the Hostinger environment.
set -eu
OUT="${1:?usage: make-deploy-zip.sh <output.zip>}"
cd "$(dirname "$0")/.."
rm -f "$OUT"
zip -qr "$OUT" . \
  -x '.env' '.env.*' '*/.env' '*/.env.*' '.mcp.json' '*/.mcp.json' '.mail-outbox/*' \
     'node_modules/*' '.next/*' '.git' '.git/*' '*/.git' 'docs/*' '.agents/*' '.claude/*' '.impeccable/*' 'graphify-out/*' 'img/*' \
     'soji-app-agent/*' 'soji-cv-ai/*' 'soji-cv-agent/*' 'soji-scout/*' 'soji-interview-agent/*' \
     'src/generated/*' 'supabase/*' 'tsconfig.tsbuildinfo' 'scripts/.*' '.DS_Store' '*/.DS_Store' 'coverage/*' 'test-results/*'
python3 - "$OUT" <<'PY'
import re, sys, zipfile, pathlib
z = zipfile.ZipFile(sys.argv[1])
names = z.namelist()
# ".git" is a file (not a folder) in git worktrees: it names the local repository path and must never ship.
bad = [n for n in names if re.search(r"(^|/)\.env($|\.)|(^|/)\.git($|/)|(^|/)\.mcp\.json$|^\.mail-outbox/|^docs/|^\.agents/|^\.claude/|^supabase/|^public/axe-local-check\.js$|^soji-[a-z-]+-?agent/|^soji-(cv-ai|scout)/|^src/generated/|^scripts/\.", n)]
# Every value in the local env files that looks secret (keys, passwords, tokens, DB URLs) must not appear in any zipped file.
secrets = []
for f in [".env", ".env.local", ".env.production", ".env.stripe-test"]:
    p = pathlib.Path(f)
    if not p.exists():
        continue
    for line in p.read_text(encoding="utf-8").splitlines():
        m = re.match(r'\s*([A-Z0-9_]+)\s*=\s*"?([^"\n]*)"?\s*$', line)
        if not m or m.group(1).startswith("NEXT_PUBLIC_"):
            continue
        k, v = m.groups()
        # A database on this machine (local Supabase/MySQL with their default passwords) is not a secret.
        if re.search(r"@(127\.0\.0\.1|localhost)([:/]|$)", v):
            continue
        if len(v) >= 12 and re.search(r"KEY|SECRET|PASS|TOKEN|DATABASE_URL|DB_URL|DSN|PRIVATE", k):
            secrets.append((k, v))
            pw = re.search(r"://[^:/]+:([^@]{8,})@", v)
            if pw:
                secrets.append((k + " password", pw.group(1)))
leaks = set()
for n in names:
    if n.endswith("/"):
        continue
    data = z.read(n)
    for k, v in secrets:
        if v.encode() in data:
            leaks.add(f"{k} in {n}")
print(f"zip: {len(names)} entries, {len(secrets)} secret values checked")
if bad or leaks:
    print("REFUSED:")
    for b in bad[:20]:
        print("  private path:", b)
    for l in sorted(leaks)[:20]:
        print("  secret value:", l)
    sys.exit(1)
print("OK: no .env files, no private paths, no secret values")
PY
