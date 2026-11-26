import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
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

  it("names every exported component, hook and constant of v2/ui", () => {
    const missing: string[] = [];
    for (const n of readdirSync(UI_DIR).filter((f) => /\.tsx?$/.test(f) && !/\.(test|typecheck)\./.test(f))) {
      const src = readFileSync(join(UI_DIR, n), "utf8");
      for (const m of src.matchAll(/export\s+(?:async\s+)?(?:function|const|class)\s+([A-Za-z0-9_]+)/g)) {
        if (!new RegExp(`\\b${m[1]}\\b`).test(DOC)) missing.push(`${n}: ${m[1]}`);
      }
    }
    expect(missing, "add the export to its section (or to the Internos list) in SOJI_APP_UI.md").toEqual([]);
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
    for (const anchor of ["#fundacoes", "#botoes", "#cabecalhos", "#listas", "#controlos", "#camadas", "#vazios"]) expect(DOC).toContain(anchor);
  });
});

/** `@/x/y` → the file on disk (src/x/y.ts, .tsx or index), or null. */
export function resolveAlias(spec: string): string | null {
  const base = join(ROOT, "src", spec.replace(/^@\//, ""));
  for (const c of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) if (existsSync(c) && !c.endsWith("/")) {
    try {
      readFileSync(c);
      return c;
    } catch {
      /* a directory */
    }
  }
  return null;
}

/** Every `import { A, type B } from "@/…"` in the ```tsx blocks of a markdown text. */
export function docImports(md: string): { names: string[]; spec: string }[] {
  const blocks = [...md.matchAll(/```tsx\n([\s\S]*?)```/g)].map((m) => m[1]);
  return blocks.flatMap((b) =>
    [...b.matchAll(/import\s+(?:type\s+)?\{([^}]+)\}\s+from\s+["'](@\/[^"']+)["']/g)].map((m) => ({
      names: m[1].split(",").map((n) => n.trim().replace(/^type\s+/, "").split(/\s+as\s+/)[0]).filter(Boolean),
      spec: m[2],
    })),
  );
}

describe("SOJI_APP_UI.md examples only import what exists (APP-541)", () => {
  it("every @/ import in the TSX examples resolves to a file that exports the imported names", () => {
    const imports = docImports(DOC);
    expect(imports.length).toBeGreaterThan(10);
    const problems: string[] = [];
    for (const { names, spec } of imports) {
      const file = resolveAlias(spec);
      if (!file) {
        problems.push(`${spec}: file not found`);
        continue;
      }
      const src = readFileSync(file, "utf8");
      for (const n of names) {
        const exported = new RegExp(`export\\s+(?:async\\s+)?(?:function|const|let|class|type|interface)\\s+${n}\\b|export\\s*\\{[^}]*\\b${n}\\b`).test(src);
        if (!exported) problems.push(`${spec}: no export named ${n}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("flags a missing path or name", () => {
    const md = "```tsx\nimport { Nope } from \"@/components/app/v2/ui/button\";\nimport { X } from \"@/does/not/exist\";\n```";
    const imports = docImports(md);
    expect(imports.map((i) => i.spec)).toEqual(["@/components/app/v2/ui/button", "@/does/not/exist"]);
    expect(resolveAlias("@/does/not/exist")).toBeNull();
    expect(resolveAlias("@/components/app/v2/ui/button")).not.toBeNull();
  });
});
