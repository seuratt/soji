import { safeAuthNext } from "@/lib/app/auth-helpers";
import { NextRequest, NextResponse } from "next/server";
import { inviteCodeFromCookie, recordReferralSignup } from "@/lib/app/gamification/phase2-service";
import { senderIp } from "@/lib/academy/session";
import { acceptAuthSession, authAreaPath, authOrigin, usingSupabaseAuth } from "@/lib/app/supabase-auth";
import { supabaseServer } from "@/lib/supabase/server";
import { importSavedJobs } from "@/lib/app/saved-import";
import { setAppHint } from "@/lib/app/hint-cookie";

export async function GET(req: NextRequest) {
  if (!usingSupabaseAuth()) return new NextResponse(null, { status: 404 });
  const origin = authOrigin();
  const params = req.nextUrl.searchParams;
  const requested = params.get("locale");
  const locale = requested === "pt" || requested === "es" ? requested : "en";
  const area = params.get("area") === "academy" ? "academy" : "app";
  const flow = params.get("flow");
  const code = params.get("code");
  const token = params.get("token_hash");
  const redirect = (path: string) => NextResponse.redirect(new URL(path, origin), {
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
  const invalid = () => redirect(authAreaPath(locale, area, "/login?auth=error"));
  if (!code && !token) return invalid();
  if (flow !== "signup" && flow !== "recovery" && flow !== "oauth") return invalid();
  if (token && (code || flow === "oauth")) return invalid();

  const client = await supabaseServer();
  const result = code
    ? await client.auth.exchangeCodeForSession(code)
    : await client.auth.verifyOtp({ token_hash: token!, type: flow === "recovery" ? "recovery" : "signup" });
  if (result.error || !result.data.session) return invalid();
  const recovery = "redirectType" in result.data ? result.data.redirectType === "recovery" : flow === "recovery";
  if (recovery !== (flow === "recovery")) {
    await client.auth.signOut({ scope: "local" });
    return invalid();
  }

  const account = await acceptAuthSession(result.data.session, locale, area, recovery);
  if (!account) {
    await client.auth.signOut({ scope: "local" });
    return invalid();
  }
  if (recovery) return redirect(authAreaPath(locale, area, "/reset/auth"));
  if (area === "app") {
    // APP-554 F2-I5: Supabase Auth and social sign-up keep the invite (cookie from the landing); only a just-created account.
    if (Date.now() - account.createdAt.getTime() < 15 * 60_000) await recordReferralSignup(account.id, await inviteCodeFromCookie(), { ip: await senderIp().catch(() => null), device: null }).catch(() => undefined);
    await setAppHint();
    await importSavedJobs(account).catch(() => console.error("[app] saved import failed"));
  }
  const next = flow === "oauth" && safeAuthNext(params.get("next"));
  return redirect(next || authAreaPath(locale, area, area === "academy" ? "/me" : flow === "signup" ? (account.entryJobSlug ? "/prepare" : "/onboarding") : ""));
}
