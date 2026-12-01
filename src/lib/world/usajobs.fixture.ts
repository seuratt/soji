import type { UsaJob } from "./usajobs";

/** One USAJOBS search item, shaped like the API answer (2026-11-30), for the unit and integration tests. */
export const usaItem = (o: { id?: string; title?: string; close?: string; telework?: boolean; remote?: boolean; places?: { LocationName: string; CountryCode: string }[] } = {}): UsaJob => ({
  MatchedObjectId: o.id ?? "721962100",
  MatchedObjectDescriptor: {
    PositionTitle: o.title ?? "IT Specialist (INFOSEC)",
    PositionURI: `https://www.usajobs.gov:443/job/${o.id ?? "721962100"}`,
    ApplyURI: [`https://www.usajobs.gov:443/job/${o.id ?? "721962100"}`],
    PositionLocationDisplay: "Washington, District of Columbia",
    PositionLocation: o.places ?? [{ LocationName: "Washington, District of Columbia", CountryCode: "United States" }],
    OrganizationName: "Bureau of the Fiscal Service",
    DepartmentName: "Department of the Treasury",
    QualificationSummary: "You must have one year of specialized experience at the GS-11 level.",
    PositionRemuneration: [{ MinimumRange: "93994", MaximumRange: "121785", RateIntervalCode: "PA" }],
    PublicationStartDate: "2026-11-20T00:00:00.0000",
    ApplicationCloseDate: o.close ?? "2026-12-31T23:59:59.9970",
    UserArea: { Details: {
      JobSummary: "Join the team that keeps the government's payment systems secure and running every day of the year for citizens.",
      MajorDuties: ["Monitor network security events.", "Lead incident response."],
      Education: "", KeyRequirements: ["U.S. citizenship", "Background investigation"],
      HiringPathDisplay: ["Open to the public"], SecurityClearance: "Secret", TeleworkEligible: o.telework ?? true, RemoteIndicator: o.remote ?? false,
    } },
  },
});
