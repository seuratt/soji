import { describe, expect, it } from "vitest";
import { createReturnWatch } from "./return-watch";

describe("return watch (APP-552 QA I1)", () => {
  it("a hidden → visible while startApply is still pending still asks", async () => {
    const w = createReturnWatch();
    let resolve!: () => void;
    const pending = new Promise<void>((r) => (resolve = r));
    // Click: arm synchronously, then the server action is awaited.
    w.arm();
    const recording = pending.then(() => "recorded");
    // The new tab takes over at once (hidden), and the person comes back before the server answers.
    w.away();
    const askedNow = w.back();
    resolve();
    expect(await recording).toBe("recorded");
    expect(askedNow).toBe(true);
  });
  it("asks once, and never without leaving or arming", () => {
    const w = createReturnWatch();
    expect(w.back()).toBe(false);
    w.away();
    expect(w.back()).toBe(false);
    w.arm();
    expect(w.back()).toBe(false);
    w.away();
    expect(w.back()).toBe(true);
    w.away();
    expect(w.back()).toBe(false);
  });
  it("a failed recording disarms", () => {
    const w = createReturnWatch();
    w.arm();
    w.away();
    w.disarm();
    expect(w.back()).toBe(false);
  });
});
