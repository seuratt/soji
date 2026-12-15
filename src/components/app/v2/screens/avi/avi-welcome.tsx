"use client";

import Link from "next/link";
import { Check, Sparkles } from "lucide-react";
import { FlowShell } from "@/components/app/v2/shell/flow-shell";
import { Button } from "@/components/app/v2/ui/button";
import { MascotSay } from "@/components/app/v2/ui/mascot-say";
import { fillAvi, type AviCopy } from "@/lib/app/copy-avi";

/** Avi · fase 1: "Que bom que chegaste" + the second, skippable Pro offer (first if the person said "Quero experimentar"). */
export function AviWelcome({ t, name, saved, wantsPro, paid, homeHref, applicationsHref, billingHref }: { t: AviCopy; name: string; saved: number; wantsPro: boolean; paid: boolean; homeHref: string; applicationsHref: string; billingHref: string }) {
  const w = t.welcome;
  const say = fillAvi(w.say, { name: name || "" }).replace(/,\s*!/, "!").replace(/\s+!/, "!");
  return (
    <FlowShell
      footer={
        <div className="v2-avi-bar2">
          {!paid ? (
            <Button block asChild>
              <Link href={billingHref}>{w.offerCta}</Link>
            </Button>
          ) : null}
          <Button block variant={paid ? "primary" : "ghost"} asChild>
            <Link href={homeHref}>{paid ? w.go : w.skip}</Link>
          </Button>
        </div>
      }
    >
      <div className="v2-avi" data-step="welcome">
        <h1 className="v2-sr-only">{say}</h1>
        <MascotSay pose="acenar" layout="stack">{say}</MascotSay>
        {saved > 0 ? (
          <p className="v2-body v2-avi-note">
            <Check aria-hidden="true" /> <Link href={applicationsHref}>{saved === 1 ? w.savedOne : fillAvi(w.saved, { n: saved })}</Link>
          </p>
        ) : null}
        {!paid ? (
          <div className="v2-avi-offer">
            <span className="v2-avi-tag">
              <Sparkles aria-hidden="true" /> SOJI Pro
            </span>
            <p className="v2-title">{w.offerTitle}</p>
            <p className="v2-body">{wantsPro ? w.wantsPro : w.offerBody}</p>
          </div>
        ) : null}
      </div>
    </FlowShell>
  );
}
