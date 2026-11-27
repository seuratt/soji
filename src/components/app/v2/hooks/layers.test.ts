import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { ActionRefused, createUndoable, type UndoToastApi } from "./undoable";
import { layerHref } from "./url-layer";

const copy = { undo: "Desfazer", undone: "Reposto", retry: "Tentar outra vez", failed: "Falhou", undoFailed: "Não desfez" };

function fakeToast() {
  const shown: { kind: "show" | "error"; message: string; action?: { label: string; onClick: () => void }; tone?: string }[] = [];
  const api: UndoToastApi = {
    show: (message, o) => void shown.push({ kind: "show", message, action: o?.action, tone: o?.tone }),
    error: (message, o) => void shown.push({ kind: "error", message, action: o?.action }),
  };
  return { api, shown };
}
const flush = () => new Promise((r) => setTimeout(r, 0));

describe("createUndoable (APP-507)", () => {
  it("runs the action at once and offers Desfazer", async () => {
    const { api, shown } = fakeToast();
    const doFn = vi.fn();
    const ok = await createUndoable(api, copy)({ do: doFn, undo: vi.fn(), message: "Apagado" });
    expect(ok).toBe(true);
    expect(doFn).toHaveBeenCalledTimes(1);
    expect(shown[0]).toMatchObject({ kind: "show", message: "Apagado", action: { label: "Desfazer" } });
  });

  it("Desfazer calls the inverse once even when clicked twice, then says Reposto", async () => {
    const { api, shown } = fakeToast();
    let resolve!: () => void;
    const undo = vi.fn(() => new Promise<void>((r) => (resolve = r)));
    await createUndoable(api, copy)({ do: vi.fn(), undo, message: "Apagado" });
    shown[0].action!.onClick();
    shown[0].action!.onClick();
    resolve();
    await flush();
    shown[0].action!.onClick();
    await flush();
    expect(undo).toHaveBeenCalledTimes(1);
    expect(shown.at(-1)).toMatchObject({ kind: "show", message: "Reposto", tone: "success" });
  });

  it("a failing action shows an error with Tentar outra vez, which runs it again", async () => {
    const { api, shown } = fakeToast();
    const doFn = vi.fn().mockRejectedValueOnce(new Error("x")).mockResolvedValueOnce(undefined);
    const ok = await createUndoable(api, copy)({ do: doFn, undo: vi.fn(), message: "Apagado" });
    expect(ok).toBe(false);
    expect(shown[0]).toMatchObject({ kind: "error", message: "Falhou", action: { label: "Tentar outra vez" } });
    shown[0].action!.onClick();
    await flush();
    expect(doFn).toHaveBeenCalledTimes(2);
    expect(shown.at(-1)).toMatchObject({ kind: "show", message: "Apagado" });
  });

  it("a failing undo shows an error and lets the person try once more", async () => {
    const { api, shown } = fakeToast();
    const undo = vi.fn().mockRejectedValueOnce(new Error("x")).mockResolvedValueOnce(undefined);
    await createUndoable(api, copy)({ do: vi.fn(), undo, message: "Apagado", undoneMessage: "Voltou" });
    shown[0].action!.onClick();
    await flush();
    expect(shown.at(-1)).toMatchObject({ kind: "error", message: "Não desfez", action: { label: "Desfazer" } });
    shown.at(-1)!.action!.onClick();
    await flush();
    expect(undo).toHaveBeenCalledTimes(2);
    expect(shown.at(-1)).toMatchObject({ message: "Voltou" });
  });

  it("passes a secondary action (APP-527: Ver) next to Desfazer without undoing", async () => {
    const shown: { message: string; secondary?: { label: string; onClick: () => void } }[] = [];
    const undo = vi.fn();
    const see = vi.fn();
    const run = createUndoable({ show: (message, o) => shown.push({ message, secondary: o?.secondary }), error: () => {} }, copy);
    await run({ do: () => {}, undo, message: "Pago", secondaryAction: { label: "Ver", onClick: see } });
    expect(shown[0]?.secondary?.label).toBe("Ver");
    shown[0]!.secondary!.onClick();
    expect(see).toHaveBeenCalledOnce();
    expect(undo).not.toHaveBeenCalled();
  });

  it("uses a custom error message", async () => {
    const { api, shown } = fakeToast();
    await createUndoable(api, copy)({ do: () => Promise.reject(new Error()), undo: vi.fn(), message: "x", errorMessage: "Não apagou" });
    expect(shown[0].message).toBe("Não apagou");
  });
});

