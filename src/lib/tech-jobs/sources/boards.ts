/**
 * Extra boards for Tech & Startups, chosen for remote-first companies and hiring in Europe (Pedro, 2026-11-25).
 * Probed on 2026-11-25 (280 candidates on Greenhouse/Lever/Ashby, 121 European companies on Personio/Recruitee with -gmbh/-se/
 * -ag/-bv variants): each board answered 200 with at least one remote role, and Greenhouse/Lever/Ashby boards were kept only when
 * at least one remote role is open to Europe or anywhere. Add a board only after the same check.
 */
export const TECH_EXTRA: Record<"greenhouse" | "lever" | "ashby" | "personio" | "recruitee" | "smartrecruiters", readonly string[]> = {
  greenhouse: ["algolia", "brave", "celonis", "cockroachlabs", "dataiku", "lokalise", "mirakl", "sumup", "turing", "veriff"],
  lever: ["sonarsource", "toptal"],
  ashby: ["andela", "astronomer", "clickhouse", "docebo", "docplanner", "gorgias", "kong", "livekit", "mollie", "n8n", "pennylane", "workhuman"],
  personio: ["ada", "clark", "neon", "prisma", "swan-gmbh"],
  recruitee: ["bunq", "make", "prismic"],
  smartrecruiters: [],
};
