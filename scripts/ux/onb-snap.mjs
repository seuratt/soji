import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const a = await db.academyLearner.findFirst({ where: { email: { startsWith: "qa-f1-percurso" } }, select: { id: true, email: true, onboardingStep: true } });
const p = await db.proProfile.findUnique({ where: { accountId: a.id }, select: { targetRoles: true, targetField: true, minHourlyUsd: true, hoursPerWeek: true, timezones: true, excludedPlatforms: true, country: true, languages: true, workAuth: true, paymentMethods: true, updatedAt: true } });
console.log(JSON.stringify({ step: a.onboardingStep, p }));
await db.$disconnect();
