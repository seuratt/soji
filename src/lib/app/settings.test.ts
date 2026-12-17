import { describe, expect, it } from "vitest";
import { DEFAULT_SEAT_CAP, parseAppSettings, publicLaunchLive, type AppSettingKey } from "./settings";

const from = (o: Partial<Record<AppSettingKey, string>>) => (k: AppSettingKey) => o[k];

describe("parseAppSettings", () => {
  it("defaults to off, sign-up open, cap 50, CV AI off", () => {
    expect(parseAppSettings(from({}))).toEqual({ enabled: false, signupOpen: true, supportPilotIntakeOpen: true, appAdmissionsOpen: true, seatCap: DEFAULT_SEAT_CAP, cvAiEnabled: false, billingEnabled: false, earlyDays: 0, pulseEnabled: false, interviewEnabled: false, publicProfileEnabled: false, plusEnabled: false, packsEnabled: false, trialEmailsEnabled: false, jobPrepEnabled: false, cvStudioPublic: false, uiV2: "off", uiV2Preview: [], gamification: "off", gamificationPreview: [], ondaA: "off", ondaAPreview: [], ondaC: "off", ondaCPreview: [], ondaB: "off", ondaBPreview: [], ondaBSince: null, ondaBAnchor: true, ondaBMoments: [], freeJobDetailsWeek: 15, gamificationChestReward: false, gamificationPeers: false, appInvites: false, aiDailyAlertEur: 10, aiMonthlyCapEur: 100, aiExecutor: "worker", aiSoftFlagsMode: "soft", publicLaunch: false, proLandingV3: true, aiCodexConsent: false, uiV3: "off", uiV3Preview: [], cvFirst: "off", cvFirstPreview: [], cvFirstIpHour: 5, cvFirstDailyCap: 300, prepLetters: "off", prepLettersPreview: [], passwordAuth: "off", aviAgent: "off", aviAgentPreview: [], aviMonthlyCapEur: 25 });
  });
  it("Codex provider: ai_codex_consent is off by default and turns on only with the exact string true", () => {
    expect(parseAppSettings(from({})).aiCodexConsent).toBe(false);
    expect(parseAppSettings(from({ ai_codex_consent: "true" })).aiCodexConsent).toBe(true);
    expect(parseAppSettings(from({ ai_codex_consent: "on" })).aiCodexConsent).toBe(false);
  });
  it("early access is always off (owner 2026-11-13), whatever is stored", () => {
    expect(parseAppSettings(from({ pro_early_days: "0" })).earlyDays).toBe(0);
    expect(parseAppSettings(from({ pro_early_days: "5" })).earlyDays).toBe(0);
    expect(parseAppSettings(from({ pro_early_days: "30" })).earlyDays).toBe(0);
    expect(parseAppSettings(from({ pro_early_days: "x" })).earlyDays).toBe(0);
  });
  it("CV AI turns on only with the exact string true", () => {
    expect(parseAppSettings(from({ cv_ai_enabled: "true" })).cvAiEnabled).toBe(true);
    expect(parseAppSettings(from({ cv_ai_enabled: "on" })).cvAiEnabled).toBe(false);
  });
  it("turns on only with the exact string true", () => {
    expect(parseAppSettings(from({ app_enabled: "true" })).enabled).toBe(true);
    expect(parseAppSettings(from({ app_enabled: "1" })).enabled).toBe(false);
    expect(parseAppSettings(from({ app_enabled: "TRUE" })).enabled).toBe(false);
  });
  it("closes sign-up only with false", () => {
    expect(parseAppSettings(from({ app_signup_open: "false" })).signupOpen).toBe(false);
    expect(parseAppSettings(from({ app_signup_open: "no" })).signupOpen).toBe(true);
  });
  it("pauses support pilot intake independently of the app and trial settings", () => {
    expect(parseAppSettings(from({ app_enabled: "true", app_signup_open: "true", support_pilot_intake_open: "false" })))
      .toMatchObject({ enabled: true, signupOpen: true, supportPilotIntakeOpen: false });
  });
  it("keeps the support and admissions switches independent", () => {
    expect(parseAppSettings(from({ support_pilot_intake_open: "false" }))).toMatchObject({ supportPilotIntakeOpen: false, appAdmissionsOpen: true });
    expect(parseAppSettings(from({ app_admissions_open: "false" }))).toMatchObject({ supportPilotIntakeOpen: true, appAdmissionsOpen: false });
  });
  it("accepts a whole seat cap, rejects junk", () => {
    expect(parseAppSettings(from({ app_seat_cap: "10" })).seatCap).toBe(10);
    expect(parseAppSettings(from({ app_seat_cap: "0" })).seatCap).toBe(0);
    for (const bad of ["-1", "2.5", "abc", "", "1000001"]) expect(parseAppSettings(from({ app_seat_cap: bad })).seatCap).toBe(DEFAULT_SEAT_CAP);
  });
  it("APP-559: AI euro amounts parse with a comma or a dot, bad values fall back", () => {
    expect(parseAppSettings(from({ ai_monthly_cap_eur: "50,5" })).aiMonthlyCapEur).toBe(50.5);
    expect(parseAppSettings(from({ ai_monthly_cap_eur: "0" })).aiMonthlyCapEur).toBe(0);
    expect(parseAppSettings(from({ ai_daily_alert_eur: "-3" })).aiDailyAlertEur).toBe(10);
    expect(parseAppSettings(from({ ai_daily_alert_eur: "x" })).aiDailyAlertEur).toBe(10);
    // I3: one executor; anything but "app" is the worker.
    expect(parseAppSettings(from({ ai_executor: "app" })).aiExecutor).toBe("app");
    expect(parseAppSettings(from({ ai_executor: "both" })).aiExecutor).toBe("worker");
  });
  it("public launch: off by default, only the exact value true turns it on", () => {
    expect(parseAppSettings(from({ app_public_launch: "true" })).publicLaunch).toBe(true);
    for (const v of ["on", "1", "TRUE", "false", ""]) expect(parseAppSettings(from({ app_public_launch: v })).publicLaunch).toBe(false);
  });
  it("public launch is effective only with the App on and admissions open, and never couples the switches", () => {
    expect(publicLaunchLive(parseAppSettings(from({ app_public_launch: "true", app_enabled: "true" })))).toBe(true);
    expect(publicLaunchLive(parseAppSettings(from({ app_public_launch: "true", app_enabled: "true", app_admissions_open: "true" })))).toBe(true);
    expect(publicLaunchLive(parseAppSettings(from({ app_public_launch: "true", app_enabled: "true", app_admissions_open: "false" })))).toBe(false);
    expect(publicLaunchLive(parseAppSettings(from({ app_public_launch: "true" })))).toBe(false);
    expect(publicLaunchLive(parseAppSettings(from({ app_enabled: "true" })))).toBe(false);
    // Turning the launch on does not turn the App on, and vice versa.
    expect(parseAppSettings(from({ app_public_launch: "true" })).enabled).toBe(false);
    expect(parseAppSettings(from({ app_enabled: "true" })).publicLaunch).toBe(false);
  });
});
