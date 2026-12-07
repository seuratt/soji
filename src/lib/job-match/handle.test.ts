import { describe, expect, it, vi } from "vitest";
import { createRateLimiter } from "@/lib/rate-limit";
import type { ExtractResult } from "@/lib/cv/extract";
import { handleMatch, type HandleDeps } from "./handle";
import { CV } from "./fixtures";
import type { CardJob } from "./score";

const JOB: CardJob = { title: "UX/UI Product Designer", description: "Design product flows in Figma with research and prototyping.", location: "Remote", remote: true, categories: [], languages: [], officeCodes: [] };
const result = (text: string): ExtractResult => ({ text, pages: 1, imageCount: 0, firstPageImages: [], hasTextLayer: true, producer: null, urls: [], flags: [] });
const SAME = { "sec-fetch-site": "same-origin" };

function setup(over: Partial<HandleDeps> = {}) {
  const loadJob = vi.fn(async (_s: string, slug: string) => (slug === "real-job" ? JOB : null));
  const deps: HandleDeps = {
    enabled: async () => true,
    techOn: async () => true,
    sender: (h) => h.get("x-forwarded-for") ?? "?",
    geo: () => "",
    loadJob,
    pool: async () => [],
    extractor: async () => ({ extractFile: async () => result(CV), extractPasted: (raw) => result(raw.trim()) }),
    done: async () => {},
    limits: {
      probes: createRateLimiter({ limit: 30, windowMs: 60_000 }),
      checks: createRateLimiter({ limit: 10, windowMs: 60_000, globalLimit: 60 }),
      files: createRateLimiter({ limit: 4, windowMs: 60_000, globalLimit: 20 }),
    },
    ...over,
  };
  return { deps, loadJob };
}

const form = (o: Record<string, string>) => async () => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(o)) fd.set(k, v);
  return fd;
};
const call = (deps: HandleDeps, body: Record<string, string>, headers: Record<string, string> = SAME) => handleMatch(new Headers(headers), form(body), deps);

describe("handleMatch", () => {
  it("made-up roles and empty forms never spend the shared ceiling (QA repro: 65 senders, fake slug, no CV)", async () => {
    const { deps } = setup();
    for (let i = 0; i < 65; i++) {
      const r = await call(deps, { section: "ai", slug: "x" }, { ...SAME, "x-forwarded-for": `10.0.0.${i}` });
      expect(r.status).toBe(200);
      expect(r.body).toEqual({ ok: false, error: "short" });
    }
    for (let i = 0; i < 65; i++) {
      const r = await call(deps, { section: "ai", slug: "x", text: CV }, { ...SAME, "x-forwarded-for": `10.0.1.${i}` });
      expect(r.body).toEqual({ ok: false, error: "unavailable" });
    }
    const real = await call(deps, { section: "ai", slug: "real-job", text: CV }, { ...SAME, "x-forwarded-for": "192.168.1.1" });
    expect(real.status).toBe(200);
    expect(real.body.ok).toBe(true);
  });

  it("no CV text: answered before the job is looked up", async () => {
    const { deps, loadJob } = setup();
    await call(deps, { section: "ai", slug: "real-job", text: "too short" });
    expect(loadJob).not.toHaveBeenCalled();
  });

  it("scripts (no Origin, no Sec-Fetch-Site) and other sites are refused before anything is counted", async () => {
    const { deps, loadJob } = setup();
    expect((await call(deps, { section: "ai", slug: "real-job", text: CV }, {})).status).toBe(403);
    expect((await call(deps, { section: "ai", slug: "real-job", text: CV }, { origin: "https://evil.example" })).status).toBe(403);
    expect(loadJob).not.toHaveBeenCalled();
  });

  it("one sender flooding invalid requests is slowed alone; others are not", async () => {
    const { deps } = setup();
    let last = 0;
    for (let i = 0; i < 31; i++) last = (await call(deps, { section: "ai", slug: "x" }, { ...SAME, "x-forwarded-for": "6.6.6.6" })).status;
    expect(last).toBe(429);
    const other = await call(deps, { section: "ai", slug: "real-job", text: CV }, { ...SAME, "x-forwarded-for": "7.7.7.7" });
    expect(other.body.ok).toBe(true);
  });

  it("real checks spend the per-visitor and shared limits", async () => {
    const { deps } = setup();
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) statuses.push((await call(deps, { section: "ai", slug: "real-job", text: CV }, { ...SAME, "x-forwarded-for": "1.1.1.1" })).status);
    expect(statuses.slice(0, 10).every((s) => s === 200)).toBe(true);
    expect(statuses[10]).toBe(429);
  });

  it("switch off: 404; Tech off: 404 for Tech roles", async () => {
    expect((await call(setup({ enabled: async () => false }).deps, { section: "ai", slug: "real-job", text: CV })).status).toBe(404);
    expect((await call(setup({ techOn: async () => false }).deps, { section: "tech", slug: "real-job", text: CV })).status).toBe(404);
  });
});

describe("handleMatch: CV text back for the tab", () => {
  it("returns the text read from a file, never pasted text it already has", async () => {
    const { deps } = setup();
    const pasted = await call(deps, { section: "ai", slug: "real-job", text: CV }, { ...SAME, "x-forwarded-for": "2.2.2.2" });
    expect(pasted.body.ok && pasted.body.cv).toBeFalsy();
    const fileForm = async () => {
      const fd = new FormData();
      fd.set("section", "ai");
      fd.set("slug", "real-job");
      fd.set("file", new File([new Uint8Array(1000)], "cv.pdf", { type: "application/pdf" }));
      return fd;
    };
    const fromFile = await handleMatch(new Headers({ ...SAME, "x-forwarded-for": "2.2.2.3" }), fileForm, deps);
    expect(fromFile.body.ok && fromFile.body.cv).toBe(CV);
  });
});
