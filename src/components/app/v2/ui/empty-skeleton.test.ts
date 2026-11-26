import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { EmptyState } from "./empty-state";
import { Illustration, ILLUSTRATIONS, type IllustrationName } from "./illustration";
import { LoadingStatus, RowSkeleton } from "./skeleton";
import { createDelayedFlag } from "../hooks/delayed-flag";

const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
const NAMES: IllustrationName[] = ["jobs-saved", "applications", "money", "hours", "prep", "notifications", "offline"];

describe("Illustration (APP-509)", () => {
  it("has the 7 names, all decorative SVGs with no text and no raw colours", () => {
    expect(Object.keys(ILLUSTRATIONS).sort()).toEqual([...NAMES].sort());
    for (const name of NAMES) {
      const out = html(h(Illustration, { name }));
      expect(out).toMatch(/^<svg class="v2-ill" viewBox="0 0 148 112" aria-hidden="true" focusable="false"/);
      expect(out).not.toMatch(/<text/);
      expect(out).not.toMatch(/#[0-9a-f]{3,6}\b/i);
      expect(out.match(/var\(--v2-brand\)/g)?.length, name).toBe(1); // exactly one brand element
      expect(out).not.toContain("--v2-brand-soft");
      expect(out).toContain('stroke="currentColor"'); // stroke follows the theme (fg-3)
    }
  });

  it("an asset entry renders both theme images, hidden from assistive tech", () => {
    const saved = ILLUSTRATIONS.money;
    ILLUSTRATIONS.money = { kind: "asset", light: "/app/ill/money-light.svg", dark: "/app/ill/money-dark.svg" };
    try {
      const out = html(h(Illustration, { name: "money" }));
      expect(out).toMatch(/^<span class="v2-ill" aria-hidden="true"/);
      expect(out).toContain('class="v2-ill-light" src="/app/ill/money-light.svg" alt=""');
      expect(out).toContain('class="v2-ill-dark" src="/app/ill/money-dark.svg" alt=""');
    } finally {
      ILLUSTRATIONS.money = saved;
    }
  });
});

describe("EmptyState (APP-509)", () => {
  it("renders illustration, heading, body and at most one primary", () => {
    const out = html(
      h(EmptyState, {
        illustration: "jobs-saved",
        title: "Ainda não guardaste vagas",
        body: "Toca em Guardar numa vaga.",
        primary: { label: "Ver vagas para ti", href: "/app/jobs" },
        secondary: { label: "Adicionar à mão", onClick: () => {} },
      }),
    );
    expect(out).toContain('data-name="jobs-saved"');
    expect(out).toMatch(/<h2 class="v2-heading v2-empty-title">Ainda não guardaste vagas<\/h2>/);
    expect(out).toContain('<p class="v2-empty-body">');
    expect(out.match(/v2-btn--primary/g)?.length).toBe(1);
    expect(out).toContain("v2-btn--ghost");
    expect(out).toMatch(/<a class="v2-btn v2-btn--primary"[^>]*href="\/app\/jobs"/);
  });

  it("works without illustration or actions and with h3", () => {
    const out = html(h(EmptyState, { title: "Nada", headingLevel: 3 }));
    expect(out).toContain("<h3");
    expect(out).not.toContain("v2-empty-actions");
    expect(out).not.toContain("v2-ill");
  });
});

describe("RowSkeleton (APP-509)", () => {
  it("keeps the Row box and is hidden from assistive tech", () => {
    const out = html(h(RowSkeleton, { count: 3, leading: true }));
    expect(out.match(/class="v2-row v2-row-skel" aria-hidden="true"/g)?.length).toBe(3);
    expect(out).not.toContain('role="status"');
    expect(out).toContain("v2-skel-line--title");
    expect(out).toContain("v2-skel-line--meta");
    expect(out.match(/v2-skel-icon/g)?.length).toBe(3);
  });
});

describe("LoadingStatus (APP-509)", () => {
  it("is always present, empty when idle and carries the label while loading", () => {
    const idle = html(h(LoadingStatus, { loading: false, label: "A carregar…" }));
    const busy = html(h(LoadingStatus, { loading: true, label: "A carregar…" }));
    expect(idle).toMatch(/^<span role="status" aria-live="polite" class="sr-only"[^>]*><\/span>$/);
    expect(busy).toMatch(/^<span role="status" aria-live="polite" class="sr-only"[^>]*>A carregar…<\/span>$/);
  });
});

describe("createDelayedFlag (useDelayedFlag, APP-509)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("a load shorter than the delay never shows", () => {
    const seen: boolean[] = [];
    const f = createDelayedFlag(300, (v) => seen.push(v));
    f.set(true);
    vi.advanceTimersByTime(299);
    f.set(false);
    vi.advanceTimersByTime(1000);
    expect(seen).toEqual([]);
  });

  it("a long load shows at the delay and hides immediately when done", () => {
    const seen: boolean[] = [];
    const f = createDelayedFlag(300, (v) => seen.push(v));
    f.set(true);
    vi.advanceTimersByTime(300);
    expect(seen).toEqual([true]);
    f.set(false);
    expect(seen).toEqual([true, false]);
  });

  it("repeated true does not restart the timer; dispose cancels it", () => {
    const seen: boolean[] = [];
    const f = createDelayedFlag(300, (v) => seen.push(v));
    f.set(true);
    vi.advanceTimersByTime(200);
    f.set(true);
    vi.advanceTimersByTime(100);
    expect(seen).toEqual([true]);
    const g = createDelayedFlag(300, (v) => seen.push(v));
    g.set(true);
    g.dispose();
    vi.advanceTimersByTime(1000);
    expect(seen).toEqual([true]);
  });
});
