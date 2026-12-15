import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ subs: [] as { id: string; endpoint: string; p256dh: string; auth: string; failCount: number }[], removed: [] as string[], updated: [] as unknown[] }));
const send = vi.hoisted(() => vi.fn());
vi.mock("web-push", () => ({ default: { sendNotification: send } }));
vi.mock("@/lib/app/db", () => ({
  appDb: () => ({
    appPushSub: {
      findMany: async () => db.subs,
      update: async (a: unknown) => { db.updated.push(a); },
      deleteMany: async ({ where }: { where: { id: string } }) => { db.removed.push(where.id); },
    },
  }),
}));

import { sendToAccount, validSub, vapidConfig } from "./push-server";
import { buildOndaCMail } from "@/lib/app/onda-c-mail";
import { renderAppEmail } from "@/lib/mail/layout";

const vapid = { publicKey: "pub", privateKey: "priv", subject: "mailto:a@b.c" };
const sub = (id: string, failCount = 0) => ({ id, endpoint: `https://push.example/${id}`, p256dh: "k".repeat(87), auth: "a".repeat(22), failCount });

describe("Avi push sender", () => {
  beforeEach(() => { db.subs = []; db.removed = []; db.updated = []; send.mockReset(); });

  it("needs all three VAPID variables and a mailto/https subject", () => {
    expect(vapidConfig({ VAPID_PUBLIC_KEY: "a", VAPID_PRIVATE_KEY: "b", VAPID_SUBJECT: "mailto:x@y.z" })).toEqual({ publicKey: "a", privateKey: "b", subject: "mailto:x@y.z" });
    expect(vapidConfig({ VAPID_PUBLIC_KEY: "a", VAPID_PRIVATE_KEY: "b" })).toBeNull();
    expect(vapidConfig({ VAPID_PUBLIC_KEY: "a", VAPID_PRIVATE_KEY: "b", VAPID_SUBJECT: "x@y.z" })).toBeNull();
  });

  it("accepts only a well-formed https subscription", () => {
    const ok = { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh: "B".repeat(87), auth: "c".repeat(22) } };
    expect(validSub(ok)).toEqual({ endpoint: ok.endpoint, p256dh: ok.keys.p256dh, auth: ok.keys.auth });
    expect(validSub({ ...ok, endpoint: "http://fcm.googleapis.com/x" })).toBeNull();
    expect(validSub({ ...ok, keys: { p256dh: "short", auth: "c".repeat(22) } })).toBeNull();
    expect(validSub(null)).toBeNull();
  });

  it("sends nothing without VAPID keys", async () => {
    db.subs = [sub("s1")];
    expect(await sendToAccount("acc", { title: "t", body: "b", href: "/app", tag: "x" }, null)).toEqual({ sent: 0, removed: 0 });
    expect(send).not.toHaveBeenCalled();
  });

  it("removes gone subscriptions (410) and the third failure in a row, keeps the rest", async () => {
    db.subs = [sub("ok"), sub("gone"), sub("flaky", 2), sub("once")];
    send.mockImplementation(async (s: { endpoint: string }) => {
      if (s.endpoint.endsWith("/gone")) throw Object.assign(new Error("gone"), { statusCode: 410 });
      if (s.endpoint.endsWith("/flaky") || s.endpoint.endsWith("/once")) throw Object.assign(new Error("boom"), { statusCode: 500 });
    });
    const r = await sendToAccount("acc", { title: "t", body: "b", href: "/app", tag: "avi-daily" }, vapid);
    expect(r).toEqual({ sent: 1, removed: 2 });
    expect(db.removed.sort()).toEqual(["flaky", "gone"]);
    expect(JSON.parse(send.mock.calls[0]![1])).toEqual({ title: "t", body: "b", href: "/app", tag: "avi-daily" });
  });
});

describe("Avi in the e-mails", () => {
  it("adds Avi's line and picture only when asked", () => {
    const plain = renderAppEmail({ locale: "pt", heading: "H", body: "B" });
    const avi = renderAppEmail({ locale: "pt", heading: "H", body: "B", avi: { line: "Sou o Avi.", alt: "Avi" } });
    expect(plain.html).not.toContain("/app/mascot/");
    expect(avi.html).toContain("/app/mascot/acenar-160.png");
    expect(avi.text.startsWith("Sou o Avi.")).toBe(true);
  });
  it("Onda C keeps the signature and adds Avi's line with the voice on", () => {
    const off = buildOndaCMail("pt", { kind: "checkout", priceCents: 1900 });
    const on = buildOndaCMail("pt", { kind: "checkout", priceCents: 1900 }, true);
    expect(off.text).not.toContain("Sou o Avi");
    expect(on.text).toContain("Sou o Avi. Ficou um passo a meio");
    expect(on.subject).toBe(off.subject);
  });
});
