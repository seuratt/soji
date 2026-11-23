import { NextResponse } from "next/server";
import { cronSecretOk } from "@/lib/cron-auth";
import { usingAppPostgres } from "@/lib/app/db";
import { drainSupportReplies } from "@/lib/app/support-delivery";
import { pruneExternalSupport } from "@/lib/app/support-external";

export const maxDuration = 120;

export async function POST(req: Request) {
  if (!cronSecretOk(req.headers.get("x-cron-secret"), process.env.CRON_SECRET) || usingAppPostgres()) {
    return new NextResponse(null, { status: 404 });
  }
  const pruned = await pruneExternalSupport();
  return NextResponse.json({ ...pruned, ...await drainSupportReplies() });
}
