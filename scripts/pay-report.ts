/**
 * Writes the monthly AI training pay report (SEO-31).
 *   tsx scripts/pay-report.ts                  final edition of last month (no-op if it exists; refused if the month is open)
 *   tsx scripts/pay-report.ts --month 2026-11  final edition of that month
 *   tsx scripts/pay-report.ts --preview        LOCAL preview of the current month with data up to now (never in production)
 */
import { generatePayReport, previousMonth } from "../src/lib/pay-report";

const args = process.argv.slice(2);
const preview = args.includes("--preview");
const i = args.indexOf("--month");
const now = new Date();
const current = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
const month = i >= 0 ? args[i + 1] : preview ? current : previousMonth(now);

generatePayReport({ month, preview })
  .then((r) => console.log(JSON.stringify(r)))
  .catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(async () => (await import("../src/lib/prisma")).prisma.$disconnect());
