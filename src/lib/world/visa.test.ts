import { describe, expect, it } from "vitest";
import { visaSentence, visaSignal } from "./visa";
import { sentencesOf } from "./sentences";

/**
 * Real sentences from Worldwide postings (soji_world_rehearsal, read 2026-11-29), one per line as the extractor sees them.
 * Lines marked "constructed" are written for languages the crawl has almost no examples of yet.
 */
const YES = [
  "Visa sponsorship is available.",
  "Visa sponsorship available",
  "Our package includes visa assistance, destination services to help you and your family settle in comfortably, and a relocation bonus to cover additional expenses, such as temporary housing.",
  "Bounteous is willing to sponsor eligible candidates for employment visas.",
  "We can support with visa sponsorship from any location.",
  "H1B and OPT sponsorship available!",
  "Full sponsorship for Z Work Visa, Foreigner Work Permit and Residence Permit.",
  "Right to work in the UAE, or able to obtain a UAE residence visa sponsored by Anduril",
  "Location: Beijing, China (work visa provided)",
  "Visa Sponsorship: Visa sponsorship (including H-1B and other employment-based visa categories) may be available for this position depending on business considerations and the role's requirements.",
  "Riot offers relocation assistance and will sponsor the appropriate work visa, subject to eligibility and local immigration requirements.",
  "We are open to candidates from anywhere in the world, with visa and relocation support available for eligible candidates.",
  "Employment Pass sponsorship is available, with the package structured with local counsel.",
  "We’ll sponsor your visa to move to the US.",
  "Visa sponsorship and relocation support are available for qualifying full-time candidates moving to the United States or Singapore.",
  "Job Title: FT Math Teacher - H1b Sponsored",
  // constructed
  "Oferecemos patrocínio de visto e apoio na mudança.",
  "Ofrecemos patrocinio de visa para candidatos internacionales.",
  "Wir bieten Visa-Unterstützung und Hilfe beim Umzug.",
  "Nous proposons un accompagnement pour les démarches d'immigration et le visa.",
];

const NO = [
  "Visa sponsorship is not available.",
  "Sponsorship: This position does not provide immigration sponsorship.",
  "Applicants must have the right to work in the U.S. without immigration sponsorship.",
  "We are unable to provide visa sponsorship for this position.",
  "Applicants must already possess work authorization in the country the job is located.",
  "This role is not eligible for visa sponsorship, including H-1B transfers.",
  "Applicants must have, and maintain, the right to work in the United Kingdom from the first day of employment.",
  "OKX will be prioritising applicants who have a current right to work in Singapore, and do not require OKX's sponsorship of a visa.",
  "We can sponsor visas to Germany; for any other country, you need to have existing right to work.",
  "Kindly note that relocation or visa support is not offered for this role.",
  "Work eligibility: Must have valid German work rights; Harvey does not currently offer visa sponsorship for this role",
  "You hold full, unrestricted authorization to work in Germany (visa sponsorship is not provided for this role)",
  "Applicants must currently have the right to live and work in Spain....We can help with relocation assistance, though!",
  "This position is not eligible for visa assistance/sponsorship or relocation assistance.",
  "Candidates must be authorized to work in the United States without sponsorship both now or in the future.",
  "U.S. citizenship is required.",
  "Bitte beachte, dass eine bestehende Arbeitserlaubnis für das Land, in dem du dich bewirbst, vorliegen muss.",
  "- Muss berechtigt sein, ohne Visum-Sponsoring im Land zu arbeiten.",
  "Du verfügst über eine uneingeschränkte Arbeitserlaubnis in Deutschland.",
  "Eine Arbeitserlaubnis für das Land ist notwendig.",
  // constructed
  "Não oferecemos patrocínio de visto para esta vaga.",
  "No ofrecemos patrocinio de visa.",
  "Nous ne proposons pas de parrainage de visa.",
];

const NEITHER = [
  "RELOCATION ASSISTANCE: Relocation assistance may be available",
  "RELOCATION ASSISTANCE: No relocation assistance available",
  "Available for Work Visa Sponsorship?",
  "We use a hybrid work model of 3 days in the office per week and offer relocation assistance to new employees.",
  "Visa sponsorship information was not provided.",
  "export laws without sponsorship for an export license.",
  "As a contractor you’ll supply a secure computer and high‑speed internet; company‑sponsored benefits such as health insurance and PTO do not apply.",
  "Companies like Airbnb, Carlyle Group, FedEx, Visa, and Dr.",
  "Disponibilidad para viajar a Estados Unidos para participar en la formación inicial (visado proporcionado por la empresa).",
  "Support immigration-related employee lifecycle activities, including work authorization, visa sponsorship processes, extensions, and employment-related changes.",
  "The Americas Marketing Programs & Platforms team is seeking a Senior Events Manager to own Cloudflare's events across both the shows we sponsor and the events we host.",
  "The ability to obtain a DoD Top Secret security clearance prior to starting employment (we will sponsor).",
  "We are an equal opportunity employer and do not discriminate on the basis of race, religion, citizenship or immigration status.",
  "Must be able to work in a stressful environment and take appropriate action.",
  "Candidates need to be genuinely based in the location the role is posted — if that's not where you are today, we're happy to support relocation for the right person.",
];

