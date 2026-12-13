import { describe, expect, it } from "vitest";
import { appV3For } from "./ui-v3";
import { parseAppSettings } from "./settings";

const s = (rows: Record<string, string>) => parseAppSettings((k) => rows[k]);

describe("appV3For", () => {
  it("is off by default", () => {
    expect(appV3For(s({}), "a@x.com")).toBe(false);
  });
  it("is on for everyone with app_v3=on", () => {
    expect(appV3For(s({ app_v3: "on" }), null)).toBe(true);
  });
  it("preview: only the listed e-mails, case-insensitive", () => {
    const st = s({ app_v3: "preview", app_v3_preview: "Pedro@X.com, b@y.com" });
    expect(appV3For(st, "pedro@x.com")).toBe(true);
    expect(appV3For(st, " B@Y.COM ")).toBe(true);
    expect(appV3For(st, "c@z.com")).toBe(false);
    expect(appV3For(st, null)).toBe(false);
  });
  it("unknown values are off", () => {
    expect(appV3For(s({ app_v3: "yes" }), "a@x.com")).toBe(false);
  });
});
