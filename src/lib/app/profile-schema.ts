import { z } from "zod";
import { ROLE_TYPES, TARGET_FIELDS } from "@/lib/cv/constants";

/**
 * Validation for the JSON columns of ProProfile (spec §7.2, APP-012). Every write from the app goes through these schemas.
 * Links are stored as URLs only: nothing is ever fetched or scraped from them (spec D22, "Não acrescentar").
 */
const httpUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === "https:" || u.protocol === "http:";
    } catch {
      return false;
    }
  }, "must be an http(s) URL");

export const LANGUAGE_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2", "native"] as const;
export const PAYMENT_METHODS = ["paypal", "wise", "payoneer", "bank", "other"] as const;
export const LINK_TYPES = ["linkedin", "github", "portfolio", "other"] as const;
export const MAX_TARGET_ROLES = 5;

export const linksSchema = z.array(z.object({ type: z.enum(LINK_TYPES), url: httpUrl })).max(10);
export const languagesSchema = z.array(z.object({ code: z.string().trim().toLowerCase().regex(/^[a-z]{2,3}$/), level: z.enum(LANGUAGE_LEVELS) })).max(12);
export const workAuthSchema = z.array(z.object({ country: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/), status: z.string().trim().min(1).max(60) })).max(10);
export const paymentMethodsSchema = z.array(z.enum(PAYMENT_METHODS)).max(PAYMENT_METHODS.length);
/** Target roles use the matching engine's role types (src/lib/cv/constants.ts ROLE_TYPES), so the profile feeds matchJobs directly. */
export const targetRolesSchema = z
  .array(z.string().trim().refine((s) => (ROLE_TYPES as readonly string[]).includes(s), "unknown role"))
  .max(MAX_TARGET_ROLES)
  .refine((a) => new Set(a).size === a.length, "duplicate role");
/** Professional field (TARGET_FIELDS), used by the engine to decide which expert-only roles fit. */
export const targetFieldSchema = z.enum(TARGET_FIELDS).nullable();
export const timezonesSchema = z.array(z.string().trim().min(1).max(40)).max(6);
export const excludedPlatformsSchema = z.array(z.string().trim().min(1).max(60)).max(30);

export const profileSchema = z.object({
  headline: z.string().trim().max(160).optional().nullable(),
  summary: z.string().trim().max(4000).optional().nullable(),
  country: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/).optional().nullable(),
  workAuth: workAuthSchema.optional(),
  languages: languagesSchema.optional(),
  paymentMethods: paymentMethodsSchema.optional(),
  targetRoles: targetRolesSchema.optional(),
  targetField: targetFieldSchema.optional(),
  minHourlyUsd: z.number().int().min(0).max(1000).optional().nullable(),
  hoursPerWeek: z.number().int().min(1).max(80).optional().nullable(),
  timezones: timezonesSchema.optional(),
  excludedPlatforms: excludedPlatformsSchema.optional(),
  links: linksSchema.optional(),
});
export type ProfileInput = z.infer<typeof profileSchema>;

const yearMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
export const experienceSchema = z.object({
  title: z.string().trim().min(1).max(160),
  company: z.string().trim().max(160).optional().nullable(),
  startDate: yearMonth.optional().nullable(),
  endDate: yearMonth.optional().nullable(),
  current: z.boolean().default(false),
  bullets: z.array(z.string().trim().min(1).max(400)).max(12).default([]),
});

/** Statuses of an application (spec §7.4 plus WORKING, decided in APP-014). */
export const APPLICATION_STATUSES = ["SAVED", "APPLIED", "TEST", "INTERVIEW", "OFFER", "WORKING", "REJECTED", "NO_REPLY", "WITHDRAWN"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];
