import { NextResponse } from "next/server";
import { usingAppPostgres } from "@/lib/app/db";
import { drainDataCleanup } from "@/lib/app/data-cleanup";
import { cronSecretOk } from "@/lib/cron-auth";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

async function handle(req: Request) {
  if (!cronSecretOk(req.headers.get("x-cron-secret"), process.env.CRON_SECRET) || !usingAppPostgres()) {
    return new NextResponse(null, { status: 404 });
  }
  return NextResponse.json(await drainDataCleanup());
}

export const GET = handle;
export const POST = handle;
