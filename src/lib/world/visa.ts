import { sentencesOf } from "./sentences";

/**
 * Visa sponsorship signal of a posting (ticket SEO-21; plan §7: a false "sponsors visas" badge is the risk, so only a clear
 * positive claim counts and any negative claim wins). Each sentence is judged on its own:
 *  - a sentence about sponsorship / work permits that also carries a negation ("unable to sponsor", "without sponsorship",
 *    "sem patrocínio", "ohne Visum-Sponsoring") is negative;
 *  - a requirement to already hold the right to work ("must have the right to work in the UK") is negative;
 *  - a positive is an explicit offer ("visa sponsorship is available", "we sponsor visas", "includes visa assistance");
 *  - questions ("Do you require visa sponsorship?") and neutral lines ("Visa sponsorship information was not provided") say nothing.
 * Relocation help on its own is NOT a visa signal (a US company paying a move from Texas to New York sponsors nothing); it
 * counts only in the same sentence as visa or immigration help ("visa and relocation support").
 * Result: "no" when any sentence is an unqualified negative, else "yes" when any is positive, else null (the posting does not
 * say). A qualified limitation ("not able to sponsor every role") is neither (QA D4 F-2).
 */
export type VisaSignal = "yes" | "no";

/** The sentence is about visas / sponsorship / work permits at all (the gate for the generic negation rule). */
const TOPIC = /\b(visas?|visado|visto|sponsor\w*|immigration|work permits?|work authori[sz]ation|right to work|patroc[ií]n\w*|Visum\w*|Arbeitserlaubnis|Aufenthaltstitel|Arbeitsgenehmigung|parrainage|sponsoris\w*|permis de travail|autorisation de travail|permiso de trabajo|autoriza[cç][aã]o de (trabalho|resid[eê]ncia))\b|\bVisa(-|\s)?(Sponsoring|Unterstützung)/i;

/** Sponsorship talk that is about something else (export licences, company-sponsored perks, executive sponsorship, card networks). */
const OFF_TOPIC = /\b(export (license|licence|authori[sz]ation)|company[-‑ ]sponsored|sponsored (site|events?|programs?|benefits?|conferences?|certifications?)|executive sponsor\w*|sponsor banks?|(VP|Director|leadership|stakeholder|business|executive)[-/ \w]{0,20}sponsorship|private equity sponsors?|(immigration|citizenship) status|without regard|regardless of|Visa,? (Mastercard|and Mastercard|Amex|Discover)|(Mastercard|Amex),? Visa|PyVISA|SCPI|GPIB)\b/i;

