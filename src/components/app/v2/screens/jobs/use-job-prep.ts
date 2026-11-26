"use client";

import { useCallback, useEffect, useState } from "react";
import { jobPrepState } from "@/app/actions/app-job-prep";

export type JobPrepState = NonNullable<Awaited<ReturnType<typeof jobPrepState>>>;

/**
 * Loads and keeps the AI preparation state of one role; polls every 4 s while it is being prepared. Shared by the v1 job
 * panel (`job-prep.tsx` re-exports it) and the v2 panel (APP-517), so both read the same state the same way.
 * `state` is `undefined` while loading and `null` when the server returned nothing (signed out, bad ref).
 * With `{ manual: true, seed }` the hook does not fetch on its own: the caller passes the first state (the v2 panel gets it
 * in the same server call as the job detail) and the hook still polls while it is being prepared.
 */
export function useJobPrep(jobRef: string | null, opts: { manual?: boolean; seed?: JobPrepState | null } = {}) {
  const { manual = false, seed } = opts;
  const [state, setState] = useState<{ ref: string; data: JobPrepState | null } | null>(null);
  const load = useCallback(async () => {
    if (!jobRef) return;
    const data = await jobPrepState(jobRef).catch(() => null);
    setState({ ref: jobRef, data });
  }, [jobRef]);
  // A fetched or polled state wins; until there is one, the caller's `seed` (manual mode) stands in.
  const current = state?.ref === jobRef ? state.data : manual ? seed : undefined;
  const running = current?.prep?.status === "QUEUED" || current?.prep?.status === "RUNNING";
  useEffect(() => {
    if (!jobRef || manual) return;
    let alive = true;
    jobPrepState(jobRef)
      .catch(() => null)
      .then((data) => alive && setState({ ref: jobRef, data }));
    return () => {
      alive = false;
    };
  }, [jobRef, manual]);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [running, load]);
  return { state: current, reload: load };
}
