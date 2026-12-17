"use client";

import * as React from "react";
import { Button } from "@/components/app/v2/ui/button";
import { LoadingStatus } from "@/components/app/v2/ui/skeleton";
import { deviceId } from "@/components/app/v2/screens/invites/invite-share";
import { DRAFT_KEY } from "@/lib/app/cv-first/core";
import type { CvFirstCopy } from "@/lib/app/copy-cv-first";
import { cvFirstFinish } from "@/app/actions/cv-first";

/** Reads the wizard's draft from this browser, sends it to the new account, clears it, and opens the App on the job. */
export function CvFirstFinish({ copy, fallback }: { copy: CvFirstCopy; fallback: string }) {
  const [failed, setFailed] = React.useState(false);
  const ran = React.useRef(false);
  React.useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    let draft: unknown = null;
    try {
      draft = JSON.parse(window.localStorage.getItem(DRAFT_KEY) ?? "null");
    } catch {
      draft = null;
    }
    // No draft in this browser (the confirmation link opened on another device): the server's kept copy is used.
    void cvFirstFinish(draft ?? null, deviceId() ?? "")
      .then((r) => {
        try {
          window.localStorage.removeItem(DRAFT_KEY);
        } catch {
          /* ignore */
        }
        if (r.ok) window.location.replace(r.href);
        else if (r.error === "not_new" || (r.error === "invalid" && !draft)) window.location.replace(fallback);
        else setFailed(true);
      })
      .catch(() => setFailed(true));
  }, [fallback]);
  return (
    <div className="v2-cf-finish" data-testid="cv-first-finish">
      <h1 className="v2-title">{failed ? copy.finish.failed : copy.finish.title}</h1>
      {failed ? (
        <Button asChild size="lg">
          <a href={fallback}>{copy.finish.open}</a>
        </Button>
      ) : (
        <>
          <p className="v2-body">{copy.finish.body}</p>
          <LoadingStatus loading label={copy.finish.title} />
        </>
      )}
    </div>
  );
}
