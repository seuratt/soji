import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * APP-541 · The v2 library is mandatory for every SOJI App screen (decision of Pedro, 26/11/2026).
 * Reference: docs/design-system/SOJI_APP_UI.md §10. This test fails when a screen goes around the library.
 *
 * - Screen folders (v2/screens, v2/shell, v2/capture): only v2 components; no shadcn v1, no v1 App components (except the
 *   listed, dated exceptions), no native <select>, confirm(), CardShell, LockedPreview, toast from "sonner".
 * - Screen folders and the library itself (v2/ui, v2/hooks): no literal colours, no Tailwind palette colours, no arbitrary
 *   font sizes. The kit demos (v2/kit) may force states and are not checked for imports.
 */
const ROOT = process.cwd();
const V2 = join(ROOT, "src/components/app/v2");
const SCREEN_DIRS = ["screens", "shell", "capture"].map((d) => join(V2, d));
const LIBRARY_DIRS = ["ui", "hooks"].map((d) => join(V2, d));

/**
 * v1 App modules a v2 screen may still import while it is migrated. Each entry needs the reason and the ticket that
 * removes it. Add one only with the Lead Designer's approval.
 */
export const V1_IMPORT_EXCEPTIONS: { module: string; reason: string; removedBy: string }[] = [];

type Src = { path: string; text: string };

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return walk(p);
    return /\.(tsx?|css)$/.test(n) && !/\.test\.tsx?$/.test(n) && !/\.typecheck\.tsx$/.test(n) ? [p] : [];
  });
}

const read = (dirs: string[]): Src[] => dirs.flatMap(walk).map((p) => ({ path: relative(ROOT, p), text: readFileSync(p, "utf8") }));

/** Lines without comments (line comments, block comment lines starting with * or /*). */
function codeLines(text: string): { n: number; line: string }[] {
  return text
    .split("\n")
    .map((line, i) => ({ n: i + 1, line }))
    .filter(({ line }) => !/^\s*(\/\/|\*|\/\*)/.test(line))
    .map(({ n, line }) => ({ n, line: line.replace(/\/\/.*$/, "") }));
}

type Rule = { id: string; test: (line: string) => boolean; use: string };

