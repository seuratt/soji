import { describe, expect, it } from "vitest";
import { shellTitle } from "./page-title";

describe("shellTitle (APP-532 A)", () => {
  it("a destination's own page shows the destination name (never the Hoje greeting)", () => {
    expect(shellTitle({ destinationLabel: "Hoje", atDestinationRoot: true, pageTitle: "Boa noite, Ana" })).toBe("Hoje");
  });
  it("a sub-page of a destination shows its own title", () => {
    expect(shellTitle({ destinationLabel: "Candidaturas", atDestinationRoot: false, pageTitle: "Calendário" })).toBe("Calendário");
  });
  it("an account page (no destination) shows its title", () => {
    expect(shellTitle({ destinationLabel: null, atDestinationRoot: false, pageTitle: "Definições" })).toBe("Definições");
  });
  it("falls back to the destination until the page reports, and to empty", () => {
    expect(shellTitle({ destinationLabel: "Candidaturas", atDestinationRoot: false, pageTitle: null })).toBe("Candidaturas");
    expect(shellTitle({ destinationLabel: null, atDestinationRoot: false, pageTitle: null })).toBe("");
  });
});
