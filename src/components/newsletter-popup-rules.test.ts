import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/actions/newsletter", () => ({ subscribeToNewsletter: vi.fn() }));
vi.mock("@/i18n/navigation", () => ({ Link: () => null, usePathname: () => "/" }));

describe("newsletter popup: where it never opens (Onda 1)", () => {
  it("blocks /pro, its sub-pages and sign-up pages, in every language", async () => {
    const { isPopupBlocked } = await import("./newsletter-popup");
    for (const p of ["/pro", "/pt/pro", "/pro/", "/pro/confirm/abc", "/es/pro/link/x", "/app/register", "/pt/app/register"]) expect(isPopupBlocked(p), p).toBe(true);
    for (const p of ["/", "/jobs", "/pt/blog/how-to", "/pay-index", "/products"]) expect(isPopupBlocked(p), p).toBe(false);
  });
});