export const SCREEN_RULES: Rule[] = [
  {
    id: "shadcn-v1-import",
    test: (l) => /from\s+["']@\/components\/ui\//.test(l),
    use: "use the v2 component from @/components/app/v2/ui (Button, Select, Checkbox, Sheet, Dialog, Menu…)",
  },
  {
    id: "v1-app-import",
    test: (l) => {
      const m = l.match(/from\s+["']@\/components\/app\/([^"']+)["']/);
      if (!m || m[1].startsWith("v2/")) return false;
      return !V1_IMPORT_EXCEPTIONS.some((e) => m[1] === e.module || m[1].startsWith(`${e.module}/`));
    },
    use: "use or build the v2 version; a temporary exception goes in V1_IMPORT_EXCEPTIONS with its ticket",
  },
  { id: "native-select", test: (l) => /<select\b/.test(l), use: "use Select from v2/ui/select (one control, native on phones)" },
  {
    id: "confirm",
    test: (l) => /\bwindow\.confirm\b|(?<![\w.])confirm\s*\(/.test(l),
    use: "use useUndoable (undo toast) or AlertDialog for the three irreversible losses",
  },
  { id: "card-shell", test: (l) => /\bCardShell\b/.test(l), use: "use Section (no frame) with a List or Panel" },
  { id: "locked-preview", test: (l) => /\bLockedPreview\b/.test(l), use: "real data with the value hidden (SOJI_APP_UI.md §7.6)" },
  { id: "sonner-import", test: (l) => /from\s+["']sonner["']/.test(l), use: "import { toast } from v2/ui/toast" },
];

const PALETTE = "red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone|white|black";

export const STYLE_RULES: Rule[] = [
  {
    id: "literal-colour",
    test: (l) => /(?<![\w&-])#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/.test(l),
    use: "use a --v2-* colour token or a v2-* Tailwind utility (bg-v2-surface, text-v2-fg-3…)",
  },
  {
    id: "palette-colour",
    test: (l) => new RegExp(`\\b(?:bg|text|border|fill|stroke|ring|outline|from|to|via|divide|placeholder|accent|caret|decoration)-(?:${PALETTE})(?:-\\d{2,3})?(?:\\/\\d+)?\\b`).test(l),
    use: "use the v2 tokens (text-v2-fg, bg-v2-brand-soft, border-v2-border…)",
  },
  { id: "arbitrary-font-size", test: (l) => /\btext-\[\d+(?:\.\d+)?(?:px|rem|em)\]/.test(l), use: "use the type classes (.v2-title, .v2-label, .v2-meta…)" },
];

export function check(files: Src[], rules: Rule[]): string[] {
  const hits: string[] = [];
  for (const f of files) {
    const isCss = f.path.endsWith(".css");
    for (const { n, line } of codeLines(f.text)) {
      for (const r of rules) {
        if (isCss && r.id !== "literal-colour") continue;
        if (r.test(line)) hits.push(`${f.path}:${n} [${r.id}] ${line.trim()}  →  ${r.use}`);
      }
    }
  }
  return hits;
}

describe("v2 library guard (APP-541)", () => {
  it("v2 screens only use the library", () => {
    expect(check(read(SCREEN_DIRS), SCREEN_RULES)).toEqual([]);
  });

  it("v2 screens and the library itself use tokens, never literal colours or sizes", () => {
    expect(check([...read(SCREEN_DIRS), ...read(LIBRARY_DIRS)], STYLE_RULES)).toEqual([]);
  });

  it("every exception is documented", () => {
    for (const e of V1_IMPORT_EXCEPTIONS) {
      expect(e.reason.length).toBeGreaterThan(10);
      expect(e.removedBy).toMatch(/^APP-\d{3}$/);
    }
  });

  it("catches each pattern and points to the alternative", () => {
    const bad: Src = {
      path: "src/components/app/v2/screens/x.tsx",
      text: [
        'import { Button } from "@/components/ui/button";',
        'import { CardShell } from "@/components/app/card-shell";',
        'import { toast } from "sonner";',
        "<select name='a' />",
        "if (window.confirm('?')) go();",
        "<LockedPreview />",
        '<div style={{ color: "#fff" }} className="bg-red-500 text-[13px]" />',
        "const c = 'rgb(0,0,0)';",
      ].join("\n"),
    };
    const hits = check([bad], [...SCREEN_RULES, ...STYLE_RULES]);
    const ids = new Set(hits.map((h) => h.match(/\[([a-z0-9-]+)\]/)![1]));
    for (const id of ["shadcn-v1-import", "v1-app-import", "sonner-import", "native-select", "confirm", "card-shell", "locked-preview", "literal-colour", "palette-colour", "arbitrary-font-size"]) {
      expect(ids, id).toContain(id);
    }
    expect(hits[0]).toContain("→");
  });

  it("allows the library, tokens and v2 imports", () => {
    const ok: Src = {
      path: "src/components/app/v2/screens/ok.tsx",
      text: [
        'import { Button } from "@/components/app/v2/ui/button";',
        'import { Select } from "@/components/app/v2/ui/select";',
        'import { toast } from "@/components/app/v2/ui/toast";',
        "// window.confirm is forbidden (comment, ignored)",
        '<div className="bg-v2-surface text-v2-fg-3 border-v2-border" style={{ color: "var(--v2-brand)" }} />',
        "onConfirm={() => run()}",
        "const confirmLabel = 'Apagar';",
      ].join("\n"),
    };
    expect(check([ok], [...SCREEN_RULES, ...STYLE_RULES])).toEqual([]);
  });
});
