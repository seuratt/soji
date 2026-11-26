import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * APP-503: v2 components take every duration and curve from the motion tokens in app-v2.css (PLANO_REDESIGN_UX_UI.md §4.6).
 * app-v2.css itself is where the tokens live, so it is not scanned.
 */
const ROOT = process.cwd();
const V2_DIR = join(ROOT, "src/components/app/v2");

const BANNED: { re: RegExp; what: string }[] = [
  { re: /\bduration-\d+\b/, what: "Tailwind duration-<n>" },
  { re: /(?<![-\w])(?:ease-in-out|ease-linear|ease-in|ease-out)\b(?!-)/, what: "Tailwind/CSS easing keyword" },
  { re: /transition:\s*all\b|\btransition-all\b/, what: "transition all" },
  { re: /\b\d+(?:\.\d+)?ms\b/, what: "literal ms duration" },
  { re: /\b\d*\.?\d+s\b(?=[^a-z])(?=.*(?:transition|animation))/, what: "literal s duration" },
];

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|css)$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
  });
}

export function findRawMotion(files: { path: string; text: string }[]) {
  const hits: string[] = [];
  for (const f of files) {
    f.text.split("\n").forEach((line, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(line)) return; // comments may mention durations
      for (const b of BANNED) if (b.re.test(line)) hits.push(`${f.path}:${i + 1} ${b.what}: ${line.trim()}`);
    });
  }
  return hits;
}

describe("v2 motion only through tokens", () => {
  it("src/components/app/v2 has no raw durations or easings", () => {
    const files = walk(V2_DIR).map((p) => ({ path: p.replace(ROOT + "/", ""), text: readFileSync(p, "utf8") }));
    expect(findRawMotion(files)).toEqual([]);
  });

  it("catches the banned patterns", () => {
    const sample = [
      'className="transition-all duration-200 ease-in-out"',
      "style={{ transition: 'all 150ms' }}",
      "animation: spin 0.7s linear",
    ].join("\n");
    expect(findRawMotion([{ path: "x.tsx", text: sample }]).length).toBeGreaterThanOrEqual(3);
  });

  it("allows token-based motion", () => {
    const ok = "className=\"transition-[background-color] [transition-duration:var(--v2-dur-quick)] [transition-timing-function:var(--v2-ease-out)]\"";
    expect(findRawMotion([{ path: "ok.tsx", text: ok }])).toEqual([]);
  });
});
