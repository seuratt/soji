import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { matchCardProps, matchPopupProps } from "./props";
import { isMatchOn } from "./settings";
import { JobMatchCard } from "@/components/job-match/match-card";

// The founder-seat form needs the next-intl client router; the closed card never shows it.
vi.mock("@/components/pro/pro-parts", () => ({ WaitlistForm: () => null }));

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
    expect(Object.keys(matchPopupProps(true, "pt")!.copy).sort()).toEqual(["more", "popup"]);
  });
});
