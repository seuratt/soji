export const SITE_URL = "https://hiring.sojistudio.com";
export const SITE_NAME = "SOJI";

export function absoluteUrl(path: string) {
  return new URL(path, SITE_URL).toString();
}

const COMPANY_WEBSITE: Record<string, string> = {
  Mercor: "https://work.mercor.com",
  Micro1: "https://www.micro1.ai",
};

export function companyWebsite(company: string) {
  return COMPANY_WEBSITE[company];
}

const EMPLOYMENT_TYPE_MAP: Record<string, string> = {
  FULL_TIME: "FULL_TIME",
  PART_TIME: "PART_TIME",
  CONTRACT: "CONTRACTOR",
  FREELANCE: "CONTRACTOR",
};

export function googleEmploymentType(contractType: string) {
  return EMPLOYMENT_TYPE_MAP[contractType] ?? "OTHER";
}

const KNOWN_COUNTRIES = [
  "United States",
  "United Kingdom",
  "Canada",
  "Australia",
  "Austria",
  "Belgium",
  "France",
  "Germany",
  "Liechtenstein",
  "Luxembourg",
  "Monaco",
  "Netherlands",
  "Switzerland",
];

/** Extract known ISO-ish country names mentioned in a free-text location string. */
export function extractCountries(location: string): string[] {
  return KNOWN_COUNTRIES.filter((country) => location.includes(country));
}
