import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/** APP-507 (decision R2.3): v2 never uses the browser confirm dialog; it uses useUndoable or the brand AlertDialog. */
const V2_DIR = join(process.cwd(), "src/components/app/v2");

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
  });
}

export function findConfirm(files: { path: string; text: string }[]) {
  const hits: string[] = [];
  for (const f of files)
    f.text.split("\n").forEach((line, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
      if (/\bwindow\.confirm\b|(?<![\w.])confirm\s*\(/.test(line)) hits.push(`${f.path}:${i + 1}: ${line.trim()}`);
    });
  return hits;
}

describe("v2 has no window.confirm (APP-507)", () => {
  it("src/components/app/v2 never calls confirm()", () => {
    const files = walk(V2_DIR).map((p) => ({ path: p.replace(process.cwd() + "/", ""), text: readFileSync(p, "utf8") }));
    expect(findConfirm(files)).toEqual([]);
  });
  it("catches the patterns", () => {
    expect(findConfirm([{ path: "x.tsx", text: "if (window.confirm(c.remove)) go();" }])).toHaveLength(1);
    expect(findConfirm([{ path: "y.tsx", text: "  confirm(msg) && del();" }])).toHaveLength(1);
    expect(findConfirm([{ path: "z.tsx", text: "onConfirm={() => run()}\nconst confirmLabel = 'x';" }])).toHaveLength(0);
  });
});
