import { NextResponse } from "next/server";
import { getExperimentConfig } from "@/lib/experiments";

export const dynamic = "force-dynamic";

/** Which experiments are on and their split. Public and tiny; cached for a minute at the edge. */
export async function GET() {
  return NextResponse.json(await getExperimentConfig(), { headers: { "cache-control": "public, s-maxage=60, stale-while-revalidate=300" } });
}