describe("visa sponsorship signal (SEO-21)", () => {
  it.each(YES)("positive: %s", (s) => expect(visaSentence(s)).toBe("yes"));
  it.each(NO)("negative: %s", (s) => expect(visaSentence(s)).toBe("no"));
  it.each(NEITHER)("says nothing: %s", (s) => expect(visaSentence(s)).toBeNull());

  it("lets a negative sentence win over a positive one in the same posting", () => {
    expect(visaSignal("Visa sponsorship is available.\n\nPlease note that visa sponsorship is not available for this role.")).toBe("no");
    expect(visaSignal("• Health insurance\n• Visa sponsorship available\n• Equity")).toBe("yes");
    expect(visaSignal("Great team.\n\nRelocation assistance may be available.")).toBeNull();
    expect(visaSignal("")).toBeNull();
    expect(visaSignal(null)).toBeNull();
  });

  it("a qualified limitation does not cancel an explicit offer; an unqualified negative still wins (QA D4 F-2)", () => {
    // Real postings (Anthropic, Domino), local copy of the world database.
    expect(visaSignal("Visa sponsorship: We do sponsor visas!\n\nHowever, we aren't able to successfully sponsor visas for every role and every candidate.")).toBe("yes");
    expect(visaSignal("Visa Sponsorship: Visa sponsorship (including H-1B and other employment-based visa categories) may be available for this position depending on business considerations and the role's requirements.\n\nSponsorship eligibility is assessed on an individual basis and is not guaranteed for any role or candidate.")).toBe("yes");
    expect(visaSignal("Visa sponsorship is available. We may not be able to sponsor in every case.")).toBe("yes");
    expect(visaSignal("We sponsor visas. We are not able to sponsor visas for all positions.")).toBe("yes");
    expect(visaSentence("However, we aren't able to successfully sponsor visas for every role and every candidate.")).toBe("limited");
    // A limitation alone is no badge, and no "no" either.
    expect(visaSignal("However, we aren't able to successfully sponsor visas for every role and every candidate.")).toBeNull();
    // Unqualified negatives still win over an offer elsewhere.
    expect(visaSignal("We sponsor visas.\n\nWe do not sponsor visas for any role in this team.")).toBe("no");
    expect(visaSignal("Visa sponsorship is available.\n\nWe are unable to sponsor visas.")).toBe("no");
    expect(visaSignal("Visa sponsorship is available.\n\nCandidates must already have the right to work in the UK.")).toBe("no");
    expect(visaSentence("Land O’Lakes will not consider this internship position for immigration sponsorship, and all applicants must be legally authorized to work in the United States.")).toBe("no");
    // A sponsorship limited to another country stays "no" (the signal does not know the role's country).
    expect(visaSentence("We can sponsor visas to Germany; for any other country, you need to have existing right to work.")).toBe("no");
  });

  it("a limited sentence never says yes by itself (QA final F-12)", () => {
    for (const t of [
      "Visa sponsorship is not available for all positions.",
      "Unfortunately, visa sponsorship is not available for every role, including this one.",
      "We cannot offer visa sponsorship for every candidate; this role does not qualify.",
      "We are unable to provide visa sponsorship for all roles, and this role is not eligible.",
      "Visa sponsorship is not guaranteed and is not available for this position.",
    ]) expect(visaSignal(t), t).not.toBe("yes");
    expect(visaSentence("Visa sponsorship is not available for all positions.")).toBe("limited");
    // With an explicit offer in its own sentence, the posting still reads yes.
    expect(visaSignal("We do sponsor visas!\n\nVisa sponsorship is not available for all positions.")).toBe("yes");
  });

  it("'non-…' and 'no matter' are not negations (QA D4 F-3)", () => {
    expect(visaSentence("Visa sponsorship is available for non-EU candidates.")).toBe("yes");
    expect(visaSentence("H-1B (non-immigrant) visa sponsorship is available.")).toBe("yes");
    expect(visaSentence("We offer visa sponsorship and relocation support, no matter where you are.")).toBe("yes");
    expect(visaSentence("Educates, encourages, and assists those within the company to maintain integrity through correction of identified non-compliance.")).toBeNull();
    expect(visaSentence("No visa sponsorship is available for this role.")).toBe("no");
  });

  it("does not cut a sentence at U.S. or e.g. (the cut half used to read as a claim of its own)", () => {
    const text = "For US based roles only, please note the Company may not be able to employ candidates for this role who have United States work authorization related to certain U.S. visa categories, or support future H-1B sponsorship at this time.";
    expect(sentencesOf(text)).toHaveLength(1);
    expect(visaSignal(text)).toBe("no");
    expect(sentencesOf("Employer does not sponsor applicants for employment visa status (e.g. H-1B visa status). We pay $40.34 per hour.")).toHaveLength(2);
  });
});
