import { getEcbHistory, type FxDay } from "./fx";
import { getRates } from "@/lib/tax/fx";

/** Base units per 1 `cur` on `date`. ECB days are EUR-based; the fallback feed is USD-based. */
export async function rateOn(cur: string, base: string, date: string, ecb?: FxDay[]): Promise<number | null> {
  if (cur === base) return 1;
  const days = ecb ?? (await getEcbHistory());
  const day = days.find((d) => d.date <= date && d.rates[cur] && d.rates[base]);
  if (day) return day.rates[base]! / day.rates[cur]!;
  const { rates } = await getRates();
  return rates[cur] && rates[base] ? rates[base]! / rates[cur]! : null;
}

