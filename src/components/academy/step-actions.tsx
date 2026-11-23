"use client";

import { useState, useTransition } from "react";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { completeStep } from "@/app/actions/academy-learn";

const BTN = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-accent-button px-6 text-base font-semibold text-white shadow-lg shadow-accent/20 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60 sm:px-8";

/** The primary action of a read/example step: mark it done (when signed in) and go to the next one. It lives in the fixed bar at the bottom. */
export function StepDone({ stepId, nextHref, done, loggedIn, labels }: { stepId: string; nextHref: string; done: boolean; loggedIn: boolean; labels: { complete: string; cont: string; error: string } }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState(false);
  const label = !loggedIn || done ? labels.cont : labels.complete;
  return (
    <div className="flex flex-col items-end">
      <button
        type="button"
        disabled={pending}
        aria-busy={pending}
        onClick={() => start(async () => {
          setErr(false);
          if (loggedIn && !done) {
            const r = await completeStep(stepId);
            if (!r.ok) return setErr(true);
          }
          router.push(nextHref);
          router.refresh();
        })}
        className={BTN}
      >
        {pending ? <Loader2 className="size-5 animate-spin motion-reduce:animate-none" aria-hidden /> : loggedIn && !done ? <Check className="size-5" aria-hidden strokeWidth={3} /> : null}
        {label}
        <ArrowRight className="size-5" aria-hidden />
      </button>
      {err && <p role="alert" className="mt-1 text-xs text-danger">{labels.error}</p>}
    </div>
  );
}
