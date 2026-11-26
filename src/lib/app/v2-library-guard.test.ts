import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import ts from "typescript";

/**
 * APP-541 · The v2 library is mandatory for every SOJI App screen (decision of Pedro, 26/11/2026).
 * Reference: docs/design-system/SOJI_APP_UI.md §10. This test fails when a screen goes around the library.
 *
 * It reads each file with the TypeScript compiler (no regexes over raw lines), so comments never hide or produce hits,
 * URLs inside strings are just strings, and every import form is seen: static `import`, `export … from`, dynamic
 * `import()` and `require()`, with `@/` aliases and relative paths resolved to absolute paths before the rules run.
 *
 * - Screen folders (v2/screens, v2/shell, v2/capture): no shadcn v1 (`src/components/ui/**`), no v1 App components
 *   (`src/components/app/**` outside `v2/`, except the listed, dated exceptions), no `sonner` import, no native
 *   `<select>`, no `confirm()`, no `CardShell`, no `LockedPreview`.
 * - Screen folders and the library itself (v2/ui, v2/hooks): no literal colours, Tailwind palette colours or arbitrary
 *   font sizes in strings, template literals or JSX attribute values (`href`, `id` and friends are not colours).
 * The kit demos (v2/kit) may force states and are not checked.
 */
const ROOT = process.cwd();
const SRC = join(ROOT, "src");
const V2 = join(SRC, "components/app/v2");
const SCREEN_DIRS = ["screens", "shell", "capture"].map((d) => join(V2, d));
const LIBRARY_DIRS = ["ui", "hooks"].map((d) => join(V2, d));
const SHADCN_DIR = join(SRC, "components/ui");
const APP_DIR = join(SRC, "components/app");

/**
 * v1 App modules (path under src/components/app, no extension) a v2 screen may still import while it is migrated.
 * Each entry needs the reason and the ticket that removes it. Add one only with the Lead Designer's approval.
 */
export const V1_IMPORT_EXCEPTIONS: { module: string; reason: string; removedBy: string }[] = [];

export type Src = { path: string; text: string };
export type Hit = { rule: string; at: string; use: string };

export const USE: Record<string, string> = {
  "shadcn-v1-import": "use the v2 component from @/components/app/v2/ui (Button, Select, Checkbox, Sheet, Dialog, Menu…)",
  "v1-app-import": "use or build the v2 version; a temporary exception goes in V1_IMPORT_EXCEPTIONS with its ticket",
  "sonner-import": "import { toast } from @/components/app/v2/ui/toast",
  "native-select": "use Select from v2/ui/select (one control, native on phones)",
  confirm: "use useUndoable (undo toast) or AlertDialog for the three irreversible losses",
  "card-shell": "use Section (no frame) with a List or Panel",
  "locked-preview": "real data with the value hidden (SOJI_APP_UI.md §7.6)",
  "literal-colour": "use a --v2-* colour token or a v2-* Tailwind utility (bg-v2-surface, text-v2-fg-3…)",
  "palette-colour": "use the v2 tokens (text-v2-fg, bg-v2-brand-soft, border-v2-border…)",
  "arbitrary-font-size": "use the type classes (.v2-title, .v2-label, .v2-meta…)",
};

const PALETTE = "red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone|white|black";
const RE_COLOUR = /(?<![\w&-])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b|\b(?:rgba?|hsla?)\(/;
const RE_PALETTE = new RegExp(`(?:^|[\\s:"'\`])(?:bg|text|border|fill|stroke|ring|outline|from|to|via|divide|placeholder|accent|caret|decoration)-(?:${PALETTE})(?:-\\d{2,3})?(?:\\/\\d+)?(?![\\w-])`);
const RE_FONT_SIZE = /\btext-\[\d+(?:\.\d+)?(?:px|rem|em)\]/;
/** JSX attributes whose values are never colours (anchors, ids, links). */
const NOT_STYLE_ATTRS = new Set(["href", "id", "htmlFor", "to", "key", "name", "src", "alt", "title", "role", "target", "rel"]);

/** `@/x` and relative specifiers → absolute path without extension; anything else (a package) → null. */
export function resolveSpecifier(spec: string, fromFile: string): string | null {
  if (spec.startsWith("@/")) return join(SRC, spec.slice(2));
  if (spec.startsWith(".")) return resolve(dirname(join(ROOT, fromFile)), spec);
  return null;
}

const under = (p: string, dir: string) => p === dir || p.startsWith(dir + sep);

function importRule(spec: string, fromFile: string): string | null {
  if (spec === "sonner" || spec.startsWith("sonner/")) return "sonner-import";
  const abs = resolveSpecifier(spec, fromFile);
  if (!abs) return null;
  const p = abs.replace(/\.(tsx?|jsx?)$/, "").replace(/[\\/]index$/, "");
  if (under(p, SHADCN_DIR)) return "shadcn-v1-import";
  if (under(p, APP_DIR) && !under(p, V2)) {
    const mod = relative(APP_DIR, p).split(sep).join("/");
    if (V1_IMPORT_EXCEPTIONS.some((e) => mod === e.module || mod.startsWith(`${e.module}/`))) return null;
    return "v1-app-import";
  }
  return null;
}

function attrName(node: ts.Node): string | null {
  let n: ts.Node | undefined = node.parent;
  while (n && !ts.isJsxAttribute(n)) {
    if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n) || ts.isSourceFile(n)) return null;
    n = n.parent;
  }
  return n && ts.isJsxAttribute(n) ? n.name.getText() : null;
}

