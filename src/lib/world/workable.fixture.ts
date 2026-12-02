import type { WkJob } from "./workable";

/** One Jobs by Workable row in the API's shape (2026-11-30). `country` and `id` vary per-country copies of one role. */
export function wkItem(o: { id?: string; title?: string; company?: string; companyId?: string; country?: string; city?: string; workplace?: string; text?: string; state?: string } = {}): WkJob {
  const id = o.id ?? "1";
  return {
    id: `job-${id}`,
    title: o.title ?? "Account Executive",
    state: o.state ?? "published",
    description: `<p>${o.text ?? "Join our sales team and grow API revenue across Europe."}</p><ul><li>Own the full sales cycle.</li><li>Work with product.</li></ul>`,
    requirementsSection: "<ul><li>3+ years of B2B sales.</li></ul>",
    benefitsSection: "<p>Remote budget and stock options.</p>",
    employmentType: "Full-time",
    url: `https://jobs.workable.com/view/code${id}/account-executive`,
    language: "en",
    locations: [o.city ? `${o.city}, ${o.country ?? "Portugal"}` : "TELECOMMUTE", o.country ?? "Portugal"],
    location: { city: o.city ?? "", subregion: null, countryName: o.country ?? "Portugal" },
    created: "2026-11-29T10:00:00.000Z",
    company: { id: o.companyId ?? "co-1", title: o.company ?? "Modash", website: "https://www.modash.io" },
    workplace: o.workplace ?? "remote",
  };
}
