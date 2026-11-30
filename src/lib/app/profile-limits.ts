/**
 * Limits of the profile fields, shared by the server schemas (profile-schema.ts, the `saveProfileSection` action) and
 * the v2 editor's validation (profile-v2.ts), so the person sees the limit next to the field instead of a generic
 * "check the fields" from the server (APP-529 QA I1). Change a limit here and both sides follow.
 */
export const PROFILE_LIMITS = {
  headline: 160,
  summary: 4000,
  experiences: 30,
  expTitle: 160,
  expCompany: 160,
  bullets: 12,
  bulletLength: 400,
  education: 15,
  eduText: 160,
  // V9 QA M4: one skills cap everywhere (wizard, Perfil editor, server), = MAX_WIZARD_SKILLS.
  skills: 50,
  skillLength: 80,
  certificates: 30,
  certText: 160,
  url: 500,
  links: 10,
  languages: 12,
  workAuth: 10,
  workAuthStatus: 60,
  timezones: 6,
  timezoneLength: 40,
  excluded: 30,
  excludedLength: 60,
  rateMax: 1000,
  hoursMin: 1,
  hoursMax: 80,
} as const;
