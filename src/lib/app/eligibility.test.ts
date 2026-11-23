import { describe, expect, it } from "vitest";
import { eligibility } from "./eligibility";

const pt = { country: "PT", workAuth: [], languages: [{ code: "pt" }, { code: "en" }] };

describe("eligibility", () => {
  it("worldwide role → ok, quoting the ad", () => {
    const e = eligibility({ location: "Worldwide", remote: true, languages: [] }, pt);
    expect(e.status).toBe("ok");
    expect(e.reasons).toEqual([{ kind: "worldwide" }]);
    expect(e.excerpt).toBe("Worldwide");
  });
  it("US-only role for someone in Portugal → no", () => {
    const e = eligibility({ location: "United States", remote: true, languages: [] }, pt);
    expect(e.status).toBe("no");
    expect(e.reasons[0]).toEqual({ kind: "country_no", allowed: ["US"] });
  });
  it("country listed → ok; work authorisation counts too", () => {
    expect(eligibility({ location: "Portugal, Spain", remote: true, languages: [] }, pt).status).toBe("ok");
    expect(eligibility({ location: "Brazil", remote: true, languages: [] }, { ...pt, workAuth: [{ country: "BR" }] }).status).toBe("ok");
  });
  it("no country on the profile → check", () => {
    expect(eligibility({ location: "United States", remote: true, languages: [] }, { country: null, workAuth: [], languages: [] }).status).toBe("check");
  });
  it("language in the title the person does not have → check", () => {
    const e = eligibility({ location: "Worldwide", remote: true, languages: ["german"] }, pt);
    expect(e.status).toBe("check");
    expect(e.reasons).toContainEqual({ kind: "language_missing", language: "de" });
    expect(eligibility({ location: "Worldwide", remote: true, languages: ["portuguese"] }, pt).status).toBe("ok");
  });
});
