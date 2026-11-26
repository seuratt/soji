import { describe, expect, it } from "vitest";
import { uiQueryFromPath, uiVersion } from "./ui-version";
import { parseAppSettings, parseUiV2Mode, parseUiV2Preview } from "./settings";

const s = (uiV2: "off" | "preview" | "on", uiV2Preview: string[] = []) => ({ uiV2, uiV2Preview });
const prod = { env: "production" };

describe("uiVersion", () => {
  it("off shows v1 to everyone", () => {
    expect(uiVersion(s("off", ["a@x.com"]), { email: "a@x.com" }, prod)).toBe("v1");
    expect(uiVersion(s("off"), null, prod)).toBe("v1");
  });
  it("on shows v2 to everyone, signed in or not", () => {
    expect(uiVersion(s("on"), { email: "b@x.com" }, prod)).toBe("v2");
    expect(uiVersion(s("on"), null, prod)).toBe("v2");
  });
  it("preview shows v2 only to listed e-mails, case-insensitive", () => {
    expect(uiVersion(s("preview", ["a@x.com"]), { email: "A@X.com " }, prod)).toBe("v2");
    expect(uiVersion(s("preview", ["a@x.com"]), { email: "b@x.com" }, prod)).toBe("v1");
    expect(uiVersion(s("preview", ["a@x.com"]), null, prod)).toBe("v1");
  });
  it("?ui only counts in development", () => {
    expect(uiVersion(s("off"), null, { env: "development", query: "v2" })).toBe("v2");
    expect(uiVersion(s("on"), null, { env: "development", query: "v1" })).toBe("v1");
    expect(uiVersion(s("off"), null, { env: "production", query: "v2" })).toBe("v1");
    expect(uiVersion(s("off"), null, { env: "test", query: "v2" })).toBe("v1");
    expect(uiVersion(s("off"), null, { env: "development", query: "x" })).toBe("v1");
  });
});

describe("app_v2 settings", () => {
  it("invalid or missing mode is off", () => {
    expect(parseUiV2Mode(undefined)).toBe("off");
    expect(parseUiV2Mode("ON")).toBe("off");
    expect(parseUiV2Mode(" preview ")).toBe("preview");
    expect(parseAppSettings(() => undefined).uiV2).toBe("off");
  });
  it("preview list is trimmed, lower-cased, deduplicated, drops junk", () => {
    expect(parseUiV2Preview(" A@x.com, b@y.com ,,nope, a@X.COM")).toEqual(["a@x.com", "b@y.com"]);
    expect(parseUiV2Preview(undefined)).toEqual([]);
  });
});

describe("uiQueryFromPath", () => {
  it("reads ui from the proxied path", () => {
    expect(uiQueryFromPath("/pt/app/jobs?ui=v2&view=all")).toBe("v2");
    expect(uiQueryFromPath("/pt/app")).toBeNull();
    expect(uiQueryFromPath(null)).toBeNull();
  });
});
