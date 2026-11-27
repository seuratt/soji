/**
 * Limits of the editable parts of a CV version (the `improvedCv` document), shared by the server schema
 * (`src/lib/cv/schema.ts`, used by `updateVersion`) and the v2 CV editor's validation (`src/lib/app/cv-editor-v2.ts`), so
 * the person sees the limit next to the field instead of a generic "check the fields" (APP-532 D, same approach as
 * PROFILE_LIMITS in APP-529). Change a limit here and both sides follow.
 */
export const CV_DOC_LIMITS = {
  label: 80,
  headline: 120,
  summary: 600,
  roles: 12,
  bullets: 8,
  bulletLength: 300,
  skills: 30,
  skillLength: 60,
} as const;
