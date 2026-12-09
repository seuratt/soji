import { describe, expect, it } from "vitest";
import { extractSalary, parseAmount, salaryInSentence } from "./salary";
import { officeDayRange, officeDays, officeDaysFor, officeDaysInSentence } from "./office-days";

/** Real sentences from Worldwide postings (soji_world_rehearsal, 2026-11-29) with the role's country; "constructed" marks the few written by hand. */
const PAY: [string, string, [number, number, string, string]][] = [
  ["US", "The good faith base salary range for this role is $120,000–$150,000 at the time of this posting.", [120000, 150000, "USD", "year"]],
  ["US", "$86,000 — $149,000 USD", [86000, 149000, "USD", "year"]],
  ["US", "Salary: $160,000 – $250,000 USD annually, depending on experience.", [160000, 250000, "USD", "year"]],
  ["US", "Pay Range : $ 20-25 /hour, depending on experience", [20, 25, "USD", "hour"]],
  ["PT", "For Portugal based hires: Estimated annual salary is between €54,000 - €75,000.", [54000, 75000, "EUR", "year"]],
  ["CA", "Salary Range: $175,000 - $210,000 CAD", [175000, 210000, "CAD", "year"]],
  ["US", "Equipment Maintenance Technician: $29.00 - $46.00/hour", [29, 46, "USD", "hour"]],
  ["LT", "Compensation: From senior level in Lithuania is 4,366 to 7,280 Euro Gross p/m + 2000 EUR annual learning budget + Virtual Stock Options.", [4366, 7280, "EUR", "month"]],
  ["US", "Pay: $17.00/hour", [17, 17, "USD", "hour"]],
  ["US", "(Remote Only) The hourly rate for this internship is USD $40.34 per hour.", [40.34, 40.34, "USD", "hour"]],
  ["US", "The starting salary for this role is $25-31/per hour.", [25, 31, "USD", "hour"]],
  ["IT", "Total compensation range: €70.000 - €100.000 annually (including 10% performance-based bonus)", [70000, 100000, "EUR", "year"]],
  ["US", "Starting Annual Salary: 40,000 GBP", [40000, 40000, "GBP", "year"]],
  ["NC", "The expected, full-time, annual base pay scale for this position is $109k–$144k in Sunnyvale, CA, or $94k–$125k in Durham, NC.", [109000, 144000, "USD", "year"]],
  ["GB", "Salary is £100k - £120k (depending on experience)", [100000, 120000, "GBP", "year"]],
  ["DE", "Salary: €1,900 gross/month for a mandatory internship.", [1900, 1900, "EUR", "month"]],
  ["ES", "El salario inicial para este puesto de trabajo está comprendido entre 55.000€ y 82.000€ al año.", [55000, 82000, "EUR", "year"]],
  ["PL", "Salary range: 20 300 - 27 000 PLN per month", [20300, 27000, "PLN", "month"]],
  ["FR", "Rémunération de 41 800 € à 60 500 € par an , selon profil", [41800, 60500, "EUR", "year"]],
  ["IT", "Pacchetto totale: €40.000 - €51.000 annui lordi (incluso bonus legato alla performance)", [40000, 51000, "EUR", "year"]],
  ["DE", "€50,000 to €70,000 annual fixed salary, plus 12.5% commission on monthly recurring revenue.", [50000, 70000, "EUR", "year"]],
  ["US", "The estimated salary range for this position is estimated to be $8,500 SGD/month.", [8500, 8500, "SGD", "month"]],
  ["CA", "The salary range for this role is: CAD$94,000 - CAD$124,000", [94000, 124000, "CAD", "year"]],
  ["GB", "The base salary is £27,700, plus monthly commission for achieving targets.", [27700, 27700, "GBP", "year"]],
  ["US", "Starting Base Salary: $76,000/year to $100,000/year", [76000, 100000, "USD", "year"]],
  ["US", "HIRING SALARY RANGE: $40hr - $52hr (Hourly) (Salary to be determined by the education, experience, knowledge, skills, and abilities of the applicant)", [40, 52, "USD", "hour"]],
  ["US", "The San Francisco, CA base pay range for this role is 262,000-348,000.", [262000, 348000, "USD", "year"]],
  ["DE", "Vergütung: Grundgehalt von €60,000 + unbegrenzte Provision (ca.", [60000, 60000, "EUR", "year"]],
  ["CO", "Compensation : The salary for the Multimedia Design Intern is $2.800.000 COP monthly.", [2800000, 2800000, "COP", "month"]],
  ["US", "Level 2: $31.00 - $43.00", [31, 43, "USD", "hour"]],
  // constructed
  ["BR", "Salário: R$ 8.000 a R$ 10.000 por mês.", [8000, 10000, "BRL", "month"]],
];

