import { describe, expect, it } from "vitest";
import { shellTitle } from "./page-title";

describe("shellTitle (APP-532 A)", () => {
  it("a destination's own page shows the destination name (never the Hoje greeting)", () => {
    expect(shellTitle({ destinationLabel: "Hoje", atDestinationRoot: true, pageTitle: "Boa noite, Ana" })).toBe("Hoje");
  });
  it("a sub-page of a destination shows its own title", () => {
    expect(shellTitle({ destinationLabel: "Candidaturas", atDestinationRoot: false, pageTitle: "Treino de entrevista" })).toBe("Treino de entrevista");
  });
  it("an account page (no destination) shows its title", () => {
    expect(shellTitle({ destinationLabel: null, atDestinationRoot: false, pageTitle: "Definições" })).toBe("Definições");
  });
  it("falls back to the destination until the page reports, and to empty", () => {
    expect(shellTitle({ destinationLabel: "Candidaturas", atDestinationRoot: false, pageTitle: null })).toBe("Candidaturas");
    expect(shellTitle({ destinationLabel: null, atDestinationRoot: false, pageTitle: null })).toBe("");
  });
  it("calendar move: /calendar is a destination root, so the top bar says the destination name, not Candidaturas", async () => {
    const { activeDestination, destinations } = await import("../shell/nav-config");
    const { SHELL_COPY } = await import("@/lib/app/copy-shell");
    const base = "/pt/app";
    for (const path of ["/pt/app/calendar", "/pt/app/calendar/"]) {
      const key = activeDestination(path, base);
      expect(key).toBe("calendar");
      const root = destinations(base).find((d) => d.key === key)!.href;
      const atRoot = path.replace(/\/$/, "") === root;
      expect(shellTitle({ destinationLabel: SHELL_COPY.pt.nav[key!], atDestinationRoot: atRoot, pageTitle: "Calendário" })).toBe("Calendário");
      expect(shellTitle({ destinationLabel: SHELL_COPY.pt.nav[key!], atDestinationRoot: atRoot, pageTitle: null })).toBe("Calendário");
    }
    expect(SHELL_COPY.en.nav.calendar).toBe("Calendar");
    expect(SHELL_COPY.es.nav.calendar).toBe("Calendario");
  });
});
