/**
 * Skill suggestions for the wizard (APP-546 C): from the person's CV (skills already saved) and from the roles they
 * picked. Names stay in the form recruiters use (mostly English terms), so they also match postings in any language.
 * The chosen skills go into the profile text that orders the jobs (jobs-feed scoring text).
 */
const BY_ROLE: Record<string, readonly string[]> = {
  annotation: ["Data annotation", "Image labeling", "Attention to detail", "Guidelines"],
  rlhf: ["RLHF", "Prompt writing", "Response evaluation", "Fact-checking"],
  domain_expert: ["Research", "Technical writing", "Fact-checking", "Critical thinking"],
  language: ["Translation", "Proofreading", "Localization", "Transcription"],
  writing_review: ["Editing", "Proofreading", "Copywriting", "Style guides"],
  data_qa: ["Quality assurance", "Spreadsheets", "Data validation", "SQL"],
  support: ["Customer support", "Zendesk", "Written communication", "Problem solving"],
  writing: ["Copywriting", "SEO writing", "Editing", "Content strategy"],
  software_it: ["JavaScript", "Python", "SQL", "Git"],
  design: ["Figma", "UI design", "UX research", "Prototyping"],
  admin_va: ["Calendar management", "Google Workspace", "Data entry", "Email management"],
  sales_marketing: ["Lead generation", "CRM", "Social media", "Email marketing"],
  operations: ["Project management", "Process improvement", "Excel", "Reporting"],
};

/** Suggestions not yet chosen: saved skills first, then the roles' skills; at most `max`. */
export function skillSuggestions(roles: string[], chosen: string[], saved: string[], max = 12): string[] {
  const have = new Set(chosen.map((x) => x.toLocaleLowerCase()));
  const out: string[] = [];
  for (const s of [...saved, ...roles.flatMap((r) => BY_ROLE[r] ?? [])]) {
    const k = s.toLocaleLowerCase();
    if (have.has(k)) continue;
    have.add(k);
    out.push(s);
    if (out.length >= max) break;
  }
  return out;
}
