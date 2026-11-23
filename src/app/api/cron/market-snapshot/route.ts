import { NextResponse } from "next/server";
import { cronSecretOk } from "@/lib/cron-auth";
import { buildSnapshot, getSnapshot } from "@/lib/cv/market/snapshot";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Same secret as the other cron routes. POST starts a refresh in the background (it takes minutes) and answers at once; GET says how old the last one is. */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!cronSecretOk(req.headers.get("x-cron-secret"), secret)) return new NextResponse(null, { status: 404 });
  void buildSnapshot().catch((e) => console.error("market snapshot failed", e instanceof Error ? e.message : e));
  return NextResponse.json({ ok: true, started: true }, { status: 202 });
}

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!cronSecretOk(req.headers.get("x-cron-secret"), secret)) return new NextResponse(null, { status: 404 });
  const s = await getSnapshot();
  return NextResponse.json({ ok: true, updatedAt: s?.updatedAt ?? null, total: s?.total ?? 0 });
}
