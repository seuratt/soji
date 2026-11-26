import { describe, expect, it } from "vitest";
import { isFreshJob, jobWhere } from "./job-row";
import { JOBS_COPY } from "./copy-jobs";

describe("jobWhere", () => {
  const pt = JOBS_COPY.pt.v2;
  it("worldwide → Remoto · Mundo (the ad's note stays for the panel)", () => {
    expect(jobWhere({ location: "Worldwide", remote: true }, "pt", pt)).toBe("Remoto · Mundo");
    expect(jobWhere({ location: "Worldwide (no mainframe access needed)", remote: true }, "pt", pt)).toBe("Remoto · Mundo");
    expect(jobWhere({ location: "", remote: true }, "en", JOBS_COPY.en.v2)).toBe("Remote · Worldwide");
  });
  it("countries localised, long lists shortened", () => {
    expect(jobWhere({ location: "United Kingdom", remote: true }, "pt", pt)).toBe("Remoto · Reino Unido");
    expect(jobWhere({ location: "Australia, Austria, Belgium, Canada, France, Germany", remote: true }, "pt", pt)).toBe("Remoto · Austrália, Áustria +4");
  });
  it("repeated countries are shown once", () => {
    expect(jobWhere({ location: "France, France, Germany", remote: true }, "pt", pt)).toBe("Remoto · França, Alemanha");
  });
  it("missing remote counts as remote; on-site shows the place", () => {
    expect(jobWhere({ location: "Worldwide" }, "es", JOBS_COPY.es.v2)).toBe("Remoto · Mundo");
    expect(jobWhere({ location: "Lisboa", remote: false }, "pt", pt)).toBe("Lisboa");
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
