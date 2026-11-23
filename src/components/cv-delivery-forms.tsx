"use client";

import { useState, useTransition } from "react";
import { recheckCv } from "@/app/actions/cv-rebuild";
import { track } from "@/lib/track";

const SECONDARY = "inline-flex min-h-11 items-center justify-center rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-text hover:bg-white/[0.04] disabled:opacity-60";

export function CopyTextButton({ text, label, done }: { text: string; label: string; done: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      className={SECONDARY}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          track("cv_copy_text");
          setOk(true);
          setTimeout(() => setOk(false), 2000);
        } catch {
          /* clipboard blocked: nothing to do */
        }
      }}
    >
      {ok ? done : label}
    </button>
  );
}

export function RecheckButton({ token, label, resultTpl, before, errorLabel }: { token: string; label: string; resultTpl: string; before: number; errorLabel: string }) {
  const [res, setRes] = useState<{ ok: boolean; score?: number } | null>(null);
  const [pending, start] = useTransition();
  if (res?.ok) return <p role="status" className="text-sm font-medium text-text">{resultTpl.replace("{score}", String(res.score)).replace("{before}", String(before))}</p>;
  return (
    <div>
      <button type="button" disabled={pending} className={SECONDARY} onClick={() => start(async () => setRes(await recheckCv(token)))}>
        {label}
      </button>
      {res && !res.ok && <p role="alert" className="mt-2 text-sm text-text-muted">{errorLabel}</p>}
    </div>
  );
}
