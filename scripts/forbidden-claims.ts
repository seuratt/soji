/**
 * Fails when product copy promises outcomes the CV check cannot deliver ("passes the ATS", "guaranteed", "X% more interviews"...).
 * Negations such as "cannot promise" are fine. Run: npm run check:claims
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const BANNED: { re: RegExp; why: string }[] = [
  { re: /\bpass(es|ed)? (the |any )?ats\b/i, why: "claims to pass ATS" },
  { re: /\b(beat|bypass|hack|game) (the )?ats\b/i, why: "ATS beating" },
  { re: /\bats[- ]?(score|simulat\w+|compatible score)\b/i, why: "ATS score/simulation" },
  { re: /\bguaranteed?\b(?! (to|that)\b)/i, why: "guarantee wording" },
  { re: /\bgarantid[oa]s?\b|\bgarantizad[oa]s?\b|\bgarantimos\b|\bgarantizamos\b/i, why: "guarantee wording (pt/es)" },
  { re: /\b\d+\s?%\s+(more|mais|más)\s+(interviews|entrevistas)\b/i, why: "interview uplift claim" },
  { re: /\b(get|land|win) (hired|the job)\b/i, why: "hiring promise" },
  { re: /\bconsegue (o )?emprego\b|\bconsigue (el )?empleo\b/i, why: "hiring promise (pt/es)" },
];
const SCOPE = /cv|resume|ats/i;

type Json = string | number | boolean | null | Json[] | { [k: string]: Json };
function* strings(node: Json, path: string): Generator<[string, string]> {
  if (typeof node === "string") yield [path, node];
  else if (Array.isArray(node)) for (let i = 0; i < node.length; i++) yield* strings(node[i], `${path}[${i}]`);
  else if (node && typeof node === "object") for (const [k, v] of Object.entries(node)) yield* strings(v, `${path}.${k}`);
}

const root = join(process.cwd(), "src/messages");
const files = [...readdirSync(join(root, "cv")).map((f) => join(root, "cv", f))];
let bad = 0;
for (const file of files) {
  const data = JSON.parse(readFileSync(file, "utf8")) as Json;
  for (const [path, text] of strings(data, file.replace(process.cwd() + "/", ""))) {
    for (const { re, why } of BANNED) {
      if (re.test(text) && (SCOPE.test(text) || SCOPE.test(path))) {
        console.error(`${path}: ${why}\n  "${text.slice(0, 140)}"`);
        bad++;
      }
    }
  }
}
if (bad) {
  console.error(`\n${bad} forbidden claim(s) found.`);
  process.exit(1);
}
console.log("forbidden-claims: clean");
