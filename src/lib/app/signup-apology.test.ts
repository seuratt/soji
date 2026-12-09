import { beforeEach, describe, expect, it, vi } from "vitest";

const store: { value: string | null } = { value: null };
vi.mock("@/lib/prisma", () => ({
  prisma: {
    appSetting: {
      findUnique: vi.fn(async () => (store.value === null ? null : { key: "signup_apology_mail", value: store.value })),
      update: vi.fn(async ({ data }: { data: { value: string } }) => {
        store.value = data.value;
      }),
    },
  },
}));
vi.mock("@/lib/mail/transactional", () => ({ sendTransactional: vi.fn() }));

import { drainSignupApology } from "./signup-apology";

beforeEach(() => {
  store.value = null;
});

describe("drainSignupApology", () => {
  it("does nothing without the setting", async () => {
    const send = vi.fn();
    expect(await drainSignupApology(20, send)).toEqual({ apologySent: 0, apologyFailed: 0 });
    expect(send).not.toHaveBeenCalled();
  });

  it("sends each pending row once, in its language, and never twice", async () => {
    store.value = JSON.stringify({ pending: [{ to: "a@x.test", locale: "es" }, { to: "b@x.test", locale: "pt" }, { to: "c@x.test", locale: "fr" }] });
    const send = vi.fn(async (_m: { to: string; locale?: string; subject: string }) => ({ ok: true, provider: "brevo" }));
    expect(await drainSignupApology(20, send)).toEqual({ apologySent: 3, apologyFailed: 0 });
    expect(send.mock.calls.map((c) => [c[0].to, c[0].locale])).toEqual([
      ["a@x.test", "es"],
      ["b@x.test", "pt"],
      ["c@x.test", "en"],
    ]);
    expect(send.mock.calls[0]![0].subject).toContain("Perdón");
    const s = JSON.parse(store.value!);
    expect(s.pending).toEqual([]);
    expect(s.sent).toEqual(["a@x.test", "b@x.test", "c@x.test"]);
    expect(await drainSignupApology(20, send)).toEqual({ apologySent: 0, apologyFailed: 0 });
    expect(send).toHaveBeenCalledTimes(3);
  });

  it("a failed send is recorded and not retried", async () => {
    store.value = JSON.stringify({ pending: [{ to: "a@x.test", locale: "en" }] });
    const send = vi.fn(async () => ({ ok: false, provider: "brevo", error: "brevo 400" }));
    expect(await drainSignupApology(20, send)).toEqual({ apologySent: 0, apologyFailed: 1 });
    const s = JSON.parse(store.value!);
    expect(s.sent).toEqual([]);
    expect(s.failed).toEqual([{ to: "a@x.test", error: "brevo 400" }]);
    await drainSignupApology(20, send);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("respects the batch size", async () => {
    store.value = JSON.stringify({ pending: [{ to: "a@x.test", locale: "en" }, { to: "b@x.test", locale: "en" }] });
    const send = vi.fn(async () => ({ ok: true, provider: "brevo" }));
    await drainSignupApology(1, send);
    expect(JSON.parse(store.value!).pending).toEqual([{ to: "b@x.test", locale: "en" }]);
  });
});
