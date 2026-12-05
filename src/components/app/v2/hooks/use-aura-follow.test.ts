import { describe, expect, it } from "vitest";
import { auraX, createAuraFollower } from "./use-aura-follow";

describe("auraX (motion M11)", () => {
  it("follows the pointer inside 15–85 %", () => {
    expect(auraX(150, 100, 200)).toBe(25);
    expect(auraX(100, 100, 200)).toBe(15);
    expect(auraX(400, 100, 200)).toBe(85);
    expect(auraX(10, 0, 0)).toBe(50);
  });
});

function fakeEl(left = 100, width = 200) {
  const props = new Map<string, string>();
  return {
    props,
    getBoundingClientRect: () => ({ left, width }) as DOMRect,
    style: { setProperty: (k: string, v: string) => void props.set(k, v), removeProperty: (k: string) => (props.delete(k), "") },
  };
}

function frames() {
  const q = new Map<number, () => void>();
  let n = 0;
  return {
    raf: (cb: () => void) => (q.set(++n, cb), n),
    caf: (id: number) => void q.delete(id),
    flush: () => {
      const cbs = [...q.values()];
      q.clear();
      cbs.forEach((cb) => cb());
    },
  };
}

describe("createAuraFollower (motion M11)", () => {
  it("writes once per frame with the latest pointer x", () => {
    const f = frames();
    const el = fakeEl();
    const a = createAuraFollower(f.raf, f.caf);
    a.move(el, 120);
    a.move(el, 150);
    f.flush();
    expect(el.props.get("--v2-ax")).toBe("25%");
  });

  it("a frame queued before the pointer left never writes: clearing wins", () => {
    const f = frames();
    const el = fakeEl();
    const a = createAuraFollower(f.raf, f.caf);
    a.move(el, 150);
    a.move(null, 0); // left the CTA before the frame
    f.flush();
    expect(el.props.has("--v2-ax")).toBe(false);
  });

  it("moving to another CTA clears the first and writes only the second", () => {
    const f = frames();
    const one = fakeEl();
    const two = fakeEl(0, 100);
    const a = createAuraFollower(f.raf, f.caf);
    a.move(one, 150);
    f.flush();
    a.move(two, 50);
    f.flush();
    expect(one.props.has("--v2-ax")).toBe(false);
    expect(two.props.get("--v2-ax")).toBe("50%");
  });

  it("dispose cancels the pending frame and clears", () => {
    const f = frames();
    const el = fakeEl();
    const a = createAuraFollower(f.raf, f.caf);
    a.move(el, 150);
    a.dispose();
    f.flush();
    expect(el.props.has("--v2-ax")).toBe(false);
  });
});
