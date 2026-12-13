import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Honesty guard (R8, APP-531 QA I1/I2): the App copy must not promise an e-mail that no code sends. Any sentence that
 * says "we will e-mail you" is either removed or listed here with the code that sends that e-mail. `copy-trial-emails.ts`
 * is the e-mail content itself and is not scanned.
 */
const FORBIDDEN = [
  /enviamos-te (um|outro) e-?mail/i,
  /avisamos-te (no sino e )?por e-?mail/i,
  /we(['’]ll| will) e-?mail you/i,
  /we e-?mail you/i,
  /te (avisaremos|enviaremos|avisamos)[^."]*(e-?mail|correo)/i,
];

/** file → snippet that is allowed, with the code that backs it. */
const ALLOWED: { file: string; snippet: string; backedBy: string }[] = [
  { file: "copy-founder.ts", snippet: "72 hours to subscribe begin", backedBy: "src/lib/app/trial-notices.ts (founder window notice e-mail)" },
  { file: "copy-founder.ts", snippet: "começarem as 72 horas", backedBy: "src/lib/app/trial-notices.ts (founder window notice e-mail)" },
  { file: "copy-founder.ts", snippet: "empiecen las 72 horas", backedBy: "src/lib/app/trial-notices.ts (founder window notice e-mail)" },
  { file: "copy-jobprep.ts", snippet: "no sino e por email", backedBy: "src/lib/app/job-prep/service.ts (sendTransactional when a preparation is ready)" },
  { file: "copy-jobprep.ts", snippet: "campana y por", backedBy: "src/lib/app/job-prep/service.ts (sendTransactional when a preparation is ready)" },
  { file: "copy-jobs.ts", snippet: "no sino e por email", backedBy: "src/lib/app/job-prep/service.ts (sendTransactional when a preparation is ready)" },
  { file: "copy-jobs.ts", snippet: "campana y por", backedBy: "src/lib/app/job-prep/service.ts (sendTransactional when a preparation is ready)" },
  { file: "copy-apply-v2.ts", snippet: "no sino e por email", backedBy: "src/lib/app/job-prep/service.ts (sendTransactional when a preparation is ready, APP-552 dialog)" },
  { file: "copy-apply-v2.ts", snippet: "campana y por", backedBy: "src/lib/app/job-prep/service.ts (sendTransactional when a preparation is ready, APP-552 dialog)" },  { file: "copy-onda-c.ts", snippet: "we e-mail you the new roles that fit you", backedBy: "src/lib/app/alerts-run.ts (job alerts: weekly on the free plan with Onda A, daily on Pro)" },
];

const DIR = path.join(process.cwd(), "src/lib/app");
const files = readdirSync(DIR).filter((f) => /^copy.*\.ts$/.test(f) && !f.endsWith(".test.ts") && f !== "copy-trial-emails.ts");

function hits() {
  const out: { file: string; line: string }[] = [];
  for (const f of files) {
    const src = readFileSync(path.join(DIR, f), "utf8");
    for (const raw of src.split("\n")) {
      // Each copy string separately, so one allowed sentence does not excuse another on the same line.
      for (const m of raw.matchAll(/"([^"\\]|\\.)*"/g)) {
        const s = m[0];
        if (!FORBIDDEN.some((re) => re.test(s))) continue;
        if (ALLOWED.some((a) => a.file === f && s.includes(a.snippet))) continue;
        out.push({ file: f, line: s.slice(0, 160) });
      }
    }
  }
  return out;
}

describe("copy never promises an e-mail that no code sends (R8)", () => {
  it("no unbacked e-mail promise in the App copy", () => {
    expect(hits()).toEqual([]);
  });

  it("the guard catches the phrases it is meant to catch", () => {
    for (const s of ['"Entra na lista de espera e avisamos-te por e-mail."', '"Payments open soon. We will e-mail you as soon as you can."', '"Te avisaremos por e-mail."', '"Enviamos-te um e-mail assim que puderes."'])
      expect(FORBIDDEN.some((re) => re.test(s)), s).toBe(true);
  });

  it("every allowed sentence still exists (no stale whitelist)", () => {
    for (const a of ALLOWED) expect(readFileSync(path.join(DIR, a.file), "utf8").includes(a.snippet), `${a.file}: ${a.snippet}`).toBe(true);
  });
});
