"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addCvRole } from "@/app/actions/cv-review";
import { track } from "@/lib/track";

export type RoleSuggestLabels = { title: string; hint: string; add: string; added: string; error: string };

/** Role types the CV points at, one tap each to add them to what the person is looking for. Only offered when there is room (three at most). */
export function CvRoleSuggestions({ token, roles, labels }: { token: string; roles: { id: string; label: string }[]; labels: RoleSuggestLabels }) {
  const router = useRouter();
  const [done, setDone] = useState<string[]>([]);
  const [error, setError] = useState(false);
  const [pending, start] = useTransition();
  return (
    <section aria-labelledby="role-suggest-title" className="mt-5 rounded-2xl border border-line p-4">
      <h2 id="role-suggest-title" className="text-[15px] font-semibold text-text">{labels.title}</h2>
      <p className="mt-1 text-sm text-text-muted">{labels.hint}</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {roles.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              disabled={pending || done.includes(r.id)}
              onClick={() =>
                start(async () => {
                  setError(false);
                  const res = await addCvRole(token, r.id);
                  if (!res.ok) return setError(true);
                  track("cv_role_added", { role: r.id });
                  setDone([...done, r.id]);
                  router.refresh();
                })
              }
              className="min-h-11 rounded-full border border-line px-4 text-sm font-medium text-text hover:bg-white/[0.04] disabled:opacity-60"
            >
              {done.includes(r.id) ? `✓ ${r.label} · ${labels.added}` : `+ ${r.label}`}
            </button>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{labels.error}</p>}
    </section>
  );
}
