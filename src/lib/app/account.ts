import type { AcademyLearner } from "@prisma/client";

/**
 * The single SOJI account. It lives in the AcademyLearner table (renaming a production table is risky; spec §7.1, APP-011).
 * App code says `Account`; Academy code keeps saying learner.
 */
export type Account = AcademyLearner;

export const PLANS = ["FREE", "TRIAL", "ACTIVE", "PAST_DUE", "CANCELED_UNTIL_END"] as const;
export type Plan = (typeof PLANS)[number];

/** Unknown values (a typo in the database, a future state) read as FREE: never grant access by accident. */
export const asPlan = (v: string | null | undefined): Plan => ((PLANS as readonly string[]).includes(v ?? "") ? (v as Plan) : "FREE");
