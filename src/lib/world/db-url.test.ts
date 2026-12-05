import { describe, expect, it } from "vitest";
import { worldUrl } from "./db";

describe("worldUrl", () => {
  it("adds a small pool that gives up fast", () => {
    const u = new URL(worldUrl("mysql://u:p@127.0.0.1:3306/db")!.replace("mysql://", "http://"));
    expect(u.searchParams.get("connection_limit")).toBe("4");
    expect(u.searchParams.get("pool_timeout")).toBe("2");
    expect(u.searchParams.get("connect_timeout")).toBe("3");
  });

  it("keeps connection_limit and other params from the variable but forces the timeouts", () => {
    const u = new URL(
      worldUrl("mysql://u:p%40x@h:3306/db?sslaccept=accept_invalid_certs&connection_limit=10&pool_timeout=20")!.replace("mysql://", "http://"),
    );
    expect(u.username + ":" + u.password).toBe("u:p%40x");
    expect(u.searchParams.get("sslaccept")).toBe("accept_invalid_certs");
    expect(u.searchParams.get("connection_limit")).toBe("10");
    expect(u.searchParams.get("pool_timeout")).toBe("2");
  });

  it("leaves an empty URL empty", () => {
    // undefined would fall back to the environment's URL (the default argument), so test the empty value directly.
    expect(worldUrl("")).toBe("");
  });
});
