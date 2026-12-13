import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ACCOUNT_TABLES, readEmailPrefs } from "./account-data";

describe("account data", () => {
  it.each(["prisma/schema.prisma", "prisma/supabase/schema.prisma"])("%s covers accountId models in export/delete", (file) => {
    const schema = readFileSync(path.join(process.cwd(), file), "utf8");
    const models = [...schema.matchAll(/model (\w+) \{([\s\S]*?)\n\}/g)].filter((m) => /\n\s+accountId\s+String/.test(m[2]!)).map((m) => m[1]!);
    // SubEvent and AdminAccessLog are kept on purpose (legal retention / audit); they hold no profile data.
    // ProWaitlist is its own sign-up by e-mail: deleting the account only clears its accountId link.
    // Live Auth session identifiers are explicitly revoked on deletion and excluded from the personal-data bundle.
    // AdminAuditOutbox holds operator audit receipts on their way to AdminAccessLog; erasure scrubs their references.
    // LegacyCredential is a migrated password hash: deleted with the account, never exported.
    const kept = new Set(["SubEvent", "AdminAccessLog", "ProWaitlist", "AppAuthSession", "AdminAuditOutbox", "LegacyCredential"]);
    const covered = new Set(ACCOUNT_TABLES.map((t) => t[0]!.toUpperCase() + t.slice(1)));
    for (const m of models) if (!kept.has(m)) expect(covered.has(m), `${m} missing from ACCOUNT_TABLES`).toBe(true);
  });
  it("e-mail prefs default to on", () => {
    expect(readEmailPrefs(null)).toEqual({ reminders: true, weeklyMatch: true, tips: true });
    expect(readEmailPrefs({ reminders: false })).toEqual({ reminders: false, weeklyMatch: true, tips: true });
  });
});
