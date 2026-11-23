"use client";

import { useEffect } from "react";
import { useLocale } from "next-intl";
import { track } from "@/lib/track";

/** Fires the landing view once; GA4 only receives it when the visitor accepted analytics. */
export function CvPageView({ src }: { src: string }) {
  const locale = useLocale();
  useEffect(() => {
    track("cv_landing_view", { src, locale });
  }, [src, locale]);
  return null;
}
