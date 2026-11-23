"use server";

import { getLearner, senderIp } from "@/lib/academy/session";
import { appVisible } from "@/lib/app/gate";
import { acceptAppInvitation, checkAppInvitation } from "@/lib/app/invitations";
import { createRateLimiter } from "@/lib/rate-limit";

const limiter = createRateLimiter({ limit: 25, windowMs: 15 * 60_000, globalLimit: 3_000 });

export async function inspectInvitation(form: FormData) {
  const token = form instanceof FormData ? form.get("token") : null;
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token) || !(await appVisible())) return "invalid";
  return checkAppInvitation(token, (await getLearner())?.id);
}

export async function redeemInvitation(form: FormData) {
  const token = form instanceof FormData ? form.get("token") : null;
  if (!(await appVisible()) || typeof token !== "string") return { result: "invalid", signedIn: false } as const;
  if (!limiter.check(await senderIp()).ok) return { result: "rate_limited", signedIn: false } as const;
  const account = await getLearner();
  const result = await acceptAppInvitation(token, String(form.get("password") ?? ""), form.get("terms") === "on", account?.id);
  return { result, signedIn: !!account };
}
