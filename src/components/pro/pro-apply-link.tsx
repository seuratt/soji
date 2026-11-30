"use client";

import type { ComponentProps } from "react";
import { TrackLink } from "@/components/track-link";
import { useRouter } from "@/i18n/navigation";
import { useProApplyGate, type ApplyJob, type ProApplyGate } from "@/components/pro/pro-apply-gate";

/** "Apply" link of a SOJI job: counts the click as before, then shows the SOJI Pro popup before the application form. */
export function ProApplyLink({ gate, job, href, ...props }: ComponentProps<typeof TrackLink> & { gate: ProApplyGate | null; job: ApplyJob; href: string }) {
  const router = useRouter();
  const { intercept, dialog } = useProApplyGate(gate);
  return (
    <>
      <TrackLink {...props} href={href} onClick={(e) => intercept(e, job, () => router.push(href))} />
      {dialog}
    </>
  );
}
