"use server";

import { getCv } from "@/lib/app/cv-storage";
import { appDb } from "@/lib/app/db";
import { currentAccess } from "@/lib/app/entitlements-server";
import { FREE_CV_CHECKS_PER_MONTH } from "@/lib/app/entitlements";
import { releaseCvCheck, reserveCvCheck } from "@/lib/app/cv-check-quota";
import { createRateLimiter } from "@/lib/rate-limit";
import { extractFile, ExtractError } from "@/lib/cv/extract";
import { analyzeCv } from "@/lib/cv/analyze";
import { CATEGORY_KEY, QUALITY_CATEGORIES } from "@/lib/cv/score";
import { ruleText, fill } from "@/lib/cv/i18n";
import { isTargetField, AI_ROLES, REMOTE_ROLES } from "@/lib/cv/constants";
import { appLocale } from "@/lib/app/copy";

/**
 * CV check inside the app (APP-062): the CV Review's rule engine (analyzeCv), no AI. Free plan: 3 checks per calendar month (UTC);
 * paid plans: unlimited. Nothing about the result is stored; only the counter moves. The file is either uploaded now or the
 * CV kept in the profile (ProCvFile).
 */
export type CheckFinding = { id: string; severity: "critical" | "warning" | "info"; title: string; why: string; fix: string };
export type CheckResult =
  | { ok: true; score: number; categories: { key: string; score: number; max: number }[]; findings: CheckFinding[]; left: number | "unlimited" }
  | { ok: false; error: "signed_out" | "limit" | "no_file" | "rate_limited" | "file_too_large" | "invalid_file_type" | "file_unreadable" | "file_encrypted" };

const MAX_FILE = 5 * 1024 * 1024;
const limiter = createRateLimiter({ limit: 20, windowMs: 3_600_000, globalLimit: 1000 });
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

export async function runCvCheck(fd: FormData): Promise<CheckResult> {
  const { account, ent } = await currentAccess();
  if (!account) return { ok: false, error: "signed_out" };
  if (!ent.can("cvCheck", "edit")) return { ok: false, error: "limit" };
  if (!limiter.check(account.id).ok) return { ok: false, error: "rate_limited" };

  let data: Uint8Array | null = null;
  let fileName: string | null = null;
  const file = fd.get("file");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_FILE) return { ok: false, error: "file_too_large" };
    data = new Uint8Array(await file.arrayBuffer());
    fileName = file.name;
  } else if (fd.get("useProfile") === "1") {
    try {
      const kept = await getCv(account.id);
      if (kept) {
        data = new Uint8Array(kept.fileData);
        fileName = kept.fileName;
      }
    } catch {
      return { ok: false, error: "file_unreadable" };
    }
  }
  if (!data) return { ok: false, error: "no_file" };

  const profile = await appDb().proProfile.findUnique({ where: { accountId: account.id }, select: { targetField: true, country: true, targetRoles: true } });
  const roles = arr<string>(profile?.targetRoles);
  const ai = roles.some((r) => (AI_ROLES as readonly string[]).includes(r));
  const remote = roles.some((r) => (REMOTE_ROLES as readonly string[]).includes(r));
  // Free plan: take the slot atomically before running (QA I2), and give it back only if the check does not run.
  const now = new Date();
  let left: number | "unlimited" = "unlimited";
  if (!ent.paid) {
    const slot = await reserveCvCheck(account.id, now);
    if (!slot.ok) return { ok: false, error: "limit" };
    left = Math.max(0, FREE_CV_CHECKS_PER_MONTH - slot.used);
  }
  let ran = false;
  try {
    const { type, result } = await extractFile(data);
    const a = analyzeCv(result, {
      field: profile?.targetField && isTargetField(profile.targetField) ? profile.targetField : "other_expert",
      country: profile?.country ?? "",
      fileType: type,
      fileName,
      fileSize: data.length,
      goal: ai && remote ? "both" : ai ? "ai_training" : remote ? "remote_general" : null,
    });
    ran = true;
    const l = appLocale(account.locale);
    const order = { critical: 0, warning: 1, info: 2 } as const;
    const findings = a.findings
      .filter((f) => !f.advisory)
      .sort((x, y) => order[x.severity] - order[y.severity] || y.penalty - x.penalty)
      .slice(0, 8)
      .flatMap((f) => {
        const t = ruleText(l, f.id);
        if (!t) return [];
        const p = (f.params ?? {}) as Record<string, string | number>;
        return [{ id: f.id, severity: f.severity, title: fill(t.title, p), why: fill(t.why, p), fix: fill(t.fix, p) }];
      });
    return {
      ok: true,
      score: a.score,
      categories: QUALITY_CATEGORIES.map((c) => ({ key: CATEGORY_KEY[c], score: a.categories[c].score, max: a.categories[c].max })),
      findings,
      left,
    };
  } catch (e) {
    if (!ent.paid && !ran) await releaseCvCheck(account.id, now).catch(() => {});
    if (e instanceof ExtractError) return { ok: false, error: e.code };
    console.error("[app] cv check failed", process.version, e instanceof Error ? `${e.name}: ${e.message}\n${e.stack?.split("\n").slice(0, 4).join("\n")}` : e);
    return { ok: false, error: "file_unreadable" };
  }
}
