"use client";

import { useParams } from "next/navigation";
import { appLocale } from "@/lib/app/copy";
import { LAYERS_COPY } from "@/lib/app/copy-layers";

/** Copy for v2 layers and feedback in the App locale (route param `locale`). */
export function useLayersCopy() {
  const params = useParams<{ locale?: string }>();
  return LAYERS_COPY[appLocale(params?.locale)];
}
