/**
 * Workplace kinds for job facts and the profile wizard. Its own module with no imports, so client components (the App v2
 * onboarding wizard via wizard-where) can use it without pulling in jobs/facts, whose location parsing reads the server-only
 * geo lists (src/lib/geo). jobs/facts re-exports both names, so server code keeps importing them from there.
 */
export const WORKPLACES = ["REMOTE", "HYBRID", "ONSITE"] as const;
export type WorkplaceKind = (typeof WORKPLACES)[number];
