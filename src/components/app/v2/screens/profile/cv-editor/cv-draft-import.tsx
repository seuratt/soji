"use client";

import * as React from "react";
import { useNavigate } from "@/components/app/v2/hooks/use-navigate";
import { toast } from "@/components/app/v2/ui/toast";
import { importCvDraft } from "@/app/actions/app-cv";
import { clearPublicDraft, isEmptyDraft, readPublicDraft } from "@/lib/cv/public-draft";
import { appPath } from "@/lib/app/copy";

/**
 * Mounted in the App shell: a CV written in the public CV Studio before signing up (public-draft.ts) comes into the
 * account once, as a new CV version, and the person lands on it. Runs on any App page, so it also works after onboarding.
 * A refused draft (invalid, 20-CV limit) stays in the browser and the person is told.
 */
export function CvDraftImport({ locale, imported, failed }: { locale: string; imported: string; failed: string }) {
  const nav = useNavigate();
  const ran = React.useRef(false);
  React.useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    const d = readPublicDraft();
    if (!d) return;
    if (isEmptyDraft(d.input)) return clearPublicDraft();
    void importCvDraft({ ...d.input, locale: "en" }).then(
      (r) => {
        if (r.ok && r.id) {
          clearPublicDraft();
          toast.success(imported);
          nav.push(`${appPath(locale, "/profile")}?cv=${r.id}#cvs`);
        } else if (!r.ok && r.error !== "signed_out") toast.error(failed);
      },
      () => toast.error(failed),
    );
  }, [locale, imported, failed, nav]);
  return null;
}
