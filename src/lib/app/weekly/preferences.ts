type Preference = {
  excludedArea: string | null;
  minRate: number | null;
  currency: string | null;
};
type Offer = {
  area: string | null;
  status: string;
  rate: {
    min: number | null;
    max: number | null;
    currency: string;
    origin: string;
  };
};
export function fitsConfirmedPreferences(job: Offer, prefs: Preference[]) {
  if (job.status === "no") return false;
  return !prefs.some((p) => {
    if (p.excludedArea && p.excludedArea === job.area) return true;
    const upper = job.rate.max ?? job.rate.min;
    return (
      p.minRate !== null &&
      p.currency === job.rate.currency &&
      upper !== null &&
      ["listing", "platform"].includes(job.rate.origin) &&
      upper < p.minRate
    );
  });
}
