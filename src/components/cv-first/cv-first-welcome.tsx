"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Sparkles } from "lucide-react";
import { FlowShell } from "@/components/app/v2/shell/flow-shell";
import { Button } from "@/components/app/v2/ui/button";
import { MascotSay } from "@/components/app/v2/ui/mascot-say";
import { mascotSrc, type MascotPose } from "@/components/app/v2/ui/mascot";
import { fillCfa, type CvFirstAppCopy } from "@/lib/app/copy-cv-first-app";

type Step = "offer" | 0 | 1 | 2 | "intro";
const TOUR_POSES: [MascotPose, MascotPose, MascotPose] = ["pensar", "chama", "lembrar"];

/**
 * CV-first welcome (Pedro's test 17/12, poll): after the e-mail code, before the job panel.
 * 1. The Pro offer, full screen, Avi flying in: 19 € with 29 € struck (Onda B), the 7-day pass as a link, "Agora não".
 * 2. Three Avi screens on what the App does, each skippable.
 * 3. "Agora, a tua vaga": says which job opens next and that the message is there, then opens it.
 * `prices` is null when Onda B is off for the account: the offer keeps its points and links to billing without a price.
 */
export function CvFirstWelcome({
  t,
  name,
  credits,
  prices,
  billingHref,
  jobHref,
  job,
}: {
  t: CvFirstAppCopy;
  name: string;
  credits: number;
  prices: { price: string; was: string | null; pass: string } | null;
  billingHref: string;
  jobHref: string;
  job: { title: string; company: string } | null;
}) {
  const [step, setStep] = React.useState<Step>("offer");
  const heading = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    heading.current?.focus();
  }, [step]);
  // The next screens' poses load while the offer is read, so Avi is there at once on each screen.
  React.useEffect(() => {
    for (const pose of [...TOUR_POSES, "celebrar"] as MascotPose[]) {
      const img = new window.Image();
      img.src = mascotSrc(pose, "webp").large;
    }
  }, []);
  const go = (s: Step) => setStep(s);
  const say = fillCfa(t.offer.say, { name: name.trim() }).replace(/,\s*!/, "!");

  if (step === "offer") {
    return (
      <FlowShell
        footer={
          <div className="v2-avi-bar2">
            <Button block size="lg" asChild>
              <Link href={billingHref} data-testid="cfw-buy">
                {prices ? (
                  <>
                    {fillCfa(t.offer.main, { price: prices.price })}
                    {t.offer.perMonth}
                  </>
                ) : (
                  t.offer.noPrice
                )}
              </Link>
            </Button>
            {prices ? (
              <div className="flex justify-center">
                <Button variant="link" asChild>
                  <Link href={billingHref} data-testid="cfw-pass">
                    {fillCfa(t.offer.pass, { pass: prices.pass })}
                  </Link>
                </Button>
              </div>
            ) : null}
            <Button block variant="ghost" onClick={() => go(0)} data-testid="cfw-skip-offer">
              {t.offer.skip}
            </Button>
          </div>
        }
      >
        <div className="v2-avi v2-cfw" data-step="offer" ref={heading} tabIndex={-1}>
          <h1 className="v2-sr-only">{t.offer.title}</h1>
          <MascotSay pose="acenar" layout="stack" className="v2-cfw-fly">
            {say}
          </MascotSay>
          <div className="v2-avi-offer">
            <span className="v2-avi-tag">
              <Sparkles aria-hidden="true" /> {t.offer.tag}
            </span>
            <p className="v2-title">{t.offer.title}</p>
            <ul>
              {t.offer.points.map((p) => (
                <li key={p}>
                  <Check aria-hidden="true" /> {fillCfa(p, { credits })}
                </li>
              ))}
            </ul>
            {prices ? (
              <p className="v2-cfw-price" data-testid="cfw-price">
                <strong>{prices.price}</strong>
                <span>{t.offer.perMonth}</span>
                {prices.was ? (
                  <s aria-label={fillCfa(t.offer.was, { was: prices.was })}>{prices.was}</s>
                ) : null}
              </p>
            ) : null}
            {prices ? <p className="v2-meta">{t.offer.note}</p> : null}
          </div>
        </div>
      </FlowShell>
    );
  }

  if (step === "intro") {
    return (
      <FlowShell
        footer={
          <Button block size="lg" asChild>
            <Link href={jobHref} data-testid="cfw-open-job">
              {job ? t.intro.cta : t.intro.ctaNoJob}
            </Link>
          </Button>
        }
      >
        <div className="v2-avi v2-cfw" data-step="intro" ref={heading} tabIndex={-1}>
          <h1 className="v2-sr-only">{t.intro.say}</h1>
          <MascotSay pose="celebrar" layout="stack">
            {t.intro.say}
          </MascotSay>
          <p className="v2-body v2-cfw-body">{job ? fillCfa(t.intro.body, { title: job.title, company: job.company }) : t.intro.bodyNoJob}</p>
        </div>
      </FlowShell>
    );
  }

  const n = step;
  const screen = t.tour.screens[n];
  const next: Step = n === 2 ? "intro" : ((n + 1) as Step);
  return (
    <FlowShell
      progress={{ step: n + 1, total: 3, label: t.docTitle, valueText: fillCfa(t.tour.step, { n: n + 1 }) }}
      end={
        <Button variant="ghost" size="sm" onClick={() => go("intro")} data-testid="cfw-skip-tour">
          {t.tour.skip}
        </Button>
      }
      footer={
        <Button block size="lg" onClick={() => go(next)} data-testid="cfw-next">
          {t.tour.next}
        </Button>
      }
    >
      <div className="v2-avi v2-cfw" data-step={`tour-${n}`} ref={heading} tabIndex={-1}>
        <h1 className="v2-sr-only">{screen.say}</h1>
        <MascotSay pose={TOUR_POSES[n]} layout="stack" key={n}>
          {screen.say}
        </MascotSay>
        <p className="v2-body v2-cfw-body">{screen.body}</p>
      </div>
    </FlowShell>
  );
}
