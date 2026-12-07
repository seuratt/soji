import { describe, expect, it } from "vitest";
import { EDGE_HEADER, edgeVerdict } from "./edge-guard";

const SECRET = "a".repeat(20) + "b".repeat(12);
const env = (extra: Record<string, string> = {}) => ({ EDGE_SECRET: SECRET, ...extra }) as unknown as NodeJS.ProcessEnv;
const h = (value?: string) => new Headers(value === undefined ? {} : { [EDGE_HEADER]: value });

describe("edgeVerdict", () => {
  it("is off without a secret or with a short one", () => {
    expect(edgeVerdict(h(), {} as NodeJS.ProcessEnv)).toBe("pass");
    expect(edgeVerdict(h(), { EDGE_SECRET: "short" } as unknown as NodeJS.ProcessEnv)).toBe("pass");
  });
  it("passes the right header", () => {
    expect(edgeVerdict(h(SECRET), env())).toBe("pass");
    expect(edgeVerdict(h(` ${SECRET} `), env({ EDGE_MODE: "hard" }))).toBe("pass");
  });
  it("is soft by default for a missing or wrong header", () => {
    expect(edgeVerdict(h(), env())).toBe("soft");
    expect(edgeVerdict(h(SECRET.slice(1) + "x"), env())).toBe("soft");
    expect(edgeVerdict(h("x"), env({ EDGE_MODE: "whatever" }))).toBe("soft");
  });
  it("blocks in hard mode", () => {
    expect(edgeVerdict(h(), env({ EDGE_MODE: "hard" }))).toBe("block");
    expect(edgeVerdict(h("nope"), env({ EDGE_MODE: " HARD " }))).toBe("block");
  });
});
