/**
 * Application message generator (spec 2026-11-18 §15): short templates by kind of role, no AI. The message is in English, the
 * working language of almost every AI training ad. It only uses what the person typed; empty fields drop their sentence.
 */
export const MESSAGE_ROLES = ["evaluator", "annotator", "linguist", "engineer", "expert"] as const;
export type MessageRole = (typeof MESSAGE_ROLES)[number];

export type MessageInput = {
  role: MessageRole;
  jobTitle: string;
  company: string;
  name: string;
  years: string;
  field: string;
  skills: string;
  languages: string;
  hours: string;
};

const LINE: Record<MessageRole, string> = {
  evaluator: "I am careful with rubrics and give clear, structured written feedback.",
  annotator: "I work accurately at volume and follow labelling guidelines closely.",
  linguist: "I pay close attention to meaning, tone and grammar, and I flag ambiguous source text instead of guessing.",
  engineer: "I write, read and review code daily, and I explain trade-offs clearly.",
  expert: "I can judge whether an answer in my field is accurate, complete and safe.",
};

const clean = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 160);
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

export function buildMessage(raw: MessageInput): string {
  const v = Object.fromEntries(Object.entries(raw).map(([k, x]) => [k, typeof x === "string" ? clean(x) : x])) as MessageInput;
  const role = v.jobTitle ? `the ${v.jobTitle} role` : "this role";
  const at = v.company ? ` at ${v.company}` : "";
  const parts = [
    "Hello,",
    `I am applying for ${role}${at}.`,
    v.years && v.field ? `I have ${v.years} years of experience in ${v.field}.` : v.field ? `My background is in ${v.field}.` : "",
    v.skills ? `Relevant skills: ${v.skills}.` : "",
    LINE[v.role],
    v.languages ? `Languages: ${v.languages}.` : "",
    v.hours ? `I can work about ${v.hours} hours a week.` : "",
    "Thank you for considering my application.",
    v.name ? `Best regards,\n${v.name}` : "Best regards,",
  ].filter(Boolean);
  return parts.slice(0, 1).join("") + "\n\n" + parts.slice(1, -1).join(" ") + "\n\n" + parts[parts.length - 1];
}

export const messageWords = (s: string) => words(s);
