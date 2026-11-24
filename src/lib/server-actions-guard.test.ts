import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Every export of a "use server" file is callable from any browser. Helpers that take an account id or an e-mail address
 * from the caller (verification e-mails, one-time tokens) must live in plain modules (src/lib/*), never there.
 */
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("server actions", () => {
  it("do not export mail or token helpers", () => {
    const offenders = files(join(process.cwd(), "src")).filter((f) => {
      const text = readFileSync(f, "utf8");
      return /^["']use server["']/m.test(text.slice(0, 200)) &&
        /export\s+async\s+function\s+(send\w*Verification|issue\w*Token|send\w*Reset|\w*AuthMail)\b/.test(text);
    });
    expect(offenders).toEqual([]);
  });
});
