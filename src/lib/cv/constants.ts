export const MAX_RESUME_BYTES = 5 * 1024 * 1024;
export const MIN_TEXT_CHARS = 200;
export const MAX_TEXT_CHARS = 20_000;

/** Languages the CV Review UI and reports are written in. Other site languages show the English text. */
export const CV_LOCALES = ["en", "pt", "es"] as const;
export type CvLocale = (typeof CV_LOCALES)[number];
export const cvLocale = (l: string | null | undefined): CvLocale => ((CV_LOCALES as readonly string[]).includes(l ?? "") ? (l as CvLocale) : "en");

export const TARGET_FIELDS = [
  "healthcare",
  "legal",
  "finance_accounting",
  "software_engineering",
  "data_science_ml",
  "stem_science",
  "languages_translation",
  "writing_editing",
  "education",
  "customer_support",
  "creative_media",
  "other_expert",
] as const;
export type TargetField = (typeof TARGET_FIELDS)[number];
export const isTargetField = (v: string): v is TargetField => (TARGET_FIELDS as readonly string[]).includes(v);

/** Countries that get the lower price tier (Brazil and the rest of LATAM, India, Nigeria). Editable list. */
export const LOW_TIER_COUNTRIES = [
  "BR", "AR", "BO", "CL", "CO", "CR", "CU", "DO", "EC", "SV", "GT", "HN", "MX", "NI", "PA", "PY", "PE", "UY", "VE", "IN", "NG",
] as const;
export const priceTierFor = (country: string) => ((LOW_TIER_COUNTRIES as readonly string[]).includes(country) ? "LOW" : "STANDARD");

/** English-first job markets: regional CV conventions (photo, birth date...) matter less there, so a regional warning is not forced into the top 3. */
export const ENGLISH_MARKETS = ["US", "CA", "GB", "IE", "AU", "NZ"] as const;

export const CONSENT_VERSION = "2026-10-28";

export const RETENTION_DAYS = { afterDelivery: 7, neverPaid: 30 } as const;

export type CvStatus =
  | "PENDING_VERIFICATION"
  | "VERIFIED"
  | "FREE_READY"
  | "QUEUED_LLM"
  | "ANALYZING"
  | "REVIEW_PENDING"
  | "DELIVERED_FREE_AI"
  | "QUEUED_PAID"
  | "ANALYZING_PAID"
  | "REVIEW_PENDING_PAID"
  | "DELIVERED_PAID"
  | "FAILED"
  | "REFUNDED"
  | "PURGED";

export const TARGET_PLATFORMS = ["alignerr", "data_annotation", "handshake_ai", "micro1", "mercor", "outlier", "other", "not_sure"] as const;
export const PLATFORM_EXPERIENCE = ["none", "lt6m", "gt6m"] as const;
/** Wizard (spec 18.2). Step 1: what kind of work. */
export const GOALS = ["ai_training", "remote_general", "both", "unsure"] as const;
export type Goal = (typeof GOALS)[number];
/** Step 2: roles, by goal. "unsure" shows the AI list plus the first three remote roles. */
export const AI_ROLES = ["annotation", "rlhf", "domain_expert", "language", "writing_review", "data_qa"] as const;
export const REMOTE_ROLES = ["support", "writing", "software_it", "design", "admin_va", "sales_marketing", "operations"] as const;
export const ROLE_TYPES = [...AI_ROLES, ...REMOTE_ROLES] as const;
export type RoleType = (typeof ROLE_TYPES)[number];
export const rolesForGoal = (g: Goal | null): readonly RoleType[] =>
  g === "ai_training" ? AI_ROLES : g === "remote_general" ? REMOTE_ROLES : g === "both" ? ROLE_TYPES : [...AI_ROLES, ...REMOTE_ROLES.slice(0, 3)];
/** Step 3: working languages and English level. "WW" = anywhere / worldwide. */
export const WORK_LANGUAGES = ["en", "pt", "es", "fr", "de", "it", "hi", "other"] as const;
export const ENGLISH_LEVELS = ["basic", "good", "fluent"] as const;
export const WORLDWIDE = "WW";
/** Step 4. */
export const HOURS_BANDS = ["lt10", "10_20", "20_40", "40p"] as const;
export const JOB_TYPES = ["contract", "part_time", "full_time"] as const;
export const PAY_FLOORS = ["any", "10", "20", "35"] as const;
export const COMMON_COUNTRIES = ["US", "BR", "MX", "IN", "AR", "CO", "NG", "ES", "IT", "DE"] as const;


/** Paid product: how long the person can complete the markers and regenerate the PDF, and how many times. */
export const REBUILD = { regenDays: 14, maxRegens: 30, maxAttempts: 3, leaseMinutes: 30, deliveryDays: 30 } as const;
