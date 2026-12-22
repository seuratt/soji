/** Steps of the App's payment funnel (diagnosis 2026-12-22: 325 accounts, no checkout, and no way to see where people stop). */
export const PRO_VIEW_EVENTS = ["plan-view", "limit-view", "credits-view"] as const;
const PLANS = ["month", "quarter", "year", "pass"] as const;
export type ProPlan = (typeof PLANS)[number];
export type ProViewEvent = (typeof PRO_VIEW_EVENTS)[number];

/** "click": pressed "continue to payment". "open": Stripe gave a payment page. "fail": it did not (closed, no price, Stripe error). */
export const checkoutEvent = (step: "click" | "open" | "fail", plan: ProPlan) => `checkout-${step}-${plan}`;

const ALL: readonly string[] = [...PRO_VIEW_EVENTS, ...(["click", "open", "fail"] as const).flatMap((s) => PLANS.map((p) => checkoutEvent(s, p)))];
export const isProEvent = (v: unknown): v is string => typeof v === "string" && ALL.includes(v);
/** Only the views may be counted from the browser; checkout steps are counted where the payment page is made. */
export const isProViewEvent = (v: unknown): v is ProViewEvent => typeof v === "string" && (PRO_VIEW_EVENTS as readonly string[]).includes(v);

export const PRO_EVENT_PREFIX = "event/pro/";
export const proEventPath = (name: string) => `${PRO_EVENT_PREFIX}${name}`;

export type ProFunnelCounts = { plan: number; limit: number; credits: number; click: number; open: number; fail: number; byPlan: Record<ProPlan, number> };

/** Pure: PageHit rows into the funnel (`byPlan`: clicks on "continue to payment" per plan). */
export function proFunnelCounts(rows: { path: string; n: number }[]): ProFunnelCounts {
  const out: ProFunnelCounts = { plan: 0, limit: 0, credits: 0, click: 0, open: 0, fail: 0, byPlan: { month: 0, quarter: 0, year: 0, pass: 0 } };
  for (const r of rows) {
    const name = r.path.startsWith(PRO_EVENT_PREFIX) ? r.path.slice(PRO_EVENT_PREFIX.length) : "";
    if (!isProEvent(name)) continue;
    if (name === "plan-view") out.plan += r.n;
    else if (name === "limit-view") out.limit += r.n;
    else if (name === "credits-view") out.credits += r.n;
    else {
      const [, step, plan] = name.split("-") as [string, "click" | "open" | "fail", ProPlan];
      out[step] += r.n;
      if (step === "click") out.byPlan[plan] += r.n;
    }
  }
  return out;
}