const NOT_PAY = [
  "Experience in leading the sales process with Strategic customers with deal sizes of $1M+ consistently",
  "Led $100M+ project scopes",
  "Up to $15K relocation bonus",
  "Own a €300K annual budget covering field marketing activities.",
  "📚 A dedicated annual L&D budget of €2000 for your individual development, which can be used to attend conferences and/or advance your career through further education",
  "Investment in your development: mentorship through our MentorMatch program, access to 6,000+ online courses through Udemy, and an annual $3,000 stipend for your professional development.",
  "Un variable entièrement déplafonné (à titre d’exemple, les commerciaux les plus performants peuvent dépasser 100 000 € bruts de rémunération annuelle totale)",
  "We offer a pay range of $6-to- $65 per hour, with the exact rate determined based on your experience, expertise, and geographic location.",
  "Zone A: $79,768.00",
  "Have 3+ years of demonstrated success selling, renewing, and expanding enterprise SaaS at €100K-500K deal sizes.",
  "$75 USD monthly home internet allowance, paid directly through your regular paycheck",
  "Salary Range : $175,225,000",
  "Bolsa-auxílio de R$ 2.500,00",
];

/** Broken digit groupings found in the corpus (QA D4 F-1 and a scan of soji_world_rehearsal): no pay, never a wrong one. */
const MALFORMED_PAY = [
  "The United States base range for this position is $ 116, 994- $ 167, 135",
  "The base salary range for this role is $84, 700 - $135, 300.",
  "The base salary range for this role is $161, 700 - $258, 300.",
  "Salary: £42, 919.77 per annum",
  "Pay range: US$1 38,345 to US$ 214,793 per year",
  "The annual salary range is 1 46,900.00 - 246,200.00 USD.",
  "For Netherlands based hires: Estimated annual salary is between EUR 133,000 - 209, 000.",
  "● For Netherlands based hires: Estimated annual salary is between €46,000 - €63, 000.",
  "For New York City based hires: Estimated annual salary of $312, 000 - $491,000.",
  "For San Francisco Bay Area based hires: Estimated annual salary of $150, 000 - $180,000.",
  "For this position, the reasonably expected base pay range is between $87,700 and $118, 770 for the level at which this job has been scoped.",
];

