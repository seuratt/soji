import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { matchCardProps, matchPopupProps } from "./props";
import { isMatchOn } from "./settings";
import type { Gap, Reason } from "./score";
import { JobMatchCard } from "@/components/job-match/match-card";

// The founder-seat form needs the next-intl client router; the closed card never shows it.
vi.mock("@/components/pro/pro-parts", () => ({ WaitlistForm: () => null }));
vi.mock("@/components/track-link", () => ({ TrackLink: () => null }));

const where = { section: "world" as const, slug: "acme-analyst-lisbon", locale: "pt", jobRef: "world-acme-analyst-lisbon" };

describe("switch job_match_card", () => {
  it("is on only for the exact value 'true'", () => {
    expect(isMatchOn("true")).toBe(true);
    for (const v of [undefined, null, "", "false", "TRUE", "1", "on"]) expect(isMatchOn(v)).toBe(false);
  });

  it("off: no card props and no popup line, so nothing renders", () => {
    expect(matchCardProps(false, where)).toBeNull();
    expect(matchPopupProps(false, "pt")).toBeNull();
  });

  it("on: the card renders its closed state in the page language; the popup gets only its own lines", () => {
    const props = matchCardProps(true, where);
    expect(props).not.toBeNull();
    const html = renderToStaticMarkup(createElement(JobMatchCard, { ...props!, gate: null }));
    expect(html).toContain('id="job-match"');
    expect(html).toContain("A tua compatibilidade com esta vaga");
    expect(html).not.toContain("<form");
    // Outline open button: the page's Apply stays the only solid button.
    expect(html).toMatch(/<button[^>]*border-2[^>]*>Ver a minha compatibilidade</);
    expect(html).not.toMatch(/<button[^>]*bg-accent-button[^>]*>Ver a minha compatibilidade</);
    expect(Object.keys(matchPopupProps(true, "pt")!.copy).sort()).toEqual(["more", "popup", "verdict"]);
  });
});

describe("lineText", () => {
  it("fills every placeholder of every reason and gap", async () => {
    const { lineText } = await import("@/components/job-match/match-card");
    const { matchCopy } = await import("./copy");
    const items: (Reason | Gap)[] = [
      { k: "worldwide" }, { k: "country", c: "PT" }, { k: "office_here", codes: ["PT"] }, { k: "field" }, { k: "role" }, { k: "language", codes: ["de"] }, { k: "words", words: ["figma"] },
      { k: "country_closed", c: "PT" }, { k: "office_abroad", codes: ["GB"] }, { k: "language_missing", codes: ["de"] }, { k: "field_other" }, { k: "role_different" },
      { k: "words_missing", words: ["sql"] }, { k: "language_check", codes: ["de"] }, { k: "country_list", codes: ["GB", "US"] }, { k: "country_unknown" },
    ];
    for (const l of ["en", "pt", "es", "fr", "de", "it", "hi"]) for (const it of items) expect(lineText(matchCopy(l), it, l), `${l}:${it.k}`).not.toMatch(/\{\w+\}/);
  });
});
