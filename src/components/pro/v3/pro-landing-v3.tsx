"use client";

import { useEffect, useRef } from "react";
import "./pro-v3.css";
import "@/components/pricing/pricing.css";
import { mountPlanPicker } from "@/components/pricing/pro-picker-mount";
import { mountProV3 } from "./runtime";
import type { ProV3Payload } from "./types";

/**
 * /pro v3 landing (Pedro 2026-12-11). The server sends the filled markup (fill.ts) and the data; this component mounts the
 * interactive parts once and tears them down when the page is left.
 */
export function ProLandingV3({ html, payload }: { html: string; payload: ProV3Payload }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const stop = mountProV3(ref.current, payload);
    const stopPicker = mountPlanPicker(ref.current);
    return () => {
      stopPicker();
      stop();
    };
  }, [payload]);
  return <div ref={ref} id="top" className="p3" dangerouslySetInnerHTML={{ __html: html }} suppressHydrationWarning />;
}