const NEGATION = /\b(no|not|never|unable|cannot|can't|can ?not|won't|wouldn't|don't|doesn't|isn't|aren't|without|ineligible|n[aã]o|sem|nenhum|sin|ningún|ninguna|nicht|kein\w*|ohne|pas|aucun\w*|sans)\b/i;

/** "must already hold the right to work", "Applicants must possess work authorization", "US citizenship required"… */
const RIGHT_TO_WORK_REQUIRED = new RegExp(
  [
    String.raw`\bmust\b[^.]{0,40}\b(have|hold|possess|maintain|obtain)\b[^.]{0,30}\b(right to (work|live and work)|work (authori[sz]ation|permit|rights))`,
    String.raw`\bmust be\b[^.]{0,20}\b(authori[sz]ed|eligible|permitted|entitled) to work in\b`,
    String.raw`\b(existing|current|valid|full|unrestricted)\b[^.]{0,20}\b(right to work|work (authori[sz]ation|permit|rights)|authori[sz]ation to work)\b[^.]{0,40}\b(required|needed|essential|mandatory|necessary|prioriti[sz])`,
    String.raw`\b(need|needs|required) to have (an? )?(existing|current|valid)? ?(right to work|work (permit|authori[sz]ation))`,
    String.raw`\byou hold full,? unrestricted authori[sz]ation to work\b`,
    String.raw`\b(U\.?S\.?|US|American|British|UK) citizenship (is )?(required|needed)\b`,
    String.raw`\bmust be an? (U\.?S\.?|US|American|British|UK) citizen\b`,
    String.raw`\bsubject to having the right to work\b`,
    // DE / FR / ES / PT
    String.raw`\b(bestehende|gültige|uneingeschränkte)\w*[^.]{0,20}\bArbeitserlaubnis\b`,
    String.raw`\bArbeitserlaubnis\b[^.]{0,40}\b(notwendig|erforderlich|vorausgesetzt|Voraussetzung|vorliegen muss)\b`,
    String.raw`\bautorisation de travail\b[^.]{0,30}\b(requise|obligatoire|nécessaire|exigée)\b`,
    String.raw`\b(être|etre) autorisée? à travailler\b`,
    String.raw`\bpermiso de trabajo\b[^.]{0,30}\b(requerido|imprescindible|obligatorio|necesario|vigente)\b`,
    String.raw`\b(debe|deberás) (tener|contar con) (el )?(derecho|permiso) (a|de|para) trabajar\b`,
    String.raw`\b(autoriza[cç][aã]o (de|para) (trabalho|trabalhar)|direito a trabalhar)\b[^.]{0,30}\b(obrigat[oó]ria|necess[aá]ri[ao]|exigid[ao])\b`,
  ].join("|"),
  "i",
);

/** Explicit offers of sponsorship or visa help. */
const POSITIVE = new RegExp(
  [
    String.raw`\bvisa sponsorship\b[^.]{0,80}\b(is|are|will be|may be|can be|could be)?\s*(available|provided|offered|possible|supported|considered)\b`,
    String.raw`\bvisa sponsorship\s*[:\-–]\s*(h-?1b\s*)?(yes|available|provided|offered)\b`,
    String.raw`\b(we|our company|the company|employer)\b('ll| will| can| do| are able to| are happy to| are willing to| would)?\s*(gladly )?(sponsor|offer (visa |work visa |immigration )?sponsorship|provide (visa |work visa |immigration )?sponsorship|support (with |you with )?(the )?(your )?(work )?visa)`,
    String.raw`\b(is|are) willing to sponsor\b`,
    String.raw`\b(offers?|offering|provides?|providing|includes?|including|with) (full |complete |comprehensive )?(visa|work visa|work permit|immigration) (sponsorship|support|assistance|help)\b`,
    String.raw`\bfull sponsorship for\b[^.]{0,40}\b(visa|work permit)\b`,
    String.raw`\b(visa|visas|work permit)s? (is |are |will be )?sponsored by\b`,
    String.raw`\bsponsor (your|the|a|eligible candidates for)\b[^.]{0,30}\bvisas?\b`,
    String.raw`\bwork visa (is |will be )?provided\b`,
    String.raw`\b(visa|immigration) (and|&) relocation (support|assistance|package|help)\b`,
    String.raw`\brelocation (and|&) (work )?(visa|immigration) (support|assistance|help|eligibility|sponsorship)\b`,
    String.raw`\bsponsorship (is )?available\b`,
    String.raw`\bH-?1B (visa )?(sponsored|sponsor(ship)? for)\b`,
    String.raw`\bcover (your |the )?(work )?visa\b`,
    // PT / ES / DE / FR
    String.raw`\b(oferecemos|com|inclui|incluindo)?\s*patroc[ií]nio (de|do|para o) visto\b`,
    String.raw`\bvisto (de trabalho )?(patrocinado|inclu[ií]do|garantido)\b`,
    String.raw`\b(apoio|ajuda) (com|no|na obten[cç][aã]o d[oa]) (o )?visto\b`,
    String.raw`\bpatrocinio (de|del|para la) (visa|visado)\b`,
    String.raw`\b(visa|visado) de trabajo (patrocinad[oa]|incluid[oa])\b`,
    String.raw`\b(apoyo|ayuda) con (la |el )?(visa|visado)\b`,
    String.raw`\bVisa(-|\s)?(Sponsoring|Unterstützung)\b`,
    String.raw`\b(unterstützen|helfen) (dich|Sie|dir|Ihnen) (bei|beim) (der |dem )?(Visum|Visa|Visumsantrag|Aufenthaltstitel)`,
    String.raw`\bUnterstützung (bei|beim) (der |dem )?(Visum|Visa|Visumsprozess|Aufenthaltstitel)`,
    String.raw`\b(parrainage|sponsorisation|prise en charge) (de |du |des )?(visas?|permis de travail)\b`,
    String.raw`\b(accompagnement|aide|soutien) (pour |dans |au |à )?(le |la |les )?(obtention (du|de) )?(visas?|permis de travail|démarches d'immigration)\b`,
  ].join("|"),
  "i",
);

/** A positive claim must name the visa itself: "we sponsor" alone is also said of events, clearances and courses. */
const VISA_WORD = /\b(visas?|visado|visto|work permits?|immigration|H-?1B|OPT|employment pass|Visum\w*|Aufenthaltstitel|Arbeitserlaubnis|permis de travail)\b|\bVisa(-|\s)?(Sponsoring|Unterstützung)/i;

/** Sentences that mention sponsorship without saying yes or no. */
const NEUTRAL = /\b(information (was |is )?not provided|evaluated separately|will be evaluated|check with (our|the) recruit\w+|if your visa is applicable|transfer their active visa|E-Verify|I-9|eligibility verification|details will be provided)\b/i;

/**
 * A limitation that keeps sponsorship possible: "we aren't able to sponsor visas for every role and every candidate", "may not
 * be able to sponsor in every case", "not guaranteed for any role" (QA D4 F-2, lead decision). Such a
 * sentence is not a "no" and never a "yes": it says nothing by itself ("limited"), so an explicit offer elsewhere in the posting
 * decides (QA final F-12: "visa sponsorship is not available for all positions" is no offer). A limitation
 * to one country ("we can sponsor visas to Germany; for any other country you need the right to work") stays a "no": the
 * signal does not know the role's country, and a badge on a US role for a German visa would mislead.
 */
const QUALIFIED = /\b(?:not|never|unable|cannot|can't|\w+n't)\b[^.;]{0,80}?\b(?:(?:for|in|to)\s+(?:every|all|each)|every)\s+(?:\w+\s+){0,2}?(?:roles?|candidates?|positions?|cases?|locations?|applicants?|jobs?|instances?|hires?)\b|\bnot (?:always )?guaranteed\b/i;
/** Words that look like a negation but are not one: "non-EU candidates", "H-1B (non-immigrant)", "no matter where you are" (QA D4 F-3). */
const NOT_NEGATION = /\bno matter\b|\bnon[- ]?\w+/gi;

export type SentenceVerdict = VisaSignal | "limited" | null;

export function visaSentence(sentence: string): SentenceVerdict {
  const raw = sentence.trim();
  if (!raw || raw.endsWith("?") || NEUTRAL.test(raw)) return null;
  const s = raw.replace(NOT_NEGATION, " ");
  const offer = POSITIVE.test(s) && VISA_WORD.test(s);
  const limited = QUALIFIED.test(s);
  // A negative claim wins, unless it is only a limitation ("not … every role"): then the sentence says nothing by itself.
  if (RIGHT_TO_WORK_REQUIRED.test(s)) return limited ? "limited" : "no";
  if (!TOPIC.test(s) || OFF_TOPIC.test(s)) return null;
  // A limited sentence never says yes on its own, even when its words sound like an offer ("visa sponsorship is not available
  // for all positions"; QA final F-12): the real offer comes in its own sentence ("We do sponsor visas!").
  if (NEGATION.test(s)) return limited ? "limited" : "no";
  return offer ? "yes" : null;
}

export function visaSignal(text: string | null | undefined): VisaSignal | null {
  if (!text) return null;
  let yes = false;
  for (const s of sentencesOf(text)) {
    const v = visaSentence(s);
    if (v === "no") return "no";
    if (v === "yes") yes = true;
  }
  return yes ? "yes" : null;
}