describe("layerHref (APP-507)", () => {
  it("sets, replaces and removes the parameter, keeping the others in order", () => {
    expect(layerHref("/pt/app/jobs", "view=all&q=qa", "job", "a-b")).toBe("/pt/app/jobs?view=all&q=qa&job=a-b");
    expect(layerHref("/pt/app/jobs", "?view=all&job=x", "job", "y")).toBe("/pt/app/jobs?view=all&job=y");
    expect(layerHref("/pt/app/jobs", "view=all&job=x", "job", null)).toBe("/pt/app/jobs?view=all");
    // APP-518 QA M3: commas and colons stay literal.
    expect(layerHref("/pt/app/jobs", "cmp=a%2Ctech%3Ab", "compare", "1")).toBe("/pt/app/jobs?cmp=a,tech:b&compare=1");
    expect(layerHref("/pt/app/jobs", "job=x", "job", null)).toBe("/pt/app/jobs");
    expect(layerHref("/pt/app", "", "app", "12")).toBe("/pt/app?app=12");
  });
});

import { chooseFocus, FALLBACK_SELECTORS } from "./focus-return";

const el = (connected = true) => ({ isConnected: connected, focus: vi.fn() });

describe("chooseFocus (APP-507, QA O2)", () => {
  it("prefers an explicit target that is still in the page", () => {
    const after = el();
    expect(chooseFocus({ active: el(), isBody: false, after, fallback: el() })).toBe(after);
  });
  it("leaves focus alone when the focused element still exists", () => {
    expect(chooseFocus({ active: el(), isBody: false, fallback: el() })).toBeNull();
  });
  it("falls back when the focused element was removed or focus is on <body>", () => {
    const fb = el();
    expect(chooseFocus({ active: el(false), isBody: false, fallback: fb })).toBe(fb);
    expect(chooseFocus({ active: null, isBody: true, fallback: fb })).toBe(fb);
    expect(chooseFocus({ active: el(), isBody: true, after: el(false), fallback: fb })).toBe(fb);
  });
  it("does nothing when there is no fallback", () => {
    expect(chooseFocus({ active: null, isBody: true, fallback: null })).toBeNull();
  });
  it("fallback order: v2 main, v1 main, page h1, main", () => {
    expect(FALLBACK_SELECTORS).toEqual(["#main", "#app-main", "main h1", "h1", "main"]);
  });
});

describe("createUndoable refocus (APP-507, QA O2)", () => {
  it("asks to refocus with focusAfter after a successful action, never after a failure", async () => {
    const { api } = fakeToast();
    const refocus = vi.fn();
    const after = () => null;
    await createUndoable(api, copy, refocus)({ do: vi.fn(), undo: vi.fn(), message: "x", focusAfter: after });
    expect(refocus).toHaveBeenCalledWith(after);
    refocus.mockClear();
    await createUndoable(api, copy, refocus)({ do: () => Promise.reject(new Error()), undo: vi.fn(), message: "x" });
    expect(refocus).not.toHaveBeenCalled();
  });
});

describe("createUndoable focusAfterUndo (APP-520 QA I2)", () => {
  it("refocuses with focusAfterUndo once the undo succeeded, not when it is refused", async () => {
    const { api, shown } = fakeToast();
    const refocus = vi.fn();
    const back = () => null;
    await createUndoable(api, copy, refocus)({ do: vi.fn(), undo: vi.fn(), message: "x", focusAfterUndo: back });
    refocus.mockClear();
    await shown.at(-1)!.action!.onClick();
    await flush();
    expect(refocus).toHaveBeenCalledWith(back);
    refocus.mockClear();
    await createUndoable(api, copy, refocus)({ do: vi.fn(), undo: () => Promise.reject(new ActionRefused("mudou")), message: "y", focusAfterUndo: back });
    refocus.mockClear();
    await shown.at(-1)!.action!.onClick();
    await flush();
    expect(refocus).not.toHaveBeenCalled();
  });
});

