import { describe, expect, it } from "vitest";
import { memoizeAsync } from "./memo";

describe("memoizeAsync", () => {
  it("builds once for callers that arrive together and again after the time is up", async () => {
    let t = 0, builds = 0;
    const get = memoizeAsync(async () => ++builds, 1000, () => t);
    const [a, b, c] = await Promise.all([get(), get(), get()]);
    expect([a, b, c]).toEqual([1, 1, 1]);
    t = 999;
    expect(await get()).toBe(1);
    t = 1000;
    expect(await get()).toBe(2);
  });
  it("does not keep a failed build", async () => {
    let n = 0;
    const get = memoizeAsync(async () => { if (++n === 1) throw new Error("db down"); return n; }, 10_000, () => 0);
    await expect(get()).rejects.toThrow("db down");
    await Promise.resolve();
    expect(await get()).toBe(2);
  });
});
