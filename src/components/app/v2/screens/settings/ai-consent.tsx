"use client";

import * as React from "react";
import { ShieldOff } from "lucide-react";
import { Section } from "@/components/app/v2/ui/section";
import { Panel } from "@/components/app/v2/ui/panel";
import { Button } from "@/components/app/v2/ui/button";
import { useUndoable } from "@/components/app/v2/hooks/use-undoable";
import { restoreJobPrepConsent, withdrawJobPrepConsent } from "@/app/actions/app-job-prep";
import { fmtDate } from "@/lib/app/format";
import type { APPLY_V2_COPY } from "@/lib/app/copy-apply-v2";

/**
 * Definições › IA nas candidaturas (APP-552, Pedro 30/11): when the person agreed that their CV text and the ad go to the AI
 * provider, and "Retirar consentimento" (with Desfazer). After withdrawing, the next AI preparation asks again.
 */
export function AiConsentSection({ t, at, locale }: { t: (typeof APPLY_V2_COPY)["en"]["consent"]; at: string | null; locale: string }) {
  const [given, setGiven] = React.useState(at);
  const run = useUndoable();
  const btn = React.useRef<HTMLButtonElement>(null);
  const withdraw = () => {
    let prev: string | null = null;
    void run({
      do: async () => {
        const r = await withdrawJobPrepConsent();
        if (!r.ok) throw new Error(r.error);
        prev = r.at ?? given;
        setGiven(null);
      },
      undo: async () => {
        if (!prev) return;
        const r = await restoreJobPrepConsent(prev);
        if (!r.ok) throw new Error("restore");
        setGiven(prev);
      },
      message: t.withdrawn,
      undoneMessage: t.restored,
      focusAfterUndo: () => btn.current,
    });
  };
  return (
    <Section title={t.title} id="ai">
      <Panel>
        <p className="v2-body v2-settings-text">{given ? t.given.replace("{date}", fmtDate(given, "list", locale)) : t.none}</p>
        {given && (
          <Button ref={btn} variant="secondary" onClick={withdraw}>
            <ShieldOff aria-hidden="true" />
            {t.withdraw}
          </Button>
        )}
      </Panel>
    </Section>
  );
}
