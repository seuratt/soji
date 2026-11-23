import type { FeedItem } from "./feed";

/** The columns of jobs.csv: facts about each open role, no descriptions. Names are machine-readable and stay in English in every language. */
export const OPEN_DATA_COLUMNS: { name: string; description: string }[] = [
  { name: "id", description: "Stable role identifier (the slug in the role's URL)." },
  { name: "url", description: "The role's page on SOJI. Cite and link to this." },
  { name: "title", description: "Role title, in the language of the file." },
  { name: "platform", description: "Platform that posts the role." },
  { name: "remote", description: "true if the role is fully remote." },
  { name: "location", description: "Where applicants can be located, as written on the listing page." },
  { name: "worldwide", description: "true if open to applicants from any country." },
  { name: "eligible_countries", description: "Countries applicants can be in, separated by |. Empty when worldwide or unspecified." },
  { name: "contract_type", description: "contract, part_time or full_time." },
  { name: "pay_min", description: "Lowest listed pay. Empty if the listing shows none." },
  { name: "pay_max", description: "Highest listed pay. Equals pay_min for a single rate." },
  { name: "pay_currency", description: "Currency of the pay figures (mostly USD)." },
  { name: "pay_period", description: "Period the pay refers to (hour)." },
  { name: "fields", description: "Fields the role belongs to (for example Medicine, Law), separated by |." },
  { name: "languages_required", description: "Languages the role requires, separated by |." },
  { name: "posted_at", description: "When SOJI first listed the role (ISO 8601, UTC)." },
  { name: "last_verified_at", description: "When SOJI last confirmed the role is open (ISO 8601, UTC). Empty if never." },
  { name: "valid_through", description: "Expiry date given by the platform (ISO 8601, UTC). Empty if none." },
];

/**
 * One CSV cell. Quotes and line breaks are escaped (RFC 4180). A text that starts with = + - @ tab or CR is prefixed with an apostrophe,
 * so a spreadsheet never runs it as a formula (CSV injection); numbers are written as they are.
 */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  if (typeof value === "boolean") return value ? "true" : "false";
  let s = Array.isArray(value) ? value.map((v) => String(v).replace(/\|/g, "/")).join("|") : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function jobsToCsv(items: FeedItem[]): string {
  const header = OPEN_DATA_COLUMNS.map((c) => c.name).join(",");
  const rows = items.map((j) =>
    [
      j.id, j.url, j.title, j.platform, j.remote, j.location, j.worldwide, j.eligibleCountries, j.contractType,
      j.pay?.min ?? null, j.pay?.max ?? null, j.pay?.currency ?? null, j.pay ? j.pay.period : null,
      j.fields, j.languagesRequired, j.postedAt, j.lastVerifiedAt, j.validThrough,
    ]
      .map(csvCell)
      .join(","),
  );
  return [header, ...rows].join("\r\n") + "\r\n";
}
