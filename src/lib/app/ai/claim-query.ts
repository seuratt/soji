import { appDb, usingAppPostgres } from "@/lib/app/db";
import { consentProviders, JOB_PREP_CONSENT_V1, JOB_PREP_CONSENT_V2, CV_AI_CONSENT_V2, type AiProvider } from "@/lib/app/job-prep/core";
import { itemProviders, type ClaimOffer } from "./routing";

/**
 * Codex provider (R2-m2) · the claim's queue scan, filtered in SQL by the account's consent (one LEFT JOIN on AcademyLearner),
 * so items the offer cannot run are never read at all: no paging, no starvation, one query instead of one lookup per row.
 * The filter only narrows; the claim still re-checks every row in code before leasing it (consent may change in between).
 *
 * Rows always returned (they are leased and failed by the claim, as before): no account, no consent, an unknown text.
 * R2-m1 · rows waiting out a free-retry back-off (`retryAfter` in the future) are not returned.
 */
const flag = (b: boolean) => (b ? 1 : 0);
/** Which job-prep consent texts the offer can serve now (the "none" bucket is always returned). */
function jobPrepBuckets(offer: ClaimOffer, capped: boolean, codexOn: boolean) {
  const can = (v: string) => itemProviders(consentProviders({ jobPrepConsentAt: new Date(0), jobPrepConsentVersion: v }, codexOn), offer, capped).length > 0;
  return { v1: flag(can(JOB_PREP_CONSENT_V1)), v2: flag(can(JOB_PREP_CONSENT_V2)) };
}

export async function queuedJobPrepIds(o: { offer: ClaimOffer; capped: boolean; codexOn: boolean; now: Date; take: number }): Promise<string[]> {
  const { v1, v2 } = jobPrepBuckets(o.offer, o.capped, o.codexOn);
  const rows = usingAppPostgres()
    ? await appDb().$queryRaw<{ id: string }[]>`
        SELECT j.id FROM "JobPrep" j LEFT JOIN "AcademyLearner" a ON a.id = j."accountId"
        WHERE j.status = 'QUEUED' AND (j."retryAfter" IS NULL OR j."retryAfter" <= ${o.now})
          AND (a.id IS NULL OR a."jobPrepConsentAt" IS NULL OR COALESCE(a."jobPrepConsentVersion", '') NOT IN (${JOB_PREP_CONSENT_V1}, ${JOB_PREP_CONSENT_V2})
            OR (${v1}::int = 1 AND a."jobPrepConsentVersion" = ${JOB_PREP_CONSENT_V1})
            OR (${v2}::int = 1 AND a."jobPrepConsentVersion" = ${JOB_PREP_CONSENT_V2}))
        ORDER BY j."createdAt" ASC, j.id ASC LIMIT ${o.take}::int`
    : await appDb().$queryRaw<{ id: string }[]>`
        SELECT j.id FROM JobPrep j LEFT JOIN AcademyLearner a ON a.id = j.accountId
        WHERE j.status = 'QUEUED' AND (j.retryAfter IS NULL OR j.retryAfter <= ${o.now})
          AND (a.id IS NULL OR a.jobPrepConsentAt IS NULL OR COALESCE(a.jobPrepConsentVersion, '') NOT IN (${JOB_PREP_CONSENT_V1}, ${JOB_PREP_CONSENT_V2})
            OR (${v1} = 1 AND a.jobPrepConsentVersion = ${JOB_PREP_CONSENT_V1})
            OR (${v2} = 1 AND a.jobPrepConsentVersion = ${JOB_PREP_CONSENT_V2}))
        ORDER BY j.createdAt ASC, j.id ASC LIMIT ${o.take}`;
  return rows.map((r) => r.id);
}

export async function queuedCvAiIds(o: { offer: ClaimOffer; capped: boolean; codexOn: boolean; now: Date; take: number }): Promise<string[]> {
  const { v1, v2 } = jobPrepBuckets(o.offer, o.capped, o.codexOn);
  const can = (p: AiProvider[]) => flag(itemProviders(p, o.offer, o.capped).length > 0);
  // REVIEW/LANGUAGE: the new CV-AI text (switch on) → Codex and Claude; anything else → Claude only.
  const cvNew = flag(o.codexOn) && can(["codex", "anthropic"]);
  const cvOld = can(["anthropic"]);
  const on = flag(o.codexOn);
  const rows = usingAppPostgres()
    ? await appDb().$queryRaw<{ id: string }[]>`
        SELECT r.id FROM "AiCvRequest" r LEFT JOIN "AcademyLearner" a ON a.id = r."accountId"
        WHERE r.status = 'QUEUED' AND (r."retryAfter" IS NULL OR r."retryAfter" <= ${o.now})
          AND (a.id IS NULL
            OR (r.kind = 'CREATE' AND (a."jobPrepConsentAt" IS NULL OR COALESCE(a."jobPrepConsentVersion", '') NOT IN (${JOB_PREP_CONSENT_V1}, ${JOB_PREP_CONSENT_V2})
              OR (${v1}::int = 1 AND a."jobPrepConsentVersion" = ${JOB_PREP_CONSENT_V1})
              OR (${v2}::int = 1 AND a."jobPrepConsentVersion" = ${JOB_PREP_CONSENT_V2})))
            OR (r.kind <> 'CREATE' AND (
              (${cvNew}::int = 1 AND ${on}::int = 1 AND a."cvAiConsentAt" IS NOT NULL AND COALESCE(a."cvAiConsentVersion", '') = ${CV_AI_CONSENT_V2})
              OR (${cvOld}::int = 1 AND NOT (${on}::int = 1 AND a."cvAiConsentAt" IS NOT NULL AND COALESCE(a."cvAiConsentVersion", '') = ${CV_AI_CONSENT_V2})))))
        ORDER BY r."createdAt" ASC, r.id ASC LIMIT ${o.take}::int`
    : await appDb().$queryRaw<{ id: string }[]>`
        SELECT r.id FROM AiCvRequest r LEFT JOIN AcademyLearner a ON a.id = r.accountId
        WHERE r.status = 'QUEUED' AND (r.retryAfter IS NULL OR r.retryAfter <= ${o.now})
          AND (a.id IS NULL
            OR (r.kind = 'CREATE' AND (a.jobPrepConsentAt IS NULL OR COALESCE(a.jobPrepConsentVersion, '') NOT IN (${JOB_PREP_CONSENT_V1}, ${JOB_PREP_CONSENT_V2})
              OR (${v1} = 1 AND a.jobPrepConsentVersion = ${JOB_PREP_CONSENT_V1})
              OR (${v2} = 1 AND a.jobPrepConsentVersion = ${JOB_PREP_CONSENT_V2})))
            OR (r.kind <> 'CREATE' AND (
              (${cvNew} = 1 AND ${on} = 1 AND a.cvAiConsentAt IS NOT NULL AND COALESCE(a.cvAiConsentVersion, '') = ${CV_AI_CONSENT_V2})
              OR (${cvOld} = 1 AND NOT (${on} = 1 AND a.cvAiConsentAt IS NOT NULL AND COALESCE(a.cvAiConsentVersion, '') = ${CV_AI_CONSENT_V2})))))
        ORDER BY r.createdAt ASC, r.id ASC LIMIT ${o.take}`;
  return rows.map((r) => r.id);
}
