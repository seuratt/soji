import { ONDA_B_PRICE, PRO_CREDITS, eur, savedPct, wasPrice, type OndaBPlan } from "@/lib/pro/onda-b";
import { fillB, ondaBSiteCopy } from "@/lib/pro/onda-b-copy";
import type { PickerCopy } from "./picker-copy";

/**
 * The OpenBot-style plan picker (Pedro 2026-12-13), as data: one entry per billing period that really exists today (Onda B:
 * monthly, 3 months, yearly, 7-day pass), each with a free row and a paid row, and the summary each row shows (line items,
 * the struck old price as a discount line, the total, what is included). Pure: shared by /pro (HTML string) and the App
 * (React). Prices and old prices come from `onda-b.ts` only — this file never sets a price.
 */
export type Period = OndaBPlan;
/** "pass": the 7-day pass, shown under the plan in every period so everyone sees it (Pedro 2026-12-14). */
export type Tier = "free" | "paid" | "pass";
export const PERIODS: readonly Period[] = ["month", "quarter", "year", "pass"];

export type SummaryLine = { label: string; value: string; tone?: "save" };

export type PickerRow = {
  tier: Tier;
  name: string;
  price: string;
  unit: string;
  note: string;
  /** Old price struck through next to the price (null: none, e.g. the pass or the anchor switched off). */
  was: string | null;
  wasLabel: string | null;
  save: string | null;
  lines: SummaryLine[];
  total: { value: string; unit: string };
  includes: string[];
};

/** Rows: free, then the plan; in month/quarter/year also the 7-day pass (when the pass is on sale). */
export type PickerPeriod = { id: Period; label: string; rows: PickerRow[] };

export function pickerModel(i: { locale: string; intl: string; anchor: boolean; copy: PickerCopy; periods?: readonly Period[] }): PickerPeriod[] {
  const site = ondaBSiteCopy(i.locale);
  const c = i.copy;
  const money = (cents: number) => eur(cents, i.intl);
  const free: PickerRow = {
    tier: "free",
    name: c.free.name,
    price: money(0),
    unit: c.free.unit,
    note: c.free.note,
    was: null,
    wasLabel: null,
    save: null,
    lines: [{ label: c.free.name, value: money(0) }],
    total: { value: money(0), unit: c.free.unit },
    includes: c.includes.free,
  };
  const list = i.periods ?? PERIODS;
  const paidRow = (id: Period): PickerRow => {
    const cents = ONDA_B_PRICE[id];
    const old = wasPrice(id, i.anchor);
    const pct = savedPct(id);
    const plan = site.plans[id];
    const pass = id === "pass";
    const name = pass ? c.passName : c.proName;
    const lines: SummaryLine[] = [{ label: pass ? name : `${name} · ${c.periods[id]}`, value: money(old ?? cents) }];
    if (old && old > cents) lines.push({ label: c.discount, value: `−${money(old - cents)}`, tone: "save" });
    return {
      tier: pass ? "pass" : "paid",
      name,
      price: money(cents),
      unit: plan.unit,
      note: pass ? c.oneOff : fillB(plan.note, { perMonth: perMonthText(id, i.intl) }),
      was: old ? money(old) : null,
      wasLabel: old ? fillB(site.was, { was: money(old) }) : null,
      save: old && pct ? fillB(site.save, { pct }) : null,
      lines,
      total: { value: money(cents), unit: plan.unit },
      includes: pass ? c.includes.pass : proIncludes(c, id),
    };
  };
  const passRow = list.includes("pass") ? paidRow("pass") : null;
  return list.map((id): PickerPeriod => {
    const rows = [free, paidRow(id)];
    if (id !== "pass" && passRow) rows.push(passRow);
    return { id, label: c.periods[id], rows };
  });
}

/** The row a period shows for a tier: the pass tab has no "paid" row, so "paid" there means the pass. */
export function rowFor(p: PickerPeriod, tier: Tier): PickerRow {
  const want = p.id === "pass" && tier === "paid" ? "pass" : tier;
  return p.rows.find((r) => r.tier === want) ?? p.rows[1] ?? p.rows[0]!;
}

/** Which summary a choice shows: one free summary, one per plan period, one for the pass. */
export const summaryKey = (period: Period, tier: Tier): string => (tier === "free" ? "free" : tier === "pass" || period === "pass" ? "pass" : period);

/** The Pro lines of a period with its monthly AI credits (monthly 40, 3 months 50, yearly 60; Pedro 2026-12-15). */
export function proIncludes(c: PickerCopy, id: Exclude<Period, "pass">): string[] {
  const credits = String(PRO_CREDITS[id]);
  return c.includes.pro.map((x) => x.replace("{credits}", credits));
}

function perMonthText(id: Period, intl: string): string {
  if (id === "quarter") return eur(Math.round(ONDA_B_PRICE.quarter / 3), intl);
  if (id === "year") return eur(Math.round(ONDA_B_PRICE.year / 12), intl);
  return "";
}

/** "Aceito os {terms} e a {privacy}" split around the two links, so each caller renders them its own way. */
export function acceptParts(accept: string): { before: string; between: string; after: string; termsFirst: boolean } {
  const t = accept.indexOf("{terms}");
  const p = accept.indexOf("{privacy}");
  const [a, b] = t <= p ? [t, p] : [p, t];
  const la = t <= p ? 7 : 9;
  const lb = t <= p ? 9 : 7;
  return { before: accept.slice(0, a), between: accept.slice(a + la, b), after: accept.slice(b + lb), termsFirst: t <= p };
}

/** WCAG contrast ratio of two #rrggbb colours (used by the tests to keep hero text readable over the gradient). */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const n = hex.replace("#", "");
    const ch = [0, 2, 4].map((k) => parseInt(n.slice(k, k + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
