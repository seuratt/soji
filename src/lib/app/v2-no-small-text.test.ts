import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * APP-502: nothing in the v2 UI is set below 12 px (PLANO_REDESIGN_UX_UI.md §4.3).
 * Looks at every file under src/components/app/v2 and at app-v2.css.
 */
const ROOT = process.cwd();
const V2_DIR = join(ROOT, "src/components/app/v2");
const V2_CSS = join(ROOT, "src/app/(app)/app-v2.css");

const BANNED: { re: RegExp; what: string }[] = [
  { re: /text-\[(?:[0-9]|1[01])(?:\.\d+)?px\]/, what: "Tailwind text-[<12px]" },
  { re: /fontSize\s*[:=]\s*["'{]?\s*(?:[0-9]|1[01])(?:\.\d+)?(?:px)?\b/, what: "fontSize < 12" },
  { re: /font-size\s*:\s*(?:[0-9]|1[01])(?:\.\d+)?px/, what: "CSS font-size < 12px" },
  { re: /\btext-(?:2xs|\[0?\.\d+rem\])/, what: "tiny text utility" },
];

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|css)$/.test(n) ? [p] : [];
  });
}

export function findSmallText(files: { path: string; text: string }[]) {
  const hits: string[] = [];
  for (const f of files) {
    f.text.split("\n").forEach((line, i) => {
      for (const b of BANNED) if (b.re.test(line)) hits.push(`${f.path}:${i + 1} ${b.what}: ${line.trim()}`);
    });
  }
  return hits;
}

describe("v2 has no text below 12 px", () => {
  it("src/components/app/v2 and app-v2.css are clean", () => {
    const files = [...walk(V2_DIR), V2_CSS].filter(existsSync).map((p) => ({ path: p.replace(ROOT + "/", ""), text: readFileSync(p, "utf8") }));
    expect(findSmallText(files)).toEqual([]);
  });

  it("the check catches each banned pattern", () => {
    const bad = [
      'className="text-[11px]"',
      'className="text-[10px] font-medium"',
      "style={{ fontSize: 11 }}",
      "font-size: 10px;",
      'fontSize="10"',
    ];
    for (const line of bad) expect(findSmallText([{ path: "x.tsx", text: line }])).toHaveLength(1);
    expect(findSmallText([{ path: "x.tsx", text: 'className="text-[12px] text-[13px]"' }])).toEqual([]);
    expect(findSmallText([{ path: "x.css", text: "font-size: 12px; font-size: 15px;" }])).toEqual([]);
  });
});
