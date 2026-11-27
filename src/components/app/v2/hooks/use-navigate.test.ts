import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * APP-545 QA M1 · v2 code navigates with `useNavigate()` (announces the navigation to the shell) — never
 * `router.push`/`router.replace` directly. Whitelist: the hook itself, shallow URL layers, and the onboarding flow
 * (outside the App shell, no pending overlay there).
 */
const ROOT = join(process.cwd(), "src/components/app/v2");
const ALLOW = new Set(["hooks/use-navigate.ts", "hooks/use-url-layer.ts", "screens/onboarding/onboarding-screen.tsx"]);

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return files(p);
    return /\.(ts|tsx)$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
  });
}

describe("useNavigate guard (APP-545)", () => {
  it("no v2 file calls router.push/replace directly outside the whitelist", () => {
    const offenders = files(ROOT)
      .map((p) => relative(ROOT, p))
      .filter((rel) => !ALLOW.has(rel))
      .filter((rel) => /\brouter\.(push|replace)\(/.test(readFileSync(join(ROOT, rel), "utf8")));
    expect(offenders).toEqual([]);
  });
});
