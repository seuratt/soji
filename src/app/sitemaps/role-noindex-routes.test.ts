import { beforeEach, describe, expect, it, vi } from "vitest";

// Switch role_pages_noindex (plan 2026-12-14, phase 1): the sitemap index and the world-N child files, switch off and on.
const h = vi.hoisted(() => ({ noindex: false, files: vi.fn(), page: vi.fn() }));
vi.mock("@/lib/role-pages-noindex", async (orig) => ({ ...(await orig<object>()), rolePagesNoindex: async () => h.noindex }));
vi.mock("@/lib/sitemap-data", () => ({ getSitemapEntries: async () => [{ url: "https://hiring.sojistudio.com/jobs/worldwide", lastModified: new Date("2026-12-01") }] }));
vi.mock("@/lib/world/db", () => ({ worldEnabled: () => true }));
vi.mock("@/lib/world/queries", () => ({ worldSitemapFiles: h.files, worldSitemapPage: h.page }));

import { GET as index } from "../sitemap.xml/route";
import { GET as child } from "./[name]/route";

const world1 = () => child(new Request("http://x/sitemaps/world-1.xml"), { params: Promise.resolve({ name: "world-1.xml" }) });

beforeEach(() => {
  h.files.mockReset().mockResolvedValue(2);
  h.page.mockReset().mockResolvedValue([{ slug: "role-a", lastSeenAt: new Date("2026-12-10") }]);
});

describe("switch off", () => {
  beforeEach(() => { h.noindex = false; });

  it("the index lists the world-N files", async () => {
    const xml = await (await index()).text();
    expect(xml).toContain("/sitemaps/world-1.xml");
    expect(xml).toContain("/sitemaps/world-2.xml");
  });

  it("world-1 lists its role pages", async () => {
    const res = await world1();
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("/jobs/worldwide/role-a");
  });
});

describe("switch on", () => {
  beforeEach(() => { h.noindex = true; });

  it("the index has no world-N file and does not read the Worldwide database", async () => {
    const xml = await (await index()).text();
    expect(xml).not.toContain("world-");
    expect(h.files).not.toHaveBeenCalled();
  });

  it("world-1 is 404", async () => {
    const res = await world1();
    expect(res.status).toBe(404);
    expect(h.page).not.toHaveBeenCalled();
  });
});
