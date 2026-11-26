import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createToastTimers, type Clock } from "./toast-timers";
import { TOAST_ACTION_MS } from "../ui/toast";

function fakeClock() {
  let t = 0;
  let timers: { at: number; fn: () => void; id: number }[] = [];
  let n = 0;
  const clock: Clock = {
    set: (fn, ms) => {
      const id = ++n;
      timers.push({ at: t + ms, fn, id });
      return id;
    },
    clear: (h) => void (timers = timers.filter((x) => x.id !== h)),
    now: () => t,
  };
  const advance = (ms: number) => {
    t += ms;
    const due = timers.filter((x) => x.at <= t);
    timers = timers.filter((x) => x.at > t);
    due.forEach((x) => x.fn());
  };
  return { clock, advance };
}

describe("toast timers (APP-520 QA I3)", () => {
  it("toasts with an action last 8 s", () => {
    expect(TOAST_ACTION_MS).toBe(8000);
    const gone: unknown[] = [];
    const { clock, advance } = fakeClock();
    const tm = createToastTimers((id) => gone.push(id), clock);
    tm.add("a", 8000);
    advance(7999);
    expect(gone).toEqual([]);
    advance(1);
    expect(gone).toEqual(["a"]);
  });

  it("stops while hovered, focused or a layer is open, and resumes with the time left only when all reasons are gone", () => {
    const gone: unknown[] = [];
    const { clock, advance } = fakeClock();
    const tm = createToastTimers((id) => gone.push(id), clock);
    tm.add("a", 8000);
    advance(3000);
    tm.pause("layer"); // e.g. the hired dialog opened after the move
    tm.pause("hover");
    advance(60_000);
    expect(gone).toEqual([]);
    expect(tm.remaining("a")).toBe(5000);
    tm.resume("layer");
    advance(10_000);
    expect(gone).toEqual([]); // still hovered
    tm.resume("hover");
    advance(4999);
    expect(gone).toEqual([]);
    advance(1);
    expect(gone).toEqual(["a"]);
  });

  it("a toast added while paused waits; removing it (Desfazer clicked, swiped away) cancels its clock", () => {
    const gone: unknown[] = [];
    const { clock, advance } = fakeClock();
    const tm = createToastTimers((id) => gone.push(id), clock);
    tm.pause("focus");
    tm.add("b", 8000);
    advance(20_000);
    expect(gone).toEqual([]);
    tm.remove("b");
    tm.resume("focus");
    advance(20_000);
    expect(gone).toEqual([]);
    expect(tm.has("b")).toBe(false);
  });

  it("the toaster pauses on pointer and focus inside it and on open layers", () => {
    const src = readFileSync(path.join(process.cwd(), "src/components/app/v2/ui/toast.tsx"), "utf8");
    expect(src).toContain('actionTimers.pause("layer")');
    expect(src).toContain('actionTimers.pause("hover")');
    expect(src).toContain('actionTimers.pause("focus")');
    expect(src).toContain("duration: Infinity");
  });
});
