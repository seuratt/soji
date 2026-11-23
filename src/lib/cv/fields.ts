import type { TargetField } from "./constants";

/** Maps the CV target field to job categories (lib/job-taxonomy.ts slugs) used to show relevant open roles on the result page. */
export const FIELD_TO_JOB_CATEGORIES: Record<TargetField, string[]> = {
  healthcare: ["healthcare-medicine", "mental-health-psychology"],
  legal: ["legal"],
  finance_accounting: ["finance-accounting"],
  software_engineering: ["software-engineering"],
  data_science_ml: ["ai-ml-data-science", "ai-safety-red-teaming", "ai-evaluator", "data-collection-annotation"],
  stem_science: ["engineering-science", "robotics"],
  languages_translation: ["languages-translation"],
  writing_editing: ["writing-editing"],
  education: ["education"],
  customer_support: ["admin-support"],
  creative_media: ["design-creative"],
  other_expert: [],
};

/** Reverse lookup: the CV target field that best matches a job's categories (used to pre-select the field in the form). */
export function fieldForCategories(categories: string[]): TargetField | "" {
  for (const [field, cats] of Object.entries(FIELD_TO_JOB_CATEGORIES) as [TargetField, string[]][]) {
    if (categories.some((c) => cats.includes(c))) return field;
  }
  return "";
}