function isModuleSpecifier(node: ts.Node): boolean {
  const p = node.parent;
  if (!p) return false;
  if ((ts.isImportDeclaration(p) || ts.isExportDeclaration(p)) && p.moduleSpecifier === node) return true;
  if (ts.isCallExpression(p) && (p.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(p.expression) && p.expression.text === "require"))) return true;
  return false;
}

/**
 * Scans one file. `screen` turns on every screen rule (imports, <select>, confirm, CardShell, LockedPreview); `imports`
 * turns on only the import rules (used for the library itself, so a barrel in v2/ui cannot re-export shadcn or v1).
 * Style rules always run.
 */
export function scan(file: Src, opts: { screen: boolean; imports?: boolean }): Hit[] {
  const hits: Hit[] = [];
  if (file.path.endsWith(".css")) {
    const text = file.text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
    text.split("\n").forEach((line, i) => {
      if (RE_COLOUR.test(line) && !/^\s*--v2-/.test(line)) hits.push({ rule: "literal-colour", at: `${file.path}:${i + 1}`, use: USE["literal-colour"] });
    });
    return hits;
  }
  const sf = ts.createSourceFile(file.path, file.text, ts.ScriptTarget.Latest, true, file.path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const add = (rule: string, node: ts.Node) => {
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
    hits.push({ rule, at: `${file.path}:${line + 1}`, use: USE[rule] });
  };
  const checkImports = opts.screen || opts.imports === true;
  const visit = (node: ts.Node) => {
    if (checkImports) {
      // Imports in every form.
      let spec: string | null = null;
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) spec = node.moduleSpecifier.text;
      if (ts.isCallExpression(node) && node.arguments[0] && ts.isStringLiteralLike(node.arguments[0])) {
        const callee = node.expression;
        if (callee.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(callee) && callee.text === "require")) spec = node.arguments[0].text;
      }
      if (spec) {
        const r = importRule(spec, file.path);
        // The library wraps sonner (v2/ui/toast.tsx), so the sonner rule is for screens only.
        if (r && (opts.screen || r !== "sonner-import")) add(r, node);
      }
    }
    if (opts.screen) {
      // Native <select>, in any layout across lines.
      if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && node.tagName.getText(sf) === "select") add("native-select", node);
      // confirm() and window.confirm().
      if (ts.isCallExpression(node)) {
        const c = node.expression;
        if ((ts.isIdentifier(c) && c.text === "confirm") || (ts.isPropertyAccessExpression(c) && c.name.text === "confirm" && ts.isIdentifier(c.expression) && ["window", "globalThis", "self"].includes(c.expression.text))) add("confirm", node);
      }
      // v1 components by name (imports, JSX, references).
      if (ts.isIdentifier(node) && (node.text === "CardShell" || node.text === "LockedPreview")) add(node.text === "CardShell" ? "card-shell" : "locked-preview", node);
    }
    // Style rules on literal text only (strings, template parts, JSX attribute strings).
    if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) && !isModuleSpecifier(node)) {
      const text = node.text;
      const attr = attrName(node);
      if (RE_COLOUR.test(text) && !(attr && NOT_STYLE_ATTRS.has(attr))) add("literal-colour", node);
      if (RE_PALETTE.test(text)) add("palette-colour", node);
      if (RE_FONT_SIZE.test(text)) add("arbitrary-font-size", node);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  // One hit per rule per line is enough.
  const seen = new Set<string>();
  return hits.filter((h) => (seen.has(h.rule + h.at) ? false : (seen.add(h.rule + h.at), true)));
}

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return walk(p);
    return /\.(tsx?|css)$/.test(n) && !/\.test\.tsx?$/.test(n) && !/\.typecheck\.tsx$/.test(n) ? [p] : [];
  });
}
const read = (dirs: string[]): Src[] => dirs.flatMap(walk).map((p) => ({ path: relative(ROOT, p), text: readFileSync(p, "utf8") }));
const fmt = (hits: Hit[]) => hits.map((h) => `${h.at} [${h.rule}] → ${h.use}`);