describe("salary extraction (SEO-23)", () => {
  for (const s of MALFORMED_PAY) it(`malformed grouping gives no pay: ${s}`, () => expect(salaryInSentence(s, "US")).toBeNull());
  it("a word join is a range only with a currency on both sides or 'between' (QA D4 F-4)", () => {
    expect(extractSalary("Base salary of $150,000 and 401k match.", "US")).toEqual({ min: 150000, max: 150000, currency: "USD", period: "year" });
    expect(salaryInSentence("The estimated base salary range for this role is between $85,000 and $100,000.", "US")).toEqual({ min: 85000, max: 100000, currency: "USD", period: "year" });
  });
  it("reads the Spanish 'brutos al mes' period (QA D4 F-5)", () => {
    expect(salaryInSentence("Salary: 4.000 € - 5.000 € brutos al mes", "ES")).toEqual({ min: 4000, max: 5000, currency: "EUR", period: "month" });
    expect(salaryInSentence("Salario: 30.000 € brutas al año", "ES")).toEqual({ min: 30000, max: 30000, currency: "EUR", period: "year" });
  });
  // Plain loops: test titles with "$" would be read as it.each placeholders.
  for (const [country, s, [min, max, currency, period]] of PAY) it(`${country}: ${s}`, () => expect(salaryInSentence(s, country)).toEqual({ min, max, currency, period }));
  for (const s of NOT_PAY) it(`not pay: ${s}`, () => expect(salaryInSentence(s, "US")).toBeNull());

  it("a bare $ belongs to the country the sentence names, not the role's country (QA final F-13)", () => {
    // Real sentences on Canadian roles (local copy of the world database).
    expect(salaryInSentence("USA base pay range (CA, WA, NY, NJ, CT) per year: $195,000 - $255,000", "CA")).toEqual({ min: 195000, max: 255000, currency: "USD", period: "year" });
    expect(salaryInSentence("In the US, the Base compensation range for this role is $ 154,445 - $185,334. Actual compensation may vary", "CA")?.currency).toBe("USD");
    expect(salaryInSentence("The estimated salary range for this role, based in the United States of America is $130,000-$160,000.", "CA")?.currency).toBe("USD");
    expect(salaryInSentence("The annual pay range for this position in Canada, is: $101,100 - $161,500", "CA")?.currency).toBe("CAD");
    expect(salaryInSentence("The Canada base range for this position is $103,321.00 – $147,602.00 plus equity.", "CA")?.currency).toBe("CAD");
    expect(salaryInSentence("The salary range for this position, In Canada, is $170,500.00 - $272,300.00 cad.", "CA")?.currency).toBe("CAD");
    // No country named: the role's country decides, as before.
    expect(salaryInSentence("Salary Range: $175,000 - $210,000", "CA")?.currency).toBe("CAD");
    // Two countries named with a bare $: ambiguous, no pay.
    expect(salaryInSentence("The salary range is $120,000 - $150,000 in the US and Canada.", "CA")).toBeNull();
  });

  it("prefers the range for the role's own country; keeps another country's range in its own currency (QA final F-13)", () => {
    const both = "USA base pay range (CA, WA, NY, NJ, CT) per year: $195,000 - $255,000\n\nThe annual pay range for this position in Canada, is: $150,000 - $190,000";
    expect(extractSalary(both, "CA")).toEqual({ min: 150000, max: 190000, currency: "CAD", period: "year" });
    expect(extractSalary(both, "US")).toEqual({ min: 195000, max: 255000, currency: "USD", period: "year" });
    expect(extractSalary("USA base pay range (CA, WA, NY, NJ, CT) per year: $195,000 - $255,000", "CA")?.currency).toBe("USD");
    // Real: an Australian range on a US role is kept in AUD (never compared with the US market).
    expect(extractSalary("Australia: $198,240-$297,360", "US")?.currency).toBe("AUD");
    // Real: a target commission is not the pay.
    expect(extractSalary("The US base pay for this position is $21.64 per hour . In addition to the base hourly rate, this role is eligible for a target commission of $30,000.00 annually.", "US")).toEqual({ min: 21.64, max: 21.64, currency: "USD", period: "hour" });
  });

  it("reads amounts in every separator style", () => {
    expect(parseAmount("120,000")).toBe(120000);
    expect(parseAmount("40.34")).toBe(40.34);
    expect(parseAmount("55.000")).toBe(55000);
    expect(parseAmount("20 300")).toBe(20300);
    expect(parseAmount("4.366,50")).toBe(4366.5);
    expect(parseAmount("120,000.00")).toBe(120000);
  });

  it("prefers the range in the role's own currency when a posting lists one per country", () => {
    const text = "For US based hires: Estimated annual salary of $150,000 - $200,000.\n\nFor Portugal based hires: Estimated annual salary is between €54,000 - €75,000.";
    expect(extractSalary(text, "PT")).toEqual({ min: 54000, max: 75000, currency: "EUR", period: "year" });
    expect(extractSalary(text, "US")?.currency).toBe("USD");
    expect(extractSalary(text, "")?.currency).toBe("USD");
    expect(extractSalary("Great team, great product.", "US")).toBeNull();
  });
});

const DAYS: [string, number][] = [
  ["Flexibility: We offer a hybrid work schedule with 3 days in-office with an option to come in more often if desired.", 3],
  ["You'll report to the team's Engineering Manager and work in a hybrid environment based at our Los Angeles office, with an expectation of being onsite 1–2 days per week.", 2],
  ["This role requires a hybrid schedule, requiring three days per week in our New York City headquarters (8:30am–5:30pm)", 3],
  ["This position is based in San Francisco and requires in-person attendance 2-3 days per week.", 3],
  ["This role is hybrid (3-4 days a week in one of our SF Bay Area offices)", 4],
  ["Location: Onsite 3 to 4 days per week, 1 to 2 days remote", 4],
  ["Based in Melbourne, we encourage one day a week in the office to stay connected with your peers.", 1],
  ["Location: San Jose, CA (Hybrid in office 2-3x a week)", 3],
  ["This is a hybrid role (3 days per week) based out of our Cork office.", 3],
  ["Hybrid 1-2 days in office required.", 2],
  ["Currently based in Rotterdam, NL and able to work a hybrid schedule, 2 days in office per week.", 2],
  ["Must be willing to work from our London office 4 days per week.", 4],
  ["Structured hybrid working arrangement: 3 days in our Toronto office, 2 days working from home", 3],
  ["Location: Cottonwood Heights, Utah (Hybrid - 3x/week in-office; Remote within the US considered)", 3],
  ["This role operates on a hybrid working model, typically with two days working from the office.", 2],
  ["2-3 days per week at the office", 3],
  ["Location: London office | Office-based, 5 days a week", 5],
  ["Must be based out of either of the following location, London, Berlin or Madrid and work 4-days in office.", 4],
  ["Arbeitsmodus: Hybrid (2-3 Tage Office/Woche)", 3],
  ["Arbeitsort: Berlin (hybrid, drei Tage pro Woche im Office)", 3],
  ["game team in Barcelona or Seville on a hybrid basis (3 days a week in office.)", 3],
  // constructed
  ["Modelo híbrido com 3 dias presenciais no escritório de Lisboa.", 3],
  ["Trabajo híbrido: dos días a la semana en la oficina de Madrid.", 2],
  ["Poste hybride : 2 jours par semaine au bureau à Paris.", 2],
];

