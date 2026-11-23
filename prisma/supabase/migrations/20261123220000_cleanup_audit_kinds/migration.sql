-- APP-124/135 erasure queues the scrub of audit rows already copied to MySQL. The original check only knew cv/auth,
-- so erasing any account with a support ticket failed on PostgreSQL.
ALTER TABLE "AppDataCleanup" DROP CONSTRAINT IF EXISTS "AppDataCleanup_kind_check";
ALTER TABLE "AppDataCleanup" ADD CONSTRAINT "AppDataCleanup_kind_check" CHECK (kind IN ('cv', 'auth', 'supportAudit', 'inviteAudit'));
