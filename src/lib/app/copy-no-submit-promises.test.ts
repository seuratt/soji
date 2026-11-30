import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Honesty guard (APP-552 QA M16, Lead): SOJI never submits an application for the person; the listing or their own mail app is
 * always the last step. No App copy may say otherwise, in any language.
 */
const FORBIDDEN = [
  /enviamos (a|as) tu(a|as) candidatura/i,
  /submetemos (a|as) tu(a|as) candidatura/i,
  /candidat(á|a)mos-te\b/i,
  /candidatamos por ti/i,
  /n(ó|o)s candidatamo-nos/i,
  /we(['’]ll| will)? (submit|send) (your|the) applications?/i,
  /we apply (for|on behalf of) you/i,
  /we submit\b/i,
  /applies? for you automatically/i,
  /enviamos tu candidatura/i,
  /te postulamos/i,
  /nos postulamos por ti/i,
  /presentamos tu candidatura/i,
  /candidatura autom(á|a)tica/i,
  /auto-?apply/i,
];

const DIR = path.join(process.cwd(), "src/lib/app");
const files = readdirSync(DIR).filter((f) => /^copy.*\.ts$/.test(f) && !f.endsWith(".test.ts"));

function hits() {
  const out: { file: string; text: string }[] = [];
  for (const f of files) {
    for (const m of readFileSync(path.join(DIR, f), "utf8").matchAll(/"([^"\\]|\\.)*"/g)) {
      if (FORBIDDEN.some((re) => re.test(m[0]))) out.push({ file: f, text: m[0].slice(0, 160) });
    }
  }
  return out;
}

describe("copy never promises that SOJI submits applications (APP-552)", () => {
  it("no App copy says we submit, send or apply for the person", () => {
    expect(hits()).toEqual([]);
  });
  it("the guard catches the phrases it is meant to catch", () => {
    for (const s of ['"Enviamos a tua candidatura à empresa."', '"We submit your application for you."', '"Candidatámos-te a 3 vagas."', '"Enviamos tu candidatura hoy."', '"We will send your application."'])
      expect(FORBIDDEN.some((re) => re.test(s)), s).toBe(true);
  });
});
