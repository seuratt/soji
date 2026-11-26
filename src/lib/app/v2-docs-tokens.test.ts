import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * APP-541 · The reference document (docs/design-system/SOJI_APP_UI.md) stays in sync with the library:
 * every source file of src/components/app/v2/ui has a section, and the document and app-v2.css name the same tokens.
 */
const ROOT = process.cwd();
const DOC = readFileSync(join(ROOT, "docs/design-system/SOJI_APP_UI.md"), "utf8");
const CSS = readFileSync(join(ROOT, "src/app/(app)/app-v2.css"), "utf8");
const UI_DIR = join(ROOT, "src/components/app/v2/ui");

const tokensIn = (text: string, definitionsOnly: boolean) =>
  new Set([...text.matchAll(definitionsOnly ? /(--v2-[a-z0-9-]+)\s*:/g : /(--v2-[a-z0-9-]+)/g)].map((m) => m[1]));

describe("SOJI_APP_UI.md covers the library (APP-541)", () => {
  it("documents every file of v2/ui", () => {
    const files = readdirSync(UI_DIR).filter((n) => /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n));
    const missing = files.filter((n) => !DOC.includes(`v2/ui/${n}`));
    expect(missing, "add a section (or the Internos list) in docs/design-system/SOJI_APP_UI.md").toEqual([]);
  });

  it("documents every --v2-* token defined in app-v2.css", () => {
    const defined = tokensIn(CSS, true);
    const documented = tokensIn(DOC, false);
    expect([...defined].filter((t) => !documented.has(t)), "add the token to §3 of the document").toEqual([]);
  });

  it("documents no token that app-v2.css does not define", () => {
    const defined = tokensIn(CSS, true);
    const documented = tokensIn(DOC, false);
    expect([...documented].filter((t) => !defined.has(t)), "remove or rename the token in the document").toEqual([]);
  });

  it("links every kit section", () => {
    for (const anchor of ["#fundacoes", "#botoes", "#listas", "#controlos", "#camadas", "#vazios"]) expect(DOC).toContain(anchor);
  });
});