describe("layer title focus (APP-517)", () => {
  const css = readFileSync(path.join(process.cwd(), "src/app/(app)/app-v2.css"), "utf8");
  it("the programmatically focused title (tabindex=-1) draws no focus ring", () => {
    expect(css).toMatch(/\.v2-layer-title\[tabindex="-1"\]:focus-visible\s*\{\s*outline:\s*none/);
    expect(css).not.toMatch(/\.v2-layer-title:focus-visible\s*\{[^}]*outline:\s*2px/);
  });
});

describe("ActionRefused (APP-519 QA I1/I2)", () => {
  it("a refused do shows its message with no retry; a network error keeps the retry", async () => {
    const { ActionRefused } = await import("./undoable");
    const { api, shown } = fakeToast();
    await createUndoable(api, copy)({ do: () => Promise.reject(new ActionRefused("Limite do Grátis")), undo: vi.fn(), message: "x" });
    expect(shown.at(-1)).toEqual({ kind: "error", message: "Limite do Grátis", action: undefined });
    await createUndoable(api, copy)({ do: () => Promise.reject(new TypeError("Failed to fetch")), undo: vi.fn(), message: "x", errorMessage: "Sem ligação" });
    expect(shown.at(-1)).toMatchObject({ kind: "error", message: "Sem ligação", action: { label: "Tentar outra vez" } });
  });
  it("a refused undo shows its message once and cannot be retried; a network failure offers Desfazer again", async () => {
    const { ActionRefused } = await import("./undoable");
    const { api, shown } = fakeToast();
    const undo = vi.fn().mockRejectedValue(new ActionRefused("Mudou entretanto"));
    await createUndoable(api, copy)({ do: vi.fn(), undo, message: "Movida" });
    shown[0].action!.onClick();
    await flush();
    expect(shown.at(-1)).toEqual({ kind: "error", message: "Mudou entretanto", action: undefined });
    shown[0].action!.onClick();
    await flush();
    expect(undo).toHaveBeenCalledTimes(1);
    const { api: api2, shown: shown2 } = fakeToast();
    await createUndoable(api2, copy)({ do: vi.fn(), undo: vi.fn().mockRejectedValue(new TypeError("x")), message: "Movida", undoErrorMessage: "Sem ligação" });
    shown2[0].action!.onClick();
    await flush();
    expect(shown2.at(-1)).toMatchObject({ kind: "error", message: "Sem ligação", action: { label: "Desfazer" } });
  });
});

import { shouldReclaim } from "./focus-return";

describe("guardFocus / shouldReclaim (APP-537, Sonner focus return)", () => {
  const target = { id: "t" } as unknown as Element;
  const other = { id: "o" } as unknown as Element;
  it("takes focus back when something else grabbed it without the person acting", () => {
    expect(shouldReclaim({ userActed: false, targetConnected: true, nowFocused: other, target })).toBe(true);
  });
  it("never fights a key or pointer press", () => {
    expect(shouldReclaim({ userActed: true, targetConnected: true, nowFocused: other, target })).toBe(false);
  });
  it("leaves focus in a layer that opened meanwhile", () => {
    expect(shouldReclaim({ userActed: false, targetConnected: true, nowFocused: other, target, inLayer: true })).toBe(false);
  });
  it("does nothing when the target left the page or still has focus", () => {
    expect(shouldReclaim({ userActed: false, targetConnected: false, nowFocused: other, target })).toBe(false);
    expect(shouldReclaim({ userActed: false, targetConnected: true, nowFocused: target, target })).toBe(false);
  });
});
