import { fold } from "./rules";
import type { RoleType } from "./constants";

/** Words in a CV that point at each role type the wizard offers. Whole-word matches on accent-free text; English, Portuguese and Spanish. */
const KEYWORDS: Record<RoleType, string[]> = {
  annotation: ["annotat", "labeling", "labelling", "tagging", "bounding box", "transcri", "anotacao", "etiquetagem"],
  rlhf: ["rlhf", "ranking", "rubric", "preference", "reward", "model response", "evaluating ai", "ai evaluat", "benchmark"],
  domain_expert: ["physician", "nurse", "lawyer", "attorney", "advogad", "abogad", "medic", "enfermeir", "engineer", "scientist", "phd", "cpa", "accountant", "pharmac", "chemistry", "biolog", "mathematic", "licensed", "researcher"],
  language: ["translat", "interpret", "linguist", "localization", "localisation", "bilingual", "native speaker", "proofread", "traduc", "tradutor"],
  writing_review: ["copyedit", "copy edit", "proofread", "fact-check", "fact check", "content review", "moderation", "editorial", "editor"],
  data_qa: ["quality assurance", "data quality", "qa ", "validation", "audit", "quality control", "controlo de qualidade"],
  support: ["customer support", "customer service", "help desk", "helpdesk", "zendesk", "tickets", "atendimento", "soporte"],
  writing: ["copywrit", "content writer", "blog", "journalis", "article", "redator", "redactor", "storytelling"],
  software_it: ["software", "developer", "programmer", "react", "python", "javascript", "typescript", "devops", "backend", "frontend", "sql", "api "],
  design: ["product design", "ux", "ui ", "figma", "design system", "graphic design", "brand design", "wireframe", "prototype"],
  admin_va: ["administrative", "virtual assistant", "executive assistant", "scheduling", "data entry", "bookkeeping", "secretar", "assistente administrativ"],
  sales_marketing: ["sales", "marketing", "seo", "campaign", "crm", "lead generation", "growth", "vendas", "ventas"],
  operations: ["operations", "logistics", "project manager", "supply chain", "scrum", "coordinator", "process improvement", "operacoes", "logistica"],
};

/** Up to three role types the CV points at (two distinct words at least), leaving out the ones already chosen. A suggestion, never a verdict. */
export function suggestRoles(text: string | null | undefined, chosen: readonly RoleType[], allowed: readonly RoleType[], limit = 3, minHits = 2): RoleType[] {
  if (!text) return [];
  const t = ` ${fold(text).replace(/[^a-z0-9 -]+/g, " ").replace(/\s+/g, " ")} `;
  return allowed
    .filter((r) => !chosen.includes(r))
    .map((r) => ({ r, hits: KEYWORDS[r].filter((k) => t.includes(k.endsWith(" ") ? ` ${k}` : k.length <= 3 ? ` ${k} ` : k)).length }))
    .filter((x) => x.hits >= minHits)
    .sort((a, b) => b.hits - a.hits)
    .slice(0, limit)
    .map((x) => x.r);
}
