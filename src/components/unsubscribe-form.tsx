"use client";

import { useState, useTransition } from "react";
import { unsubscribeFromNewsletter } from "@/app/actions/newsletter";

export function UnsubscribeForm({
  token,
  campaignId,
  button,
  doneTitle,
  doneBody,
}: {
  token: string;
  /** Campaign the person came from (the `c` query parameter), counted in that campaign's stats. */
  campaignId?: string;
  button: string;
  doneTitle: string;
  doneBody: string;
}) {
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();

  if (done) {
    return (
      <div className="mt-6">
        <p className="text-lg font-semibold text-text">{doneTitle}</p>
        <p className="mt-2 text-text-muted">{doneBody}</p>
      </div>
    );
  }
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await unsubscribeFromNewsletter(token, campaignId);
          if (res.ok) setDone(true);
        })
      }
      className="mt-6 rounded-full bg-accent-button px-6 py-3 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
    >
      {button}
    </button>
  );
}
