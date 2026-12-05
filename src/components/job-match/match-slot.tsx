import type { ProApplyGate } from "@/components/pro/pro-apply-gate";
import type { JobSection } from "@/lib/job-extras/similar";
import { jobMatchEnabled } from "@/lib/job-match/settings";
import { matchCardProps, type MatchApply } from "@/lib/job-match/props";
import { JobMatchCard } from "./match-card";

/**
 * Server slot for the match card on a job page. Switch off (the default): renders nothing, so the page is exactly what it was.
 * The switch is read at most once a minute per process (lib/job-match/settings.ts): no extra database read per page view.
 */
export async function JobMatchSlot({ section, slug, locale, jobRef, gate, apply }: { section: JobSection; slug: string; locale: string; jobRef: string; gate: ProApplyGate | null; apply?: MatchApply | null }) {
  const props = matchCardProps(await jobMatchEnabled(), { section, slug, locale, jobRef, apply });
  return props ? <JobMatchCard {...props} gate={gate} /> : null;
}
