"use client";

import * as React from "react";
import { ShieldOff } from "lucide-react";
import { Section } from "@/components/app/v2/ui/section";
import { Panel } from "@/components/app/v2/ui/panel";
import { Button } from "@/components/app/v2/ui/button";
import { useUndoable } from "@/components/app/v2/hooks/use-undoable";
import { restoreJobPrepConsent, withdrawJobPrepConsent } from "@/app/actions/app-job-prep";
import { restoreCvAiConsent, withdrawCvAiConsent } from "@/app/actions/app-cv-ai";
import { fmtDate } from "@/lib/app/format";
import type { CvConsentSettingsCopy } from "@/lib/app/copy-cv";

/** The withdraw/restore pair per consent: job preparations (APP-552) or the CV review / other language (R4-M2). */
const ACTIONS = {
  jobPrep: { withdraw: withdrawJobPrepConsent, restore: restoreJobPrepConsent },
  cvAi: { withdraw: withdrawCvAiConsent, restore: restoreCvAiConsent },
} as const;

/**
 * Definições › IA nas candidaturas (APP-552, Pedro 30/11): when the person agreed that their CV text and the ad go to the AI
 * provider, and "Retirar consentimento" (with Desfazer). After withdrawing, the next AI preparation asks again.
 */
export function AiConsentSection({ t, at, locale, kind = "jobPrep", id = "ai" }: { t: CvConsentSettingsCopy; at: string | null; locale: string; kind?: keyof typeof ACTIONS; id?: string }) {
  const act = ACTIONS[kind];
  const [given, setGiven] = React.useState(at);
  const run = useUndoable();
  const btn = React.useRef<HTMLButtonElement>(null);
  const withdraw = () => {
    let prev: string | null = null;
    void run({
      do: async () => {
        const r = await act.withdraw();
        if (!r.ok) throw new Error(r.error);
        prev = r.at ?? given;
        setGiven(null);
      },
      undo: async () => {
        if (!prev) return;
        const r = await act.restore(prev);
        if (!r.ok) throw new Error("restore");
        setGiven(prev);
      },
      message: t.withdrawn,
      undoneMessage: t.restored,
      focusAfterUndo: () => btn.current,
    });
  };
  return (
    <Section title={t.title} id={id}>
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
