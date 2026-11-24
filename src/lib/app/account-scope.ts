import type { Prisma } from "@prisma/client";

/** Recorded App activity or enrollment on the Academy identity shared by both products. */
export const appAccountEvidence: Prisma.AcademyLearnerWhereInput = {
  OR: [
    { src: "app" }, { onboardingStep: { gt: 0 } }, { plan: { not: "FREE" } },
    { trialUsedAt: { not: null } }, { stripeSubId: { not: null } },
    { checkoutRef: { not: null } }, { waitlistAt: { not: null } }, { proGrantEndsAt: { not: null } },
  ],
};

/** SQL NULL origins must also appear when there is no App activity. */
export const academyOnlyAccount: Prisma.AcademyLearnerWhereInput = {
  OR: [{ src: null }, { src: { not: "app" } }],
  onboardingStep: { lte: 0 }, plan: "FREE", trialUsedAt: null, stripeSubId: null, checkoutRef: null, waitlistAt: null, proGrantEndsAt: null,
};
