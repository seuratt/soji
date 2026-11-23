/**
 * Integration check for CV AI (spec CV IA §12), against a LOCAL database only (refuses anything that is not localhost).
 * Creates a throw-away account, runs: 5 parallel requests → 3 accepted; FAILED does not count; claim → valid result → new version
 * + READY + notification; invalid result ×3 → FAILED with the quota intact; trial account → forbidden in entitlements.
 * Cleans everything up and restores the cv_ai_enabled flag. Run: npx tsx scripts/check-cv-ai.ts
 */
import "dotenv/config";
import { prisma } from "@/lib/prisma";
import { runMigrations } from "@/lib/migrate";
import { setAppSetting } from "@/lib/app/settings";
import { claim, createRequest, quotaUsed, storeResult } from "@/lib/app/cv-ai/service";
import { getEntitlement } from "@/lib/app/entitlements";
import type { CvDoc } from "@/lib/cv/render";

const url = process.env.DATABASE_URL ?? "";
if (!/@(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)) {
  console.error("Refusing to run: DATABASE_URL is not a local database.");
  process.exit(1);
}

const doc: CvDoc = {
  headline: "AI response rater",
  summary: "I rate and review model answers for accuracy and tone across 3 languages.",
  experience: [{ company: "Example Labs", title: "AI Rater", start: "2024-01", end: "Present", bullets: ["Rated 3,000 model answers against a rubric"] }],
  education: [{ institution: "Universidade de Lisboa", degree: "BA Linguistics", year: "2020" }],
  skills: ["Annotation", "Rubrics"],
  languages: [{ language: "Portuguese", level: "Native" }],
  certifications: [],
  links: [],
};
const good = { cv: { ...doc, headline: "AI response rater for model evaluation" }, changes: [{ field: "headline", before: "AI response rater", after: "AI response rater for model evaluation", why: "Clearer." }], notes: [], injectionSuspected: false };
const bad = { ...good, cv: { ...good.cv, summary: "I rated 9,999 answers." } };

let ok = true;
const check = (label: string, cond: boolean) => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${label}`);
  if (!cond) ok = false;
};

async function main() {
  const mig = await runMigrations();
  console.log("migrations:", mig.ok ? "ok" : mig.error, "applied:", mig.applied.join(", ") || "none");
  const prev = await prisma.appSetting.findUnique({ where: { key: "cv_ai_enabled" } });
  const now = new Date();
  const acc = await prisma.academyLearner.create({
    data: { email: `cv-ai-check-${Date.now()}@example.invalid`, name: "CV AI check", plan: "ACTIVE", currentPeriodEnd: new Date(now.getTime() + 20 * 86_400_000), trialUsedAt: now, cvAiConsentAt: now },
  });
  try {
    const off = await createRequest(acc, { versionId: "x", kind: "REVIEW" }, now);
    if (prev?.value !== "true") check("flag off → disabled", !off.ok && off.error === "disabled");
    await setAppSetting("cv_ai_enabled", "true");

    const versions = await Promise.all([0, 1, 2, 3, 4].map((i) => prisma.cvVersion.create({ data: { accountId: acc.id, label: `V${i}`, source: "BASE", locale: "en", doc: doc as object } })));
    const results = await Promise.all(versions.map((v) => createRequest(acc, { versionId: v.id, kind: "REVIEW" }, now)));
    const accepted = results.filter((r) => r.ok).length;
    check(`5 parallel requests → 3 accepted (got ${accepted})`, accepted === 3);
    check("the other 2 → quota", results.filter((r) => !r.ok && r.error === "quota").length === 2);
    check("quotaUsed = 3", (await quotaUsed(acc.id, now)) === 3);

    const firstOk = versions[results.findIndex((r) => r.ok)]!;
    const again = await createRequest(acc, { versionId: firstOk.id, kind: "LANGUAGE", targetLocale: "pt" }, now);
    check("second request on a version in progress → already_pending", !again.ok && again.error === "already_pending");

    // claim: plan check + payload has no contact
    const items = await claim(5, now);
    check(`claim returns the 3 queued items (got ${items.length})`, items.length === 3);
    check("payload has no links and no name/e-mail", items.every((i) => i.doc.links.length === 0 && !JSON.stringify(i).includes(acc.email)));

    // valid result → new version, READY, notification
    const r1 = await storeResult(items[0]!.id, good, now);
    const req1 = await prisma.aiCvRequest.findUnique({ where: { id: items[0]!.id } });
    const v1 = req1?.resultVersionId ? await prisma.cvVersion.findUnique({ where: { id: req1.resultVersionId } }) : null;
    check("valid result → 200 READY with a new AI_REVIEW version", r1.ok && req1?.status === "READY" && v1?.source === "AI_REVIEW" && v1.parentId === req1.versionId);
    check("new version has a score", typeof v1?.score === "number");
    check("notification CV_AI_READY", (await prisma.appNotification.count({ where: { accountId: acc.id, kind: "CV_AI_READY" } })) === 1);

    // invalid result ×3 → FAILED, quota intact (FAILED does not count)
    const id2 = items[1]!.id;
    for (let i = 0; i < 3; i++) {
      if (i > 0) await claim(5, now);
      await storeResult(id2, bad, now);
    }
    const req2 = await prisma.aiCvRequest.findUnique({ where: { id: id2 } });
    check(`invalid ×3 → FAILED (status ${req2?.status}, attempts ${req2?.attempts})`, req2?.status === "FAILED");
    check("FAILED frees a request: quotaUsed = 2", (await quotaUsed(acc.id, now)) === 2);
    const busy = new Set((await prisma.aiCvRequest.findMany({ where: { accountId: acc.id, status: { in: ["QUEUED", "CLAIMED"] } }, select: { versionId: true } })).map((r) => r.versionId));
    const free = versions.find((v) => !busy.has(v.id))!;
    const retry = await createRequest(acc, { versionId: free.id, kind: "REVIEW" }, now);
    check(`…and a new request is accepted${retry.ok ? "" : ` (${retry.error})`}`, retry.ok);

    // plan lost while queued → cancelled on claim
    await prisma.academyLearner.update({ where: { id: acc.id }, data: { plan: "FREE" } });
    await claim(5, now);
    const cancelled = retry.ok ? await prisma.aiCvRequest.findUnique({ where: { id: retry.id } }) : null;
    check("downgrade with a queued request → FAILED plan_changed", cancelled?.status === "FAILED" && cancelled.error === "plan_changed");
    check("the READY version stays", !!v1 && !!(await prisma.cvVersion.findUnique({ where: { id: v1.id } })));

    // trial: entitlements say no
    const trial = getEntitlement({ plan: "TRIAL", trialEndsAt: new Date(now.getTime() + 3 * 86_400_000), trialUsedAt: now, currentPeriodEnd: null, cvChecksMonth: null, cvChecksUsed: 0 }, now);
    check("trial: cvAi view yes, edit no", trial.can("cvAi", "view") && !trial.can("cvAi", "edit"));
  } finally {
    await prisma.aiCvRequest.deleteMany({ where: { accountId: acc.id } });
    await prisma.cvVersion.deleteMany({ where: { accountId: acc.id } });
    await prisma.appNotification.deleteMany({ where: { accountId: acc.id } });
    await prisma.academyLearner.delete({ where: { id: acc.id } });
    if (prev) await setAppSetting("cv_ai_enabled", prev.value);
    else await prisma.appSetting.deleteMany({ where: { key: "cv_ai_enabled" } });
    await prisma.$disconnect();
  }
  console.log(ok ? "\nALL PASS" : "\nSOME CHECKS FAILED");
  process.exit(ok ? 0 : 1);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
