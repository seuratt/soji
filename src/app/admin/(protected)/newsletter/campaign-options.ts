import { ALERT_COUNTRY_OPTIONS, ALERT_FIELD_OPTIONS } from "@/lib/alerts";
import { countryName } from "@/lib/job-facets";
import { pick } from "@/lib/job-taxonomy";

/** Field and country choices for the campaign audience (same lists as the subscribers' alert preferences). */
export function campaignOptions() {
  return {
    fieldOptions: ALERT_FIELD_OPTIONS.map((f) => ({ value: f.slug, label: pick(f.name, "en") })),
    countryOptions: ALERT_COUNTRY_OPTIONS.map((c) => ({ value: c.slug, label: countryName(c.iso, "en") })).sort((a, b) => a.label.localeCompare(b.label)),
  };
}
