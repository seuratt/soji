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

it("a late failure cannot evict a newer result after the TTL expires", async () => {
  let now = 0;
  let fail!: (cause: Error) => void;
  let calls = 0;
  const slow = new Promise<number>((_, reject) => { fail = reject; });
  const read = memoizeAsync(() => ++calls === 1 ? slow : Promise.resolve(calls), 10, () => now);
  const old = read();
  now = 10;
  expect(await read()).toBe(2);
  fail(new Error("first request expired"));
  await expect(old).rejects.toThrow("expired");
  expect(await read()).toBe(2);
  expect(calls).toBe(2);
});