describe("v2 library guard (APP-541)", () => {
  it("v2 screens only use the library and tokens", () => {
    expect(fmt(read(SCREEN_DIRS).flatMap((f) => scan(f, { screen: true })))).toEqual([]);
  });

  it("the library itself uses tokens and never imports or re-exports shadcn v1 or v1 App components", () => {
    expect(fmt(read(LIBRARY_DIRS).flatMap((f) => scan(f, { screen: false, imports: true })))).toEqual([]);
  });

  it("every exception is documented", () => {
    for (const e of V1_IMPORT_EXCEPTIONS) {
      expect(e.reason.length).toBeGreaterThan(10);
      expect(e.removedBy).toMatch(/^APP-\d{3}$/);
    }
  });
});

describe("guard rules (fixtures)", () => {
  const at = "src/components/app/v2/screens/demo/x.tsx";
  const rules = (text: string, path = at) => scan({ path, text }, { screen: true }).map((h) => h.rule);

  it("catches every import form: alias, relative, export-from, dynamic import and require", () => {
    expect(rules('import { Button } from "@/components/ui/button";')).toContain("shadcn-v1-import");
    expect(rules('import { Button } from "../../../../ui/button";')).toContain("shadcn-v1-import");
    expect(rules('import { JobsFeed } from "../../../jobs-feed";')).toContain("v1-app-import");
    expect(rules('export { Thing } from "@/components/app/today-list";')).toContain("v1-app-import");
    expect(rules('const m = await import("@/components/ui/button");')).toContain("shadcn-v1-import");
    expect(rules('const m = require("../../../jobs-feed");')).toContain("v1-app-import");
    expect(rules('import { toast } from "sonner";')).toContain("sonner-import");
  });

  it("a barrel in the library cannot re-export shadcn or v1 App components", () => {
    const lib = (text: string) => scan({ path: "src/components/app/v2/ui/index.ts", text }, { screen: false, imports: true }).map((h) => h.rule);
    expect(lib('export { Button } from "@/components/ui/button";')).toContain("shadcn-v1-import");
    expect(lib('export * from "../../../ui/dialog";')).toContain("shadcn-v1-import");
    expect(lib('export { CardShell } from "../../card-shell";')).toContain("v1-app-import");
    expect(lib('export { Button } from "./button";\nexport * from "../hooks/use-undoable";\nimport { toast } from "sonner";')).toEqual([]);
  });

  it("allows v2 imports by alias or relative path, and packages", () => {
    expect(rules('import { Button } from "@/components/app/v2/ui/button";\nimport { Row } from "../../ui/row";\nimport { X } from "lucide-react";')).toEqual([]);
  });

  it("finds <select> across lines, confirm(), CardShell and LockedPreview, ignoring comments and strings", () => {
    expect(rules("export const A = () => (\n  <\n    select\n    name=\"a\"\n  />\n);")).toContain("native-select");
    expect(rules("if (window.confirm('?')) go();\nconfirm('x');")).toEqual(["confirm", "confirm"]);
    expect(rules("<CardShell title='a' />\nconst p = <LockedPreview />;")).toEqual(["card-shell", "locked-preview"]);
    expect(rules("// window.confirm(\"x\") and <select> and CardShell in a comment\nconst s = 'confirm( and <select>';\nonConfirm={() => run()}")).toEqual([]);
  });

  it("a URL in a string does not hide what follows on the line", () => {
    expect(rules('export const u = "https://x.test"; const c = "#000";')).toContain("literal-colour");
    expect(rules('<a href="https://x.test" className="text-red-500">x</a>')).toContain("palette-colour");
  });

  it("colours, palette classes and font sizes in strings, templates and styles; anchors are not colours", () => {
    expect(rules('<div style={{ color: "#cafe00" }} />')).toContain("literal-colour");
    expect(rules("const s = `rgb(0, 0, 0)`;")).toContain("literal-colour");
    expect(rules('<div className={`p-2 ${on ? "bg-red-500" : ""}`} />')).toContain("palette-colour");
    expect(rules('<p className="text-[13px]" />')).toContain("arbitrary-font-size");
    expect(rules('<a href="#cafe">x</a>\n<section id="bed" />\n<a href="#add" />')).toEqual([]);
    expect(rules('<div className="bg-v2-surface text-v2-fg-3 border-v2-border" style={{ color: "var(--v2-brand)" }} />')).toEqual([]);
  });

  it("every hit points to the alternative", () => {
    const hits = scan({ path: at, text: 'import { Button } from "@/components/ui/button";' }, { screen: true });
    expect(hits[0].use).toMatch(/v2/);
  });
});
