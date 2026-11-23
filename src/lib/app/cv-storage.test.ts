import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { openCv, sealCv } from "./secret-box";

afterEach(() => vi.unstubAllEnvs());

describe("CV envelope", () => {
  it("authenticates bytes and owner path with a fresh nonce and explicit key", () => {
    vi.stubEnv("APP_DATA_KEY", "fixture-only-key-56789aabbccddeeff");
    const data = Buffer.from([0, 1, 2, 255, 99]);
    const path = "local-owner/sample.bin";
    const encrypted = sealCv(data, path);
    expect(encrypted).not.toEqual(sealCv(data, path));
    expect(openCv(encrypted, path)).toEqual(data);
    expect(() => openCv(encrypted, "other-owner/sample.bin")).toThrow();
    const tampered = Buffer.from(encrypted);
    tampered[tampered.length - 1] ^= 1;
    expect(() => openCv(tampered, path)).toThrow();
    vi.stubEnv("APP_DATA_KEY", "fixture-only-key-incorrect-000000");
    expect(() => openCv(encrypted, path)).toThrow();
    vi.stubEnv("APP_DATA_KEY", "");
    expect(() => sealCv(data, path)).toThrow();
  });

  it("keeps CV Review separate from the App's private bucket", () => {
    const base = join(process.cwd(), "src/lib/cv");
    expect(existsSync(base)).toBe(true);
    for (const file of readdirSync(base, { recursive: true })) {
      if (typeof file === "string" && file.endsWith(".ts")) expect(readFileSync(join(base, file), "utf8"), file).not.toMatch(/cv-storage|cv-files/);
    }
  });
});
