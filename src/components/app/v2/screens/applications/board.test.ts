import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { APPLICATIONS_COPY } from "@/lib/app/copy-applications";
import { ApplicationsBoard, isMoveKey } from "./board";

const CSS = readFileSync(path.join(process.cwd(), "src/app/(app)/app-v2.css"), "utf8");
const c = APPLICATIONS_COPY.pt;
const row = (id: string, status: "SAVED" | "INTERVIEW", title: string) => ({
  id,
  title,
  company: "Co",
  status,
  lastChangeAt: "2026-11-20T10:00:00Z",
  appliedAt: null,
  eventAt: null,
  eventKind: null,
  preparedAt: null,
  href: null,
  external: false,
  notes: null,
});
const render = (stage: "SAVED" | null = null) =>
  renderToStaticMarkup(
    h(ApplicationsBoard, {
      rows: [row("a", "SAVED", "Tradutor"), row("b", "INTERVIEW", "Annotator")],
      closedCount: 2,
      stage,
      c,
      locale: "pt",
      now: new Date("2026-11-26T10:00:00Z"),
      leaving: null,
      announce: "",
      onMove: () => {},
      onOpen: () => {},
      onShowClosed: () => {},
    }),
  );

describe("Candidaturas › Quadro (APP-520)", () => {
  it("M (no modifiers) opens Mover para from the keyboard", () => {
    expect(isMoveKey({ key: "m", altKey: false, ctrlKey: false, metaKey: false })).toBe(true);
    expect(isMoveKey({ key: "M", altKey: false, ctrlKey: false, metaKey: false })).toBe(true);
    expect(isMoveKey({ key: "m", altKey: false, ctrlKey: false, metaKey: true })).toBe(false);
    expect(isMoveKey({ key: "n", altKey: false, ctrlKey: false, metaKey: false })).toBe(false);
  });

  it("every card is a focusable button (Enter opens the panel) with the keyboard hint and a labelled move button", () => {
    const html = render();
    expect(html).toContain('<button type="button" class="v2-bcard-hit" aria-describedby="bcard-hint">Tradutor</button>');
    expect(html).toContain(`id="bcard-hint"`);
    expect(html).toContain(c.v2.board.cardHint);
    expect(html).toContain(`aria-label="${c.v2.board.moveTo}: Annotator"`);
    expect(html).toContain('draggable="true"');
  });

  it("has the 6 live columns, narrow empty ones, a polite live region and the closed note", () => {
    const html = render();
    expect(html.match(/class="v2-bcol"/g)?.length).toBe(6);
    expect(html.match(/data-empty=""/g)?.length).toBe(4);
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("2 encerradas na lista");
    expect(html).toContain('role="region"');
    // Not focusable until it overflows (the edge fade decides on the client).
    expect(html).not.toMatch(/class="v2-board[^"]*"[^>]*tabindex/);
  });

  it("a stage filter shows only that column (and no closed note)", () => {
    const html = render("SAVED");
    expect(html.match(/class="v2-bcol"/g)?.length).toBe(1);
    expect(html).not.toContain("encerradas na lista");
  });

  it("scrolls only inside itself; empty columns are 56 px; drag visuals as the ticket", () => {
    expect(CSS).toMatch(/\.v2-board \{[^}]*overflow-x: auto/);
    expect(CSS).toMatch(/\.v2-bcol\[data-empty\] \{ flex: 0 0 56px; min-width: 56px; max-width: 56px/);
    expect(CSS).toMatch(/\.v2-bcard\[data-dragging\] \{ cursor: grabbing; transform: rotate\(1deg\) scale\(1\.02\)/);
    // Non-empty columns flex between 220 and 300 px so every live stage fits at 1440 when it can.
    expect(CSS).toMatch(/\.v2-bcol \{[^}]*flex: 1 1 220px; min-width: 220px; max-width: 300px/);
    // With a mouse the move button appears on hover/focus-within; on touch it stays visible.
    expect(CSS).toMatch(/@media \(hover: hover\) and \(pointer: fine\) \{\s*\.soji-app\[data-ui="v2"\] \.v2-bcard-move \{ opacity: 0/);
  });
});
