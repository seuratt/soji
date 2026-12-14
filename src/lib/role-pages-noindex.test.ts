import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ findUnique: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { appSetting: { findUnique: h.findUnique } } }));

import { collectionPageJsonLd } from "./list-schema";
import {
  ROLE_NOINDEX_KEY,
  forgetRoleNoindexSetting,
  isRoleNoindexOn,
  listRoleItems,
  roleIndexable,
  rolePagesNoindex,
  roleRobots,
  worldSitemapNames,
} from "./role-pages-noindex";

beforeEach(() => {
  h.findUnique.mockReset();
  forgetRoleNoindexSetting();
});

describe("role_pages_noindex switch", () => {
  it("is off unless the row says exactly 'true'", () => {
    expect(ROLE_NOINDEX_KEY).toBe("role_pages_noindex");
    expect(isRoleNoindexOn("true")).toBe(true);
    for (const v of [undefined, null, "", "false", "TRUE", "1"]) expect(isRoleNoindexOn(v)).toBe(false);
  });

  it("reads the AppSetting row: off when missing, on when 'true'", async () => {
    h.findUnique.mockResolvedValueOnce(null);
    expect(await rolePagesNoindex(1_000)).toBe(false);
    forgetRoleNoindexSetting();
    h.findUnique.mockResolvedValueOnce({ value: "true" });
    expect(await rolePagesNoindex(1_000)).toBe(true);
    expect(h.findUnique).toHaveBeenCalledWith({ where: { key: "role_pages_noindex" }, select: { value: true } });
  });

  it("reads the database at most once a minute, again after forget", async () => {
    h.findUnique.mockResolvedValue({ value: "true" });
    await rolePagesNoindex(0);
    await rolePagesNoindex(59_999);
    expect(h.findUnique).toHaveBeenCalledTimes(1);
    await rolePagesNoindex(60_000);
    expect(h.findUnique).toHaveBeenCalledTimes(2);
    forgetRoleNoindexSetting();
    await rolePagesNoindex(60_001);
    expect(h.findUnique).toHaveBeenCalledTimes(3);
  });

  it("stays off when the database fails", async () => {
    h.findUnique.mockRejectedValueOnce(new Error("down"));
    expect(await rolePagesNoindex(0)).toBe(false);
  });
});

describe("role pages", () => {
  it("switch off: the page's own rules decide (English, open, long description → indexed, JobPosting)", () => {
    expect(roleIndexable(true, false)).toBe(true);
    expect(roleRobots(roleIndexable(true, false))).toBeUndefined();
    expect(roleIndexable(false, false)).toBe(false);
    expect(roleRobots(roleIndexable(false, false))).toEqual({ index: false, follow: true });
  });

  it("switch on: noindex, follow in every case, no JobPosting", () => {
    expect(roleIndexable(true, true)).toBe(false);
    expect(roleIndexable(false, true)).toBe(false);
    expect(roleRobots(roleIndexable(true, true))).toEqual({ index: false, follow: true });
  });
});

describe("list ItemList", () => {
  const base = { name: "L", url: "https://x/l", total: 2, page: 1, pageSize: 30, dateModified: null };
  const items = () => [{ url: "https://x/jobs/worldwide/a", name: "A" }];

  it("switch off: the role URLs are listed", () => {
    const ld = collectionPageJsonLd({ ...base, items: listRoleItems(items, false) });
    expect(ld.mainEntity?.itemListElement.map((x) => x.url)).toEqual(["https://x/jobs/worldwide/a"]);
  });

  it("switch on: CollectionPage stays, no ItemList and no role URL", () => {
    const build = vi.fn(items);
    const ld = collectionPageJsonLd({ ...base, items: listRoleItems(build, true) });
    expect(build).not.toHaveBeenCalled();
    expect(ld["@type"]).toBe("CollectionPage");
    expect("mainEntity" in ld).toBe(false);
    expect(JSON.stringify(ld)).not.toContain("/jobs/worldwide/a");
  });
});

describe("world-N sitemaps", () => {
  it("switch off: one name per file", () => {
    expect(worldSitemapNames(3, false)).toEqual(["world-1", "world-2", "world-3"]);
    expect(worldSitemapNames(0, false)).toEqual([]);
  });

  it("switch on: none", () => {
    expect(worldSitemapNames(3, true)).toEqual([]);
  });
});
