/**
 * How close a job's wording is to the person's own CV. Only used to order roles that already passed every hard filter:
 * a job never gets in (or out) because of it. Plain words, no AI.
 */

/** Words that say little about a field: they sit in almost every CV and almost every job post. */
const GENERIC = new Set(
  (
    "with from that this have been will your their over into more most also such than then them they which while where these those about across within " +
    "work works worked working remote expert experts expertise senior junior lead leading team teams project projects client clients platform platforms experience experienced " +
    "years year month months present current currently company business based using used uses user users role roles job jobs hire hiring contract contractor freelance full time part " +
    "evaluate evaluated evaluating evaluation evaluator evaluators review reviewed reviewer reviewers quality data training trained train model models output outputs response responses " +
    "worldwide global international english native fluent advanced skills skill strong good great best high level support manage managed management deliver delivered delivery develop developed " +
    "develop development create created creating build built building improve improved improving ensure ensured provide provided providing include including includes apply applied " +
    "assess assessed assessing across multiple various different key main new own real end ability able required requirements preferred opportunity position seeking looking join " +
    "annotation annotator task tasks prompt prompts rubric rubrics feedback standard standards process processes systems system tools tool large scale large-scale"
  ).split(/\s+/),
);

const words = (s: string) =>
  (s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").match(/[a-z]{4,}/g) ?? [])
    .map((w) => w.replace(/(ing|ers|er|ed|es|s)$/, ""))
    .filter((w) => w.length >= 4 && !GENERIC.has(w));

/** The meaningful words of a text with how often each occurs and the first form it was written in ("reconciliations" counts under its stem). */
export function termCounts(text: string | null | undefined): Map<string, { form: string; n: number }> {
  const out = new Map<string, { form: string; n: number }>();
  for (const raw of (text ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z]{4,}/g) ?? []) {
    const stem = raw.replace(/(ing|ers|er|ed|es|s)$/, "");
    if (stem.length < 4 || GENERIC.has(stem)) continue;
    const hit = out.get(stem);
    if (hit) hit.n++;
    else out.set(stem, { form: raw, n: 1 });
  }
  return out;
}

/** The distinct meaningful words of the person's CV. */
export function profileTerms(text: string | null | undefined): Set<string> {
  return new Set(words(text ?? ""));
}

/** 0-15: 5 per profile word in the job title, 2 per profile word in the start of its summary or description; capped. */
export function relevancePoints(terms: Set<string>, title: string, body: string) {
  if (terms.size === 0) return 0;
  const inTitle = new Set(words(title).filter((w) => terms.has(w)));
  const inBody = new Set(words(body.slice(0, 700)).filter((w) => terms.has(w) && !inTitle.has(w)));
  return Math.min(15, inTitle.size * 5 + inBody.size * 2);
}

/**
 * Subjects a job title can be about. A title that names one of them is a role for people who know that subject:
 * if the person's CV never mentions it, the role is left out (a designer is not shown "Food Delivery" evaluators).
 */
const SUBJECTS = new Set(
  words(
    "food delivery restaurant grocery energy materials chemistry chemical biology biological physics mathematics math geology astronomy " +
      "weapons military defense aviation aerospace maritime shipping logistics trucking automotive agriculture farming mining oil gas petroleum nuclear " +
      "medical medicine clinical nursing pharmacy dental veterinary psychiatry psychology radiology surgery cardiology oncology " +
      "legal law lawyer attorney paralegal tax accounting audit finance banking insurance trading crypto blockchain real estate construction architecture civil " +
      "robotics electrical mechanical hardware semiconductor telecom cybersecurity cryptography sports fitness music film gaming fashion cooking travel hospitality " +
      "energetic explosive ordnance munitions dentist pilot army combat cargo surveyor warehousing humint macroeconomist economist " +
      "education teaching physician therapist pharmacist chemist biologist physicist mathematician statistician linguistics",
  ),
);

/** True when the job title is about a subject the person's CV never mentions. */
export function subjectMismatch(terms: Set<string>, title: string) {
  return words(title).some((w) => SUBJECTS.has(w) && !terms.has(w));
}

/** Title words that name a family of work but not the specific work: they never prove a role is the person's own. */
const GENERIC_TITLE = new Set(["design", "specialist", "senior", "junior", "lead", "manag", "expert", "engine", "develop", "analyst", "associate", "consultant", "principal", "staff", "head", "director", "contributor", "officer", "remote", "contract", "freelance", "team", "member", "global", "worldwide"]);

/**
 * The words that say what the person actually IS, read from the top of the CV (headline) and from the job-title lines
 * (the lines with dates), not from the bullets. A "Product Designer" is not a "Graphic and Motion Designer" even though
 * the word "graphic" appears once in a bullet.
 */
const SHORT_STOP = new Set(["and", "the", "for", "with", "from", "des", "der", "the", "per", "via", "of", "in", "at", "to", "by", "on"]);
/** Like `words`, but keeps the short tokens that name a discipline in a title (ux, ui, qa, seo, pm). */
const titleWords = (s: string) =>
  (s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z]{2,}/g) ?? [])
    .filter((w) => !SHORT_STOP.has(w))
    .map((w) => (w.length >= 5 ? w.replace(/(ing|ers|er|ed|es|s)$/, "") : w))
    .filter((w) => !GENERIC.has(w));

export function coreTerms(text: string | null | undefined): Set<string> {
  const lines = (text ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const dated = /\b(?:19|20)\d{2}\b.*(?:present|current|now|\b(?:19|20)\d{2}\b)/i;
  const head = lines.slice(1, 5).filter((l) => !/@|https?:|www\.|\+?\d[\d\s().-]{7,}\d/.test(l));
  const roleLines = lines.filter((l) => l.length < 160 && dated.test(l) && !/^[•\-*]/.test(l));
  return new Set(titleWords([...head, ...roleLines].join(" ")).filter((w) => !GENERIC_TITLE.has(w)));
}

/** How many of a job title's specific words are core words of the person. */
export function coreHits(core: Set<string>, title: string) {
  return new Set(titleWords(title).filter((w) => core.has(w))).size;
}

/** True when the title has specific words and none of them is the person's own: a different kind of work. */
export function differentWork(core: Set<string>, title: string) {
  if (core.size < 3) return false;
  const specific = titleWords(title).filter((w) => !GENERIC_TITLE.has(w));
  return specific.length > 0 && coreHits(core, title) === 0;
}
