import { afterEach, describe, expect, it, vi } from "vitest";

const revalidatePath = vi.fn();
const generate = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/lib/indexnow", () => ({ notifyIndexNow: vi.fn(async () => {}) }));
vi.mock("@/lib/pay-report", async (orig) => ({ ...(await orig<typeof import("@/lib/pay-report")>()), generatePayReport: generate }));

/** QA FINAL_1 FQ-2: after a final edition, every cached form of /reports and the month page is refreshed (mocked clock). */
describe("pay report cron revalidation", () => {
  afterEach(() => {
    vi.useRealTimers();
    revalidatePath.mockClear();
    generate.mockReset();
  });

  it("on 2 Dec it writes November and refreshes /reports and the month page in all 7 languages, incl. /en/…", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-02T10:00:00Z"));
    vi.stubEnv("CRON_SECRET", "test-secret");
    generate.mockImplementation(async ({ month }: { month: string }) => ({ status: "created", month }));
    const { GET } = await import("@/app/api/cron/pay-report/route");
    const res = await GET(new Request("http://localhost/api/cron/pay-report", { headers: { "x-cron-secret": "test-secret" } }));
    expect(await res.json()).toEqual({ ok: true, status: "created", month: "2026-11" });
    const paths = revalidatePath.mock.calls.map((c) => c[0]);
    for (const p of ["/reports", "/en/reports", "/pt/reports", "/hi/reports", "/reports/ai-training-pay/2026-11", "/en/reports/ai-training-pay/2026-11", "/es/reports/ai-training-pay/2026-11", "/sitemap.xml"]) {
      expect(paths, p).toContain(p);
    }
    expect(revalidatePath).toHaveBeenCalledWith("/(site)/[locale]/reports", "page");
    expect(revalidatePath).toHaveBeenCalledWith("/(site)/[locale]/reports/ai-training-pay/[month]", "page");
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
    vi.unstubAllEnvs();
  });

  it("refreshes nothing when the edition already exists", async () => {
    vi.stubEnv("CRON_SECRET", "test-secret");
    generate.mockResolvedValue({ status: "exists", month: "2026-11" });
    const { GET } = await import("@/app/api/cron/pay-report/route");
    await GET(new Request("http://localhost/api/cron/pay-report", { headers: { "x-cron-secret": "test-secret" } }));
    expect(revalidatePath).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });
});
