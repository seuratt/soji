import { NextResponse } from "next/server";
import { cronSecretOk } from "@/lib/cron-auth";
import { flushAdminAuditOutbox } from "@/lib/admin/app-audit";
import { drainDataCleanup } from "@/lib/app/data-cleanup";
import { drainSupportReplies } from "@/lib/app/support-delivery";
import { pruneExternalSupport } from "@/lib/app/support-external";
import { drainSignupApology } from "@/lib/app/signup-apology";

export const maxDuration = 120;

export async function POST(req: Request) {
  if (!cronSecretOk(req.headers.get("x-cron-secret"), process.env.CRON_SECRET)) {
    return new NextResponse(null, { status: 404 });
  }
  const pruned = await pruneExternalSupport();
  const replies = await drainSupportReplies();
  // PostgreSQL backend: copy pending audit receipts to MySQL and retry erasure clean-ups. No-ops on MySQL.
  const audit = await flushAdminAuditOutbox(500);
  const cleanup = await drainDataCleanup();
  // One-off apology e-mail (2026-12-09); a no-op once its list is empty.
  const apology = await drainSignupApology().catch(() => ({ apologySent: 0, apologyFailed: 0 }));
  return NextResponse.json({ ...pruned, ...replies, auditCopied: audit.copied, cleanupRemoved: cleanup.removed, ...apology });
}
