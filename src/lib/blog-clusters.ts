/**
 * The blog's five topic clusters. An article's cluster is derived from its slug (no database field), so every
 * future article lands in one automatically. Rules run in order; the first match wins, "applying" is the default.
 */
export const CLUSTERS = ["platforms", "pay", "safety", "applying", "fields"] as const;
export type ClusterId = (typeof CLUSTERS)[number];

const RULES: [ClusterId, RegExp][] = [
  ["safety", /scam|red-flags|verify|legitimate|still-open|-safe\b|are-they-safe|real\b/],
  ["platforms", /legit|mercor|micro1|handshake|alignerr|data-?annotation|outlier|remotasks|appen|toloka|prolific|referral/],
  ["pay", /\bpay\b|-pay-|-rates?\b|hourly|tax|paid|salary|worth|how-much|per-task|1000-a-week|high-paying/],
  ["fields", /ai-training-jobs-for|-for-doctors|healthcare|legal-assistant|by-field|domain-expert|fields-hire|bilingual|customer-service|data-entry|virtual-assistant|government|california|us-state|clinicians|consultants|designers|wall-street|engineers|legal-experts|lawyers|no-experience/],
];

export function clusterOf(slug: string): ClusterId {
  return RULES.find(([, re]) => re.test(slug))?.[0] ?? "applying";
}

export const isCluster = (v: string): v is ClusterId => (CLUSTERS as readonly string[]).includes(v);
