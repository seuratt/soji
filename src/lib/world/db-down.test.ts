import { describe, expect, it } from "vitest";
import { worldUnreachable } from "./db";

/** 2026-12-01: only an unreachable database switches the section off; a slow query or busy pool fails one request. */
describe("worldUnreachable", () => {
  it("is true for connection errors", () => {
    expect(worldUnreachable(Object.assign(new Error("x"), { code: "P1001" }))).toBe(true);
    expect(worldUnreachable(new Error("Can't reach database server at `h:3306`"))).toBe(true);
  });
  it("is false for timeouts and a full pool", () => {
    expect(worldUnreachable(Object.assign(new Error("Timed out fetching a new connection from the connection pool"), { code: "P2024" }))).toBe(false);
    expect(worldUnreachable(new Error("world count queue full"))).toBe(false);
    expect(worldUnreachable(new Error("Server has closed the connection."))).toBe(false);
  });
});
