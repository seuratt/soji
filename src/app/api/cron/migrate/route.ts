import { NextResponse } from "next/server";
import { cronSecretOk } from "@/lib/cron-auth";
import { runMigrations } from "@/lib/migrate";

export const dynamic = "force-dynamic";

/** Manual trigger for the idempotent schema updates in src/lib/migrate.ts. Protected by the same secret as the cron routes. */
async function handle(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!cronSecretOk(req.headers.get("x-cron-secret"), secret)) return new NextResponse(null, { status: 404 });
  const result = await runMigrations();
  return NextResponse.json(result, { status: result.ok ? 200 : 500 });
}

export const GET = handle;
export const POST = handle;
