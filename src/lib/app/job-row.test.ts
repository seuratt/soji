import { describe, expect, it } from "vitest";
import { isFreshJob, jobWhere } from "./job-row";
import { JOBS_COPY } from "./copy-jobs";

describe("jobWhere", () => {
  const pt = JOBS_COPY.pt.v2;
  it("remote roles show only the region; worldwide → Mundo (the ad's note stays for the panel)", () => {
    expect(jobWhere({ location: "Worldwide", remote: true }, "pt", pt)).toEqual({ label: "Mundo", full: null });
    expect(jobWhere({ location: "Worldwide (no mainframe access needed)", remote: true }, "pt", pt).label).toBe("Mundo");
    expect(jobWhere({ location: "", remote: true }, "en", JOBS_COPY.en.v2).label).toBe("Worldwide");
    expect(jobWhere({ location: "Worldwide" }, "es", JOBS_COPY.es.v2).label).toBe("Mundo");
  });
  it("countries in pt-PT, not pt-BR", () => {
    expect(jobWhere({ location: "United Kingdom", remote: true }, "pt", pt).label).toBe("Reino Unido");
    expect(jobWhere({ location: "Estonia", remote: true }, "pt", pt).label).toBe("Estónia");
  });
  it("long lists shortened, full list kept for the tooltip; repeated names once", () => {
    expect(jobWhere({ location: "Australia, Austria, Belgium, Canada, France, Germany", remote: true }, "pt", pt)).toEqual({
      label: "Austrália, Áustria +4",
      full: "Austrália, Áustria, Bélgica, Canadá, França, Alemanha",
    });
    expect(jobWhere({ location: "France, France, Germany", remote: true }, "pt", pt)).toEqual({ label: "França, Alemanha", full: null });
  });
  it("not remote: mode in front of the place", () => {
    expect(jobWhere({ location: "Porto", remote: false }, "pt", pt).label).toBe("Presencial · Porto");
    expect(jobWhere({ location: "", remote: false }, "en", JOBS_COPY.en.v2).label).toBe("On-site");
  });
});

describe("isFreshJob", () => {
  const now = new Date("2026-11-26T12:00:00Z");
  it("less than 72 h", () => {
    expect(isFreshJob("2026-11-26T11:00:00Z", now)).toBe(true);
    expect(isFreshJob("2026-11-23T12:00:01Z", now)).toBe(true);
    expect(isFreshJob("2026-11-23T12:00:00Z", now)).toBe(false);
    expect(isFreshJob("2026-11-27T12:00:00Z", now)).toBe(false);
  });
});

describe("jobWhere · places joined in one token (APP-517 QA M2)", () => {
  const c = { world: "Mundo", onsite: "Presencial" };
  // Merge of the prod lineage (APP-553, 01/12): the shared location parser now splits "A or B" / "A and B" into countries
  // (55c957e), so the row lists them like any other list of countries.
  it("'or' and 'and' lists become separate countries (shared parser)", () => {
    expect(jobWhere({ location: "United States or Canada", remote: true }, "pt", c).label).toBe("Estados Unidos, Canadá");
    expect(jobWhere({ location: "United States or Canada", remote: true }, "es", c).label).toBe("Estados Unidos, Canadá");
    expect(jobWhere({ location: "United States or Canada", remote: true }, "en", c).label).toBe("United States, Canada");
  });
  it("'/' is still one choice token", () => {
    expect(jobWhere({ location: "Spain/Portugal", remote: true }, "pt", c).label).toBe("Espanha ou Portugal");
    expect(jobWhere({ location: "United Kingdom and Ireland", remote: true }, "pt", c).label).toBe("Reino Unido, Irlanda");
  });
});
