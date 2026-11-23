import { describe, expect, it } from "vitest";
import { trustedClientIp } from "./client-ip";

const h = (o: Record<string, string>) => new Headers(o);

describe("trustedClientIp (audit S4)", () => {
  it("ignores a spoofed first X-Forwarded-For value once the proxy hops are configured", () => {
    expect(trustedClientIp(h({ "x-forwarded-for": "1.1.1.1, 203.0.113.7" }), { TRUSTED_PROXY_HOPS: "1" } as unknown as NodeJS.ProcessEnv)).toBe("203.0.113.7");
  });
  it("keeps the legacy first value while unconfigured", () => {
    expect(trustedClientIp(h({ "x-forwarded-for": "1.1.1.1, 203.0.113.7" }), {} as unknown as NodeJS.ProcessEnv)).toBe("1.1.1.1");
  });
  it("honours the configured number of proxy hops", () => {
    expect(trustedClientIp(h({ "x-forwarded-for": "1.1.1.1, 203.0.113.7, 10.0.0.2" }), { TRUSTED_PROXY_HOPS: "2" } as unknown as NodeJS.ProcessEnv)).toBe("203.0.113.7");
  });
  it("prefers a proxy-only header when configured", () => {
    expect(trustedClientIp(h({ "x-forwarded-for": "1.1.1.1", "x-real-ip": "198.51.100.4" }), { CLIENT_IP_HEADER: "x-real-ip" } as unknown as NodeJS.ProcessEnv)).toBe("198.51.100.4");
  });
  it("falls back to unknown", () => {
    expect(trustedClientIp(h({}), {} as unknown as NodeJS.ProcessEnv)).toBe("unknown");
  });
});
