import { describe, expect, it } from "vitest";
import { navIntent, routeSkeleton } from "./nav-pending-logic";

const B = "/pt/app";
const u = (p: string) => new URL(`http://localhost:3040${p}`);

describe("navIntent (APP-545)", () => {
  it("another App page is a page navigation", () => {
    expect(navIntent(u("/pt/app"), u("/pt/app/jobs"), B)).toBe("page");
    expect(navIntent(u("/pt/app/jobs?job=x"), u("/pt/app/applications"), B)).toBe("page");
    expect(navIntent(u("/pt/app/finance"), u("/pt/app/vault"), B)).toBe("page");
  });
  it("same page with only browser-handled params (URL layers, filters) is nothing", () => {
    expect(navIntent(u("/pt/app/jobs"), u("/pt/app/jobs?job=abc"), B)).toBeNull();
    expect(navIntent(u("/pt/app/jobs?view=all"), u("/pt/app/jobs?view=saved&q=x"), B)).toBeNull();
    expect(navIntent(u("/pt/app/applications"), u("/pt/app/applications?app=1&st=APPLIED"), B)).toBeNull();
    expect(navIntent(u("/pt/app/jobs"), u("/pt/app/jobs"), B)).toBeNull();
    expect(navIntent(u("/pt/app/jobs"), u("/pt/app/jobs#x"), B)).toBeNull();
  });
  it("same page with a server tab/period param is a scope navigation", () => {
    expect(navIntent(u("/pt/app/finance"), u("/pt/app/finance?tab=movements"), B)).toBe("scope");
    expect(navIntent(u("/pt/app/finance?tab=movements&p=2026-10"), u("/pt/app/finance?tab=movements&p=2026-11"), B)).toBe("scope");
    expect(navIntent(u("/pt/app/report?y=2025"), u("/pt/app/report?y=2026"), B)).toBe("scope");
  });
  it("unknown params on the same page count as a page navigation", () => {
    expect(navIntent(u("/pt/app/help"), u("/pt/app/help?search=x"), B)).toBe("page");
  });
  it("outside the App or another origin is nothing", () => {
    expect(navIntent(u("/pt/app"), u("/pt/vagas"), B)).toBeNull();
    expect(navIntent(u("/pt/app"), new URL("https://example.com/pt/app/jobs"), B)).toBeNull();
    expect(navIntent(u("/pt/app"), u("/pt/apply"), B)).toBeNull();
  });
});

describe("routeSkeleton (APP-545)", () => {
  it("each destination has its own shape", () => {
    expect(routeSkeleton("/pt/app", "", B).header).toBe("greeting");
    expect(routeSkeleton("/pt/app", "", B).aside).toBeDefined();
    expect(routeSkeleton("/pt/app/jobs", "", B).blocks[0]).toEqual({ kind: "toolbar" });
    expect(routeSkeleton("/pt/app/applications", "", B).blocks[0]).toMatchObject({ kind: "filters" });
    expect(routeSkeleton("/pt/app/finance", "", B)).toMatchObject({ tabs: 3, blocks: [{ kind: "stats" }, { kind: "rows" }] });
    expect(routeSkeleton("/pt/app/finance", "tab=movements", B).blocks[0]).toEqual({ kind: "toolbar" });
    expect(routeSkeleton("/pt/app/profile", "", B).header).toBe("avatar");
    expect(routeSkeleton("/pt/app/vault", "", B).header).toBe("back");
    expect(routeSkeleton("/pt/app/calendar", "", B).blocks.some((b) => b.kind === "grid")).toBe(true);
    expect(routeSkeleton("/pt/app/whatever", "", B).blocks).toHaveLength(1);
  });
});
