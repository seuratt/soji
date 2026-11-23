"use client";

import { useEffect, useState, useTransition } from "react";
import { markCvUnlockClick, resendCvVerification, setCvHelpful } from "@/app/actions/cv-review";
import { track } from "@/lib/track";
import { ScoreRing } from "@/components/score-ring";

export function CopyButton({ text, label, done }: { text: string; label: string; done: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          /* clipboard blocked: the text stays selectable */
        }
      }}
      className="rounded-full border border-line px-3 py-1 text-xs font-medium text-text-muted transition-colors hover:text-text"
    >
      {copied ? done : label}
    </button>
  );
}

export function ScoreTracker({ score }: { score: number }) {
  useEffect(() => {
    track("cv_free_result_view", { score_bucket: `${Math.floor(score / 10) * 10}` });
  }, [score]);
  return null;
}

export function TeaserTracker({ hasBullet }: { hasBullet: boolean }) {
  useEffect(() => {
    track("cv_teaser_view", { has_bullet: hasBullet });
  }, [hasBullet]);
  return null;
}

export function UnlockButton({ token, label, thanks }: { token: string; label: string; thanks: string }) {
  const [done, setDone] = useState(false);
  const [, start] = useTransition();
  if (done) return <p className="mt-4 text-sm text-text">{thanks}</p>;
  return (
    <button
      type="button"
      onClick={() => {
        track("cv_unlock_cta_click", { tier: "free_phase" });
        setDone(true);
        start(() => void markCvUnlockClick(token));
      }}
      className="mt-4 rounded-full bg-accent-button px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
    >
      {label}
    </button>
  );
}

export function HelpfulBar({ token, q, yes, no, thanks }: { token: string; q: string; yes: string; no: string; thanks: string }) {
  const [sent, setSent] = useState(false);
  const [, start] = useTransition();
  if (sent) return <p className="text-sm text-text-muted">{thanks}</p>;
  const send = (v: boolean) => {
    setSent(true);
    start(() => void setCvHelpful(token, v));
  };
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm text-text-muted">
      <span>{q}</span>
      <button type="button" onClick={() => send(true)} className="min-h-11 rounded-full border border-line px-4 py-2 hover:text-text">
        {yes}
      </button>
      <button type="button" onClick={() => send(false)} className="min-h-11 rounded-full border border-line px-4 py-2 hover:text-text">
        {no}
      </button>
    </div>
  );
}

export function ResendButton({ token, label, wait, sentLabel }: { token: string; label: string; wait: string; sentLabel: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="mt-5">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await resendCvVerification(token);
            setMsg(r.ok ? sentLabel : r.wait ? wait.replace("{s}", String(r.wait)) : null);
          })
        }
        className="rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-text hover:bg-white/[0.04] disabled:opacity-60"
      >
        {label}
      </button>
      {msg && <p className="mt-2 text-sm text-text-muted">{msg}</p>}
    </div>
  );
}

const CONFETTI = ["#8b8ff7", "#f7c948", "#5eead4", "#f472b6", "#93c5fd"];

/**
 * Score reveal (designer doc §5.3): the ring fills and the number counts up once, about 0.9 s.
 * Confetti only for a high score (85+), never to cheer a weak one. Reduced motion: the final value at once, no confetti.
 */
export function ScoreReveal({ score, size, label, celebrate = true }: { score: number; size: number; label: string; celebrate?: boolean }) {
  const [shown, setShown] = useState(0);
  const [party, setParty] = useState(false);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = reduce ? 1 : Math.min(1, (now - t0) / 900);
      setShown(Math.round(score * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
      else if (score >= 85 && !reduce && celebrate) setParty(true);
    };
    raf = requestAnimationFrame(tick);
    track("score_reveal", { band: score >= 85 ? "high" : score >= 70 ? "mid" : "low" });
    return () => cancelAnimationFrame(raf);
  }, [score, celebrate]);
  return (
    <div className="relative shrink-0">
      {/* confetti falls behind the number and is gone in about a second (R-15) */}
      {party && (
        <span aria-hidden className="pointer-events-none absolute inset-x-0 -top-2 h-0 overflow-visible">
          {Array.from({ length: 18 }, (_, i) => (
            <span key={i} className="cv-confetti" style={{ left: `${(i * 53) % 100}%`, background: CONFETTI[i % CONFETTI.length], animationDelay: `${(i % 6) * 60}ms` }} />
          ))}
        </span>
      )}
      <ScoreRing score={shown} size={size} label={label} />
      <span aria-hidden className="font-display absolute inset-0 z-[1] flex items-center justify-center text-4xl font-semibold text-text">
        {shown}
      </span>
    </div>
  );
}
