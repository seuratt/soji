import { afterEach, describe, expect, it, vi } from "vitest";

const hooks = vi.hoisted(() => ({
  effect: null as null | (() => void | (() => void)),
  canvas: null as unknown as HTMLCanvasElement,
}));
vi.mock("react", async (importOriginal) => ({
  ...await importOriginal<typeof import("react")>(),
  useRef: () => ({ current: hooks.canvas }),
  useEffect: (effect: () => void | (() => void)) => { hooks.effect = effect; },
}));
import { Particles } from "./particles";

function mount(reduced = false) {
  const frames = new Map<number, FrameRequestCallback>();
  const listeners = new Map<string, () => void>();
  let nextId = 0;
  const context = { setTransform: vi.fn(), clearRect: vi.fn(), beginPath: vi.fn(), arc: vi.fn(), fill: vi.fn(), fillStyle: "" };
  hooks.canvas = { getContext: () => context, style: {} } as unknown as HTMLCanvasElement;
  const media = {
    matches: reduced,
    addEventListener: (_event: string, handler: () => void) => { listeners.set("motion", handler); },
    removeEventListener: () => { listeners.delete("motion"); },
  };
  const doc = {
    hidden: false,
    addEventListener: (_event: string, handler: () => void) => { listeners.set("visibility", handler); },
    removeEventListener: () => { listeners.delete("visibility"); },
  };
  vi.stubGlobal("window", {
    innerWidth: 320, innerHeight: 640, devicePixelRatio: 1,
    matchMedia: () => media,
    addEventListener: (_event: string, handler: () => void) => { listeners.set("resize", handler); },
    removeEventListener: () => { listeners.delete("resize"); },
  });
  vi.stubGlobal("document", doc);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => { frames.set(++nextId, callback); return nextId; });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => { frames.delete(id); });
  Particles();
  const cleanup = hooks.effect!();
  return {
    frames, listeners, media, doc, context,
    emit: (event: string) => listeners.get(event)?.(),
    frame: () => {
      const [id, callback] = [...frames][0];
      frames.delete(id);
      callback(100);
    },
    cleanup: () => { if (typeof cleanup === "function") cleanup(); },
  };
}

afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

describe("particle motion preference", () => {
  it("renders a static frame with reduced motion and never schedules a loop on resize or visibility", () => {
    const scene = mount(true);
    expect(scene.context.clearRect).toHaveBeenCalledTimes(1);
    expect(scene.frames.size).toBe(0);
    scene.emit("resize");
    scene.doc.hidden = true;
    scene.emit("visibility");
    scene.doc.hidden = false;
    scene.emit("visibility");
    expect(scene.frames.size).toBe(0);
    scene.cleanup();
    expect(scene.listeners.size).toBe(0);
  });

  it("responds to runtime preference/visibility changes with at most one pending frame and cleans up", () => {
    const scene = mount();
    expect(scene.frames.size).toBe(1);
    scene.frame();
    expect(scene.frames.size).toBe(1);
    scene.media.matches = true;
    scene.emit("motion");
    expect(scene.frames.size).toBe(0);
    scene.media.matches = false;
    scene.emit("motion");
    scene.emit("visibility");
    expect(scene.frames.size).toBe(1);
    scene.doc.hidden = true;
    scene.emit("visibility");
    expect(scene.frames.size).toBe(0);
    scene.doc.hidden = false;
    scene.emit("visibility");
    expect(scene.frames.size).toBe(1);
    scene.cleanup();
    expect(scene.frames.size).toBe(0);
    expect(scene.listeners.size).toBe(0);
  });
});
