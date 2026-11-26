import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signUndo, UNDO_TTL_MS, verifyUndo } from "./undo-token";

beforeEach(() => vi.stubEnv("AUTH_SECRET", "test-secret"));
afterEach(() => vi.unstubAllEnvs());

describe("undo tokens (APP-519)", () => {
  const now = 1_700_000_000_000;
  it("round-trips for the same account and kind", () => {
    const t = signUndo("move", "acc1", { id: "a1", status: "SAVED" }, now);
    expect(verifyUndo(t, "move", "acc1", now + 1000)).toEqual({ id: "a1", status: "SAVED" });
  });
  it("rejects another account, another kind and an expired token", () => {
    const t = signUndo("move", "acc1", { id: "a1" }, now);
    expect(verifyUndo(t, "move", "acc2", now)).toBeNull();
    expect(verifyUndo(t, "delete", "acc1", now)).toBeNull();
    expect(verifyUndo(t, "move", "acc1", now + UNDO_TTL_MS + 1)).toBeNull();
  });
  it("rejects an edited payload or signature, and junk", () => {
    const t = signUndo("move", "acc1", { id: "a1", status: "SAVED" }, now);
    const [body, sig] = t.split(".");
    const forged = Buffer.from(JSON.stringify({ k: "move", a: "acc1", e: now + 999999, p: { id: "a1", status: "OFFER" } })).toString("base64url");
    expect(verifyUndo(`${forged}.${sig}`, "move", "acc1", now)).toBeNull();
    expect(verifyUndo(`${body}.${sig}x`, "move", "acc1", now)).toBeNull();
    expect(verifyUndo("nope", "move", "acc1", now)).toBeNull();
    expect(verifyUndo(42, "move", "acc1", now)).toBeNull();
    expect(verifyUndo(undefined, "move", "acc1", now)).toBeNull();
  });
  it("a different secret does not verify", () => {
    const t = signUndo("move", "acc1", { id: "a1" }, now);
    vi.stubEnv("AUTH_SECRET", "other");
    expect(verifyUndo(t, "move", "acc1", now)).toBeNull();
  });
});
