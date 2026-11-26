import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FileDrop, fileDropCheck } from "./file-drop";

const CSS = readFileSync(path.join(process.cwd(), "src/app/(app)/app-v2.css"), "utf8");
const noop = () => {};

describe("FileDrop (APP-520)", () => {
  it("is a real file input with the label as its name and the hint as its description", () => {
    const html = renderToStaticMarkup(h(FileDrop, { label: "Escolher ficheiro CSV", hint: ".csv até 2 MB", accept: ".csv", onFile: noop, id: "fd" }));
    expect(html).toContain('type="file"');
    expect(html).toContain('accept=".csv"');
    expect(html).toContain('aria-label="Escolher ficheiro CSV"');
    expect(html).toContain('aria-describedby="fd-hint"');
    expect(html).toContain('id="fd-hint"');
  });

  it("names the chosen file and shows an error with role=alert, linked to the input", () => {
    const chosen = renderToStaticMarkup(h(FileDrop, { label: "CSV", fileName: "a.csv", onFile: noop, id: "x" }));
    expect(chosen).toContain('aria-label="CSV: a.csv"');
    expect(chosen).toContain("data-chosen");
    // The alert region is there before any error (announced when the message appears), not described by default.
    expect(chosen).toContain('id="x-err" role="alert"');
    expect(chosen).not.toContain('aria-describedby="x-err"');
    const bad = renderToStaticMarkup(h(FileDrop, { label: "CSV", error: "Escolhe um .csv.", onFile: noop, id: "y" }));
    expect(bad).toContain('id="y-err" role="alert"');
    expect(bad).toContain('aria-invalid="true"');
    expect(bad).toContain('aria-describedby="y-err"');
  });

  it("refuses the wrong type and files over the limit (a drop ignores accept)", () => {
    expect(fileDropCheck({ name: "x.CSV", size: 10 }, { extensions: [".csv"], maxBytes: 100 })).toBeNull();
    expect(fileDropCheck({ name: "x.xlsx", size: 10 }, { extensions: [".csv"] })).toBe("type");
    expect(fileDropCheck({ name: "x.csv", size: 101 }, { extensions: [".csv"], maxBytes: 100 })).toBe("size");
  });

  it("has a 112 px zone, a focus ring on the zone and the drag state in brand", () => {
    expect(CSS).toMatch(/\.v2-filedrop \{[^}]*min-height: 112px/);
    expect(CSS).toMatch(/\.v2-filedrop:has\(\.v2-filedrop-input:focus-visible\) \{ outline: 2px solid var\(--v2-brand\)/);
    expect(CSS).toMatch(/\.v2-filedrop\[data-over\] \{ border-color: var\(--v2-brand\); background: var\(--v2-brand-soft\); \}/);
  });
});
