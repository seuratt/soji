import { describe, expect, it } from "vitest";
import { APP_COPY, appLocale, appPath } from "./copy";
import { APPLICATIONS_COPY } from "./copy-applications";
import { APP_AUTH_COPY } from "./copy-auth";
import { REMINDER_COPY } from "./copy-reminders";
import { PROFILE_COPY } from "./copy-profile";
import { ONBOARDING_COPY } from "./copy-onboarding";
import { CALC_COPY } from "./copy-calc";
import { JOBS_COPY } from "./copy-jobs";
import { HOME_COPY } from "./copy-home";
import { SETTINGS_COPY } from "./copy-settings";
import { CV_COPY } from "./copy-cv";
import { CVCHECK_COPY } from "./copy-cvcheck";
import { WEEKLY_COPY } from "./copy-weekly";
import { BILLING_COPY } from "./copy-billing";
import { WORK_COPY } from "./copy-work";
import { BILLING_MAIL_COPY } from "./copy-billing-mail";
import { CALENDAR_COPY } from "./copy-calendar";
import { PLATFORMS_COPY } from "./copy-platforms";
import { LAYERS_COPY } from "./copy-layers";
import { SHELL_COPY } from "./copy-shell";
import { CAPTURE_COPY } from "./copy-capture";
import { SECONDARY_V2_COPY } from "./copy-secondary-v2";
import { PAGES_C_V2_COPY } from "./copy-pages-c-v2";
import { APPLY_V2_COPY } from "./copy-apply-v2";
import { JOBPREP_COPY } from "./copy-jobprep";
import { INVITES_COPY } from "./copy-invites";

/** Every leaf string, keyed by its path, e.g. "nav.groups.search". */
function leaves(o: unknown, prefix = ""): Record<string, string> {
  if (typeof o === "string") return { [prefix]: o };
  return Object.entries(o as Record<string, unknown>).reduce((acc, [k, v]) => ({ ...acc, ...leaves(v, prefix ? `${prefix}.${k}` : k) }), {});
}

const SETS = { APP_COPY, APPLICATIONS_COPY, APP_AUTH_COPY, REMINDER_COPY, PROFILE_COPY, ONBOARDING_COPY, CALC_COPY, JOBS_COPY, HOME_COPY, SETTINGS_COPY, CV_COPY, CVCHECK_COPY, WEEKLY_COPY, BILLING_COPY, WORK_COPY, BILLING_MAIL_COPY, CALENDAR_COPY, PLATFORMS_COPY, LAYERS_COPY, SHELL_COPY, CAPTURE_COPY, SECONDARY_V2_COPY, PAGES_C_V2_COPY, APPLY_V2_COPY, JOBPREP_COPY, INVITES_COPY } as const;

for (const [name, set] of Object.entries(SETS)) describe(`${name} parity (APP-026)`, () => {
  const en = leaves(set.en);
  for (const l of ["pt", "es"] as const) {
    it(`${l} has exactly the English keys, none empty`, () => {
      const other = leaves(set[l]);
      expect(Object.keys(other).sort()).toEqual(Object.keys(en).sort());
      for (const [k, v] of Object.entries(other)) expect(v.trim(), k).not.toBe("");
    });
    it(`${l} keeps the same {placeholders}`, () => {
      const other = leaves(set[l]);
      const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");
      for (const k of Object.keys(en)) expect(ph(other[k]!), k).toBe(ph(en[k]!));
    });
  }
});

describe("app copy rules", () => {
  it("never promises results (spec R8)", () => {
    const all = Object.values(SETS).flatMap((set) => Object.values(set)).flatMap((c) => Object.values(leaves(c))).join(" ").toLowerCase();
    for (const bad of ["guarantee", "garantid", "garantiz", "earn $", "ganha €", "100% hired"]) expect(all).not.toContain(bad);
  });
  it("locale and path helpers", () => {
    expect(appLocale("fr")).toBe("en");
    expect(appPath("en")).toBe("/app");
    expect(appPath("pt", "/jobs")).toBe("/pt/app/jobs");
  });
});

describe("calendar move: the destination is called Calendário/Calendar/Calendario, never Agenda", () => {
  const name = { en: "Calendar", pt: "Calendário", es: "Calendario" } as const;
  it.each(["en", "pt", "es"] as const)("%s", (l) => {
    expect(SHELL_COPY[l].nav.calendar).toBe(name[l]);
    expect(SHELL_COPY[l].palette.tools.calendar).toBe(name[l]);
    expect(CALENDAR_COPY[l].title).toBe(name[l]);
    expect(HOME_COPY[l].v2.week.agenda).toBe(name[l]);
    for (const label of [APPLICATIONS_COPY[l].v2.agenda, SECONDARY_V2_COPY[l].calendar.more]) {
      expect(label).not.toMatch(/agenda/i);
      expect(label.toLowerCase()).toContain(name[l].toLowerCase());
    }
  });
});
