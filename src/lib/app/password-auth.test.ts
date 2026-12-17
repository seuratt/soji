import { describe, expect, it } from "vitest";
import { passwordAuthOn, pwQuery } from "./password-auth";

describe("passwordAuthOn (Pedro 17/12)", () => {
  it("off keeps the e-mail code, also with ?pw=1 in production", () => {
    expect(passwordAuthOn({ passwordAuth: "off" }, { env: "production" })).toBe(false);
    expect(passwordAuthOn({ passwordAuth: "off" }, { env: "production", query: "1" })).toBe(false);
  });
  it("preview only with ?pw=1", () => {
    expect(passwordAuthOn({ passwordAuth: "preview" }, { env: "production" })).toBe(false);
    expect(passwordAuthOn({ passwordAuth: "preview" }, { env: "production", query: "1" })).toBe(true);
  });
  it("on for everyone", () => {
    expect(passwordAuthOn({ passwordAuth: "on" }, { env: "production" })).toBe(true);
  });
  it("development override by query", () => {
    expect(passwordAuthOn({ passwordAuth: "off" }, { env: "development", query: "1" })).toBe(true);
    expect(passwordAuthOn({ passwordAuth: "on" }, { env: "development", query: "0" })).toBe(false);
  });
  it("pwQuery takes the first value", () => {
    expect(pwQuery(["1", "0"])).toBe("1");
    expect(pwQuery(undefined)).toBe(null);
  });
});
