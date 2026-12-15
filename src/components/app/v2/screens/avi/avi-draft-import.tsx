"use client";

import * as React from "react";
import { useNavigate } from "@/components/app/v2/hooks/use-navigate";
import { toast } from "@/components/app/v2/ui/toast";
import { importAviDraft } from "@/app/actions/app-avi";
import { clearDraft, draftWorthImporting, readDraft } from "@/lib/app/avi/flow";
import { appPath } from "@/lib/app/copy";

/**
 * Avi · fase 1: mounted in the App shell, like CvDraftImport. The first-flight draft (answers + the jobs marked
 * "Interessa") comes into the account once, then /app/bem-vindo opens. "off" (switch turned off since) keeps the draft
 * for later; an invalid draft is dropped; any other failure says so and keeps it.
 */
export function AviDraftImport({ locale, failed }: { locale: string; failed: string }) {
  const nav = useNavigate();
  const ran = React.useRef(false);
  React.useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    const d = readDraft();
    if (!d) return;
    if (!draftWorthImporting(d)) return clearDraft();
    void importAviDraft(d).then(
      (r) => {
        if (r.ok) {
          clearDraft();
          nav.push(`${appPath(locale, "/bem-vindo")}?saved=${r.saved}${r.wantsPro ? "&pro=1" : ""}`);
        } else if (r.error === "invalid") clearDraft();
        else if (r.error !== "signed_out" && r.error !== "off") toast.error(failed);
      },
      () => toast.error(failed),
    );
  }, [locale, failed, nav]);
  return null;
}
