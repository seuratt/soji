import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { cutTitle, isCut } from "./cut-title";

describe("cutTitle (APP-537, O7/O8)", () => {
  it("detects a cut only when the content is wider than the box", () => {
    expect(isCut({ scrollWidth: 200, clientWidth: 120 })).toBe(true);
    expect(isCut({ scrollWidth: 120, clientWidth: 120 })).toBe(false);
    expect(isCut({ scrollWidth: 121, clientWidth: 120 })).toBe(false); // sub-pixel rounding
  });
  it("gives no handler without text", () => {
    expect(cutTitle(null)).toEqual({});
    expect(cutTitle("")).toEqual({});
  });
  it("sets the native tooltip only when cut, and removes it otherwise", () => {
    const attrs: Record<string, string> = {};
    const el = { scrollWidth: 300, clientWidth: 100, set title(v: string) { attrs.title = v; }, removeAttribute: (k: string) => delete attrs[k] };
    const h = cutTitle("Wikimedia Foundation").onPointerEnter!;
    h({ currentTarget: el } as never);
    expect(attrs.title).toBe("Wikimedia Foundation");
    el.scrollWidth = 100;
    h({ currentTarget: el } as never);
    expect(attrs.title).toBeUndefined();
  });
  it("Row and the job row no longer put a static title= on truncated text", () => {
    const root = path.resolve(__dirname, "..");
    const row = readFileSync(path.join(root, "ui/row.tsx"), "utf8");
    const job = readFileSync(path.join(root, "screens/jobs/job-row.tsx"), "utf8");
    expect(row).not.toMatch(/title=\{nativeTitle\}/);
    expect(job).not.toMatch(/truncate[^"]*" title=/);
  });
});

describe("focus not obscured (APP-537, WCAG 2.4.11)", () => {
  it("html reserves the sticky bars through scroll-padding", () => {
    const css = readFileSync(path.resolve(__dirname, "../../../../app/(app)/app-v2.css"), "utf8");
    expect(css).toMatch(/html:has\(> body\.soji-app\[data-ui="v2"\]\) \{\s*scroll-padding-top/);
    expect(css).toMatch(/scroll-padding-bottom: calc\(62px \+ 12px \+ 56px/);
    expect(css).toMatch(/var\(--v2-fbar-h, 0px\)/);
  });
});
