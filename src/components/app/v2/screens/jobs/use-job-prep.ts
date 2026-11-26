"use client";

import { useCallback, useEffect, useState } from "react";
import { jobPrepState } from "@/app/actions/app-job-prep";

export type JobPrepState = NonNullable<Awaited<ReturnType<typeof jobPrepState>>>;

/**
 * Loads and keeps the AI preparation state of one role; polls every 4 s while it is being prepared. Shared by the v1 job
 * panel (`job-prep.tsx` re-exports it) and the v2 panel (APP-517), so both read the same state the same way.
 * `state` is `undefined` while loading and `null` when the server returned nothing (signed out, bad ref).
 */
export function useJobPrep(jobRef: string | null) {
  const [state, setState] = useState<{ ref: string; data: JobPrepState | null } | null>(null);
  const load = useCallback(async () => {
    if (!jobRef) return;
    const data = await jobPrepState(jobRef).catch(() => null);
    setState({ ref: jobRef, data });
  }, [jobRef]);
  const current = state?.ref === jobRef ? state.data : undefined;
  const running = current?.prep?.status === "QUEUED" || current?.prep?.status === "RUNNING";
  useEffect(() => {
    if (!jobRef) return;
    let alive = true;
    jobPrepState(jobRef)
      .catch(() => null)
      .then((data) => alive && setState({ ref: jobRef, data }));
    return () => {
      alive = false;
    };
  }, [jobRef]);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [running, load]);
  return { state: current, reload: load };
}
