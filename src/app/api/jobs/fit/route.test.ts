import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * SEO-11: the visitor's country is read from the geo header for one answer and never written anywhere. Every database call
 * the route makes is recorded; only reads are allowed.
 */
const calls: string[] = [];
const recorder = (model: string, rows: Record<string, unknown>) =>
  new Proxy(
    {},
    {
      get: (_t, method: string) => async () => {
        calls.push(`${model}.${method}`);
        return rows[method] ?? null;
      },
    },
  );

vi.mock("@/lib/prisma", () => ({
  prisma: new Proxy(
    {},
    {
      get: (_t, key: string) => {
        if (key.startsWith("$")) return async () => { calls.push(key); return 0; };
        if (key === "job")
          return recorder("job", {
            findMany: [
              { slug: "nurse-a", company: "Micro1", location: "Worldwide", remote: true, translations: [{ locale: "en", title: "Registered Nurse" }] },
              { slug: "nurse-b", company: "Mercor", location: "United States", remote: true, translations: [{ locale: "en", title: "Clinical Nurse Reviewer" }] },
              { slug: "nurse-c", company: "Mercor", location: "Worldwide", remote: true, translations: [{ locale: "en", title: "Physician (Medicine)" }] },
            ],
          });
        return recorder(key, { findMany: [] });
      },
    },
  ),
}));
vi.mock("@/lib/world/db", () => ({ worldEnabled: () => false, wdb: () => { throw new Error("no world db in this test"); } }));

import { GET } from "./route";

const req = (qs: string, headers: Record<string, string> = {}) => new Request(`http://localhost/api/jobs/fit?${qs}`, { headers });

beforeEach(() => {
  calls.length = 0;
});

describe("/api/jobs/fit", () => {
  it("answers for the visitor's country without writing anything", async () => {
    const res = await GET(req("k=ai&s=nurse-a&l=en", { "cf-ipcountry": "PT" }));
    const body = await res.json();
    expect(body.country).toBe("PT");
    expect(body.verdict).toBe("yes");
    // nurse-b is US-only, so only the worldwide healthcare role is suggested.
    expect(body.similar.map((s: { path: string }) => s.path)).toEqual(["/jobs/nurse-c"]);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.every((c) => /\.(findMany|findUnique|findFirst|count|groupBy)$/.test(c))).toBe(true);
  });

  it("does nothing without a known country", async () => {
    const res = await GET(req("k=ai&s=nurse-a&l=en"));
    expect(await res.json()).toEqual({ country: null, verdict: null, similar: [] });
    expect(calls).toEqual([]);
  });

  it("rejects bad input", async () => {
    expect((await GET(req("k=bad&s=x", { "cf-ipcountry": "PT" }))).status).toBe(400);
    expect((await GET(req("k=ai&s=../etc", { "cf-ipcountry": "PT" }))).status).toBe(400);
    expect(calls).toEqual([]);
  });
});