const NOT_DAYS = [
  "Free lunch 2 days per week",
  "Location: London, Oval (Hybrid 2 days per week from home)",
  "Location: This role is based at our Geneva, Switzerland office, with the option to work two days a week remotely.",
  "Please note that in order to verify work authorization as is required by Federal law (I-9 process), all new employees must complete a live video verification within their first 3 days of employment.",
  "Occasional on-call availability required 24 hours per day, 7 days per week.",
  "Ability to work from our Noida office and travel to our Hyderabad office 2 days a month.",
  "You will own the day-to-day experience of our Boston office.",
];

describe("office days (SEO-23)", () => {
  it.each(DAYS)("%s → %i", (s, n) => expect(officeDaysInSentence(s)).toBe(n));
  it.each(NOT_DAYS)("no number: %s", (s) => expect(officeDaysInSentence(s)).toBeNull());
  it("stores days for on-site-labelled roles only when the posting says hybrid and asks for 1–4 days", () => {
    expect(officeDaysFor("This is a hybrid role, 3 days a week in our downtown Orlando office.", "onsite")).toBe(3);
    expect(officeDaysFor("You are available to be in-person 5 days per week.", "onsite")).toBeNull();
    expect(officeDaysFor("Hybrid team. Location: London office | Office-based, 5 days a week", "onsite")).toBeNull();
    expect(officeDaysFor("Ability to work from our London office 4 days per week.", "onsite")).toBeNull();
    expect(officeDaysFor("Must be willing to work from our London office 4 days per week.", "hybrid")).toBe(4);
    expect(officeDaysFor("Hybrid, 2 days in office.", "remote")).toBeNull();
  });
  it("keeps both ends of a range; one number is its own range", () => {
    expect(officeDayRange("This position is based in San Francisco and requires in-person attendance 2-3 days per week.")).toEqual({ min: 2, max: 3 });
    expect(officeDayRange("Location: Onsite 3 to 4 days per week, 1 to 2 days remote")).toEqual({ min: 3, max: 4 });
    expect(officeDayRange("Hybrid 1-2 days in office required.")).toEqual({ min: 1, max: 2 });
    expect(officeDayRange("Must be willing to work from our London office 4 days per week.")).toEqual({ min: 4, max: 4 });
    expect(officeDayRange("Free lunch 2 days per week")).toBeNull();
  });
  it("takes the first stated number in a posting", () => {
    expect(officeDays("About us.\n\nThis is a hybrid role, 3 days a week in our downtown Orlando office.\n\nFree lunch 2 days per week")).toBe(3);
    expect(officeDays("")).toBeNull();
  });
});

describe("pay line on Worldwide cards", () => {
  it("writes the range with its period in the page language", async () => {
    const { formatWorldSalary } = await import("./filter-copy");
    expect(formatWorldSalary(120000, 150000, "USD", "year", "en")).toBe("$120,000 – $150,000 / year");
    // Onda 1: one currency sign per range in languages that write it after the number ("160 000 - 200 000 US$").
    expect(formatWorldSalary(160000, 200000, "USD", "year", "pt")).toMatch(/^160\s000\s?[-–]\s?200\s000\sUS\$ \/ ano$/u);
    expect(formatWorldSalary(19, 19, "GBP", "hour", "en")).toBe("£19 / hour");
    expect(formatWorldSalary(40.34, 40.34, "USD", "hour", "en")).toBe("$40.34 / hour");
    expect(formatWorldSalary(1900, 1900, "EUR", "month", "pt")).toMatch(/^1\D?900\s€ \/ mês$/u);
    expect(formatWorldSalary(null, null, null, null, "en")).toBeNull();
  });
});
