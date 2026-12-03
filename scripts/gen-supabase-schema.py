#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Builds prisma/supabase/schema.prisma (Postgres) from prisma/schema.prisma (MySQL) for the tables that move to Supabase
(spec ESPECIFICACAO_SUPABASE_APP_FUNDADORES_2026-11-19 §4.1, task D1). Model and field names stay identical on purpose, so the
same code runs on either client behind APP_DB (task D4). Re-run after every change to the moved models:
    python3 scripts/gen-supabase-schema.py
"""
import re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "prisma/schema.prisma"
OUT = ROOT / "prisma/supabase/schema.prisma"

MOVE = """AcademyLearner AcademyModule AcademyModuleTranslation AcademyStep AcademyStepTranslation AcademyQuestion
AcademyQuestionTranslation AcademyStepProgress AcademyProgress AcademyAttempt AcademyCertificate ProProfile ProCvFile
ProExperience ProEducation ProSkill ProCertificate CvVersion AiCvRequest HumanReview ProApplication ProApplicationEvent
JobAlertPref JobReport MatchFeedback WeeklyMatch WeeklyMatchItem ProWork ProPlatform ProSession FinStatement FinEntry FinGoal CalcSim TaxProfile
PlatformPulse ProReminderCategory ProReminder ProReminderOccurrence InterviewSim ProCredit AppNotification SubEvent
CancelReason ProWaitlist TrialNotice SupportTicket SupportEvent SupportMessage SupportDelivery
SupportExternalRequest AppInvitation ProGrant BillingState ServiceMessage
SupportIncident SupportIncidentTicket SupportIncidentUpdate SupportIncidentNotice SubscriptionChange JobPrep ProGameState ProGameEvent ProGameDaily ProLeague ProLeagueMember ProPeerStat ProReferralCode ProReferral SubscriptionExtension SubscriptionLock AiUsage""".split()

# Fields of moved models that point at tables staying in MySQL (or replaced by Supabase Auth): dropped here.
DROP_FIELDS = {"AcademyLearner": {"sessions", "authTokens", "vouchers", "passwordHash", "failedLogins", "lockedUntil"}}

# MySQL creates an index for every foreign key by itself; Postgres does not (Supabase advisor 0001_unindexed_foreign_keys).
EXTRA_INDEX = {
    "AcademyProgress": ["  @@index([moduleId])"],
    "AcademyQuestion": ["  @@index([moduleId])"],
    "AcademyStepProgress": ["  @@index([stepId])"],
}

# Extra columns that only exist on Supabase.
EXTRA = {
    "AcademyLearner": [
        "  /// Supabase Auth user (auth.users.id). Set at the first Supabase login (spec B8); unique.",
        "  authUserId       String?   @unique @db.Uuid",
        "  appAuthSessions  AppAuthSession[]",
        "  legacyCredential LegacyCredential?",
    ],
    "ProCvFile": [
        "  /// Supabase Storage object (bucket cv-files, encrypted with APP_DATA_KEY before upload; spec C2/C3). fileData stays null there.",
        "  storagePath      String?   @db.VarChar(300)",
        "  sha256           String?   @db.VarChar(64)",
        "  encVersion       Int?",
    ],
}

src = SRC.read_text(encoding="utf-8")
blocks = {m.group(1): m.group(0) for m in re.finditer(r"^(?:///[^\n]*\n)*model (\w+) \{\n.*?\n\}", src, re.S | re.M)}
missing = [m for m in MOVE if m not in blocks]
if missing:
    sys.exit(f"models not found: {missing}")


# Billing history survives account erasure. Founder reservations keep their
# allocated seat when an account is removed, but lose the account link.
ACCOUNT_RELATIONS = {
    name: ("SetNull" if name == "ProWaitlist" else "Cascade")
    for name in MOVE
    if name not in {"SubEvent", "SupportTicket", "AppInvitation", "ProGrant", "SubscriptionExtension"} and re.search(r"^\s+accountId\s+String\??\s", blocks[name], re.M)
}


def convert(name: str, block: str) -> str:
    out = []
    for line in block.split("\n"):
        m = re.match(r"\s+(\w+)\s+(\w+)(\[\]|\?)?", line)
        if m and m.group(1) in DROP_FIELDS.get(name, set()):
            continue
        # MySQL compares e-mails case-insensitively (utf8mb4_unicode_ci); citext keeps that for logins and the founder list.
        if m and m.group(1) == "email" and m.group(2) == "String":
            line = re.sub(r"\s*@db\.VarChar\(\d+\)", "", line)
            line = re.sub(r"(\s+email\s+String\??)", r"\1 @db.Citext", line, count=1)
        line = line.replace("@db.LongText", "@db.Text").replace("@db.MediumText", "@db.Text")
        line = re.sub(r"\s*@db\.LongBlob", "", line)
        # App CV bytes live in Supabase Storage (C3); the column stays only so the same code compiles, always null there.
        if name == "ProCvFile" and m and m.group(1) == "fileData":
            line = re.sub(r"(\s+fileData\s+)Bytes(?!\?)", r"\1Bytes?", line)
        # Every DateTime column as timestamptz(3): Prisma writes UTC either way; this keeps the zone explicit.
        if m and m.group(2) == "DateTime" and "@db." not in line:
            line = re.sub(r"(\s+\w+\s+DateTime\??)", r"\1 @db.Timestamptz(3)", line, count=1)
        out.append(line)
    text = "\n".join(out)
    if name in EXTRA:
        text = text[: text.rindex("\n}")] + "\n\n" + "\n".join(EXTRA[name]) + "\n}"
    if name in ACCOUNT_RELATIONS:
        on_delete = ACCOUNT_RELATIONS[name]
        relation = "AcademyLearner?" if on_delete == "SetNull" else "AcademyLearner"
        extra = [f"  account {relation} @relation(fields: [accountId], references: [id], onDelete: {on_delete})"]
        if not re.search(r"accountId\s+String\??[^\n]*(?:@unique|@id)|@@(?:index|unique)\(\[accountId(?:,|\])", text):
            extra.append("  @@index([accountId])")
        text = text[:text.rindex("\n}")] + "\n\n" + "\n".join(extra) + "\n}"
    if name == "AcademyLearner":
        relations = []
        for model in ACCOUNT_RELATIONS:
            unique = re.search(r"accountId\s+String\??[^\n]*(?:@unique|@id)", blocks[model])
            cardinality = "?" if unique else "[]"
            relations.append(f"  owned{model} {model}{cardinality}")
        text = text[:text.rindex("\n}")] + "\n\n" + "\n".join(relations) + "\n}"
    if name in EXTRA_INDEX:
        text = text[: text.rindex("\n}")] + "\n" + "\n".join(EXTRA_INDEX[name]) + "\n}"
    return text


header = '''// GENERATED by scripts/gen-supabase-schema.py from prisma/schema.prisma — do not edit by hand.
// Supabase (Postgres): SOJI App + Academy + founder list (spec ESPECIFICACAO_SUPABASE_APP_FUNDADORES_2026-11-19 §4.1).

generator client {
  provider = "prisma-client-js"
  output   = "../../src/generated/prisma-supabase"
}

datasource db {
  provider  = "postgresql"
  url       = env("SUPABASE_DB_URL")
  directUrl = env("SUPABASE_DB_DIRECT_URL")
}
'''
# Mirror the public fields used by the app's job listing and scoring.
# MySQL remains the owner. The mirror has no applicant records.
job = re.sub(r"^\s*applications JobApplication\[\]\s*$", "", blocks["Job"], flags=re.M)
job = re.sub(r"\bJob\b", "JobMirror", job).replace("JobTranslation[]", "JobTranslationMirror[]")
translation = re.sub(r"\bJobTranslation\b", "JobTranslationMirror", blocks["JobTranslation"])
translation = re.sub(r"\bJob\b", "JobMirror", translation)
contract_type = re.search(r"^enum ContractType \{.*?^\}", src, re.M | re.S).group(0)
stripe_event = convert("StripeEvent", blocks["StripeEvent"]).replace("model StripeEvent {", "model StripeEventApp {")
stripe_event = stripe_event[:stripe_event.rindex("\n}")] + '\n  @@map("stripe_events")\n}'
app_auth_session = """model AppAuthSession {
  id         String   @id @db.Uuid
  accountId  String
  recovery   Boolean  @default(false)
  createdAt  DateTime @default(now()) @db.Timestamptz(3)
  account    AcademyLearner @relation(fields: [accountId], references: [id], onDelete: Cascade)

  @@index([accountId, recovery, createdAt])
}"""
app_data_cleanup = """model AppDataCleanup {
  id      String   @id
  kind    String
  value   String
  readyAt DateTime @default(now()) @db.Timestamptz(3)

  @@index([readyAt])
}"""
# APP-123 cross-database audit: an App write commits its audit receipt here, in the same PostgreSQL transaction.
# flushAdminAuditOutbox copies each receipt into MySQL AdminAccessLog under the same id (idempotent), then deletes it.
admin_audit_outbox = """model AdminAuditOutbox {
  id         String   @id
  adminEmail String   @db.VarChar(191)
  adminId    String?  @db.VarChar(191)
  accountId  String
  targetType String   @db.VarChar(24)
  capability String?  @db.VarChar(32)
  reason     String?  @db.VarChar(80)
  outcome    String?  @db.VarChar(16)
  action     String   @db.VarChar(16)
  field      String?  @db.VarChar(80)
  at         DateTime @default(now()) @db.Timestamptz(3)

  @@index([at])
  @@index([targetType, accountId])
}"""
# Option B of the cutover (DEC 2026-11-23): the MySQL scrypt hash travels here, is checked once at the first
# Supabase login, then the password is set in Supabase Auth and this row is deleted. Never readable by clients.
legacy_credential = """model LegacyCredential {
  accountId    String   @id
  passwordHash String   @db.VarChar(255)
  migratedAt   DateTime @default(now()) @db.Timestamptz(3)
  account      AcademyLearner @relation(fields: [accountId], references: [id], onDelete: Cascade)
}"""
extra_models = [contract_type, convert("JobMirror", job), convert("JobTranslationMirror", translation), stripe_event,
                app_auth_session, app_data_cleanup, admin_audit_outbox, legacy_credential]

OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(header + "\n" + "\n\n".join([*(convert(n, blocks[n]) for n in MOVE), *extra_models]) + "\n", encoding="utf-8")
print(f"wrote {OUT.relative_to(ROOT)} with {len(MOVE) + len(extra_models) - 1} models")
