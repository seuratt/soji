"use client";

import { useEffect, useState, useTransition } from "react";
import { jobTrackState, trackJob, type JobTrackState } from "@/app/actions/app-job-track";
import { APP_HINT_COOKIE } from "@/lib/app/hint-cookie-name";

const COPY = {
  en: { save: "Save to my SOJI board", applied: "I applied", savedState: "On your board: {status}", open: "Open my applications", status: { SAVED: "saved", APPLIED: "applied" } as Record<string, string>, other: "on your board", locked: "Track applications with SOJI Pro", error: "Could not save. Try again." },
  pt: { save: "Guardar no meu painel SOJI", applied: "Candidatei-me", savedState: "No teu painel: {status}", open: "Abrir as minhas candidaturas", status: { SAVED: "guardada", APPLIED: "candidatada" } as Record<string, string>, other: "no teu painel", locked: "Acompanha candidaturas com o SOJI Pro", error: "Não foi possível guardar. Tenta outra vez." },
  es: { save: "Guardar en mi panel SOJI", applied: "Me presenté", savedState: "En tu panel: {status}", open: "Abrir mis candidaturas", status: { SAVED: "guardada", APPLIED: "enviada" } as Record<string, string>, other: "en tu panel", locked: "Sigue tus candidaturas con SOJI Pro", error: "No se pudo guardar. Inténtalo de nuevo." },
};

/**
 * "Save / I applied" buttons on a public job page (APP-073). Renders nothing for visitors without an app account
 * (no hint cookie → no request at all), nothing while the app is off. Styled with the site's tokens, not the app's.
 */
export function JobTrackButtons({ slug, locale }: { slug: string; locale: string }) {
  const c = COPY[(["pt", "es"].includes(locale) ? locale : "en") as keyof typeof COPY];
  const [state, setState] = useState<JobTrackState>({ show: false });
  const [err, setErr] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!document.cookie.split("; ").some((x) => x === `${APP_HINT_COOKIE}=1`)) return;
    jobTrackState(slug, locale)
      .then(setState)
      .catch(() => {});
  }, [slug, locale]);

  if (!state.show) return null;
  const go = (status: "SAVED" | "APPLIED") =>
    start(async () => {
      const r = await trackJob(slug, status);
      if (r.ok) setState({ ...state, status: state.status === "APPLIED" ? "APPLIED" : status });
      else setErr(true);
    });

  const btn = "inline-flex w-full items-center justify-center rounded-full border border-surface-border px-5 py-3 text-sm font-semibold text-text transition-colors hover:bg-surface-hover disabled:opacity-60";
  return (
    <div className="mt-3 grid gap-2" aria-live="polite">
      {state.status ? (
        <p className="text-center text-sm text-text-muted">
          {c.savedState.replace("{status}", c.status[state.status] ?? c.other)} ·{" "}
          <a href={state.appHref} className="text-accent-strong underline">
            {c.open}
          </a>
        </p>
      ) : null}
      {!state.canEdit ? (
        <a href={state.appHref} className={btn}>
          {c.locked}
        </a>
      ) : (
        state.status !== "APPLIED" && (
          <div className="grid grid-cols-2 gap-2">
            {state.status !== "SAVED" && (
              <button type="button" disabled={pending} onClick={() => go("SAVED")} className={btn}>
                {c.save}
              </button>
            )}
            <button type="button" disabled={pending} onClick={() => go("APPLIED")} className={`${btn} ${state.status === "SAVED" ? "col-span-2" : ""}`}>
              {c.applied}
            </button>
          </div>
        )
      )}
      {err && (
        <p role="alert" className="text-center text-xs text-red-400">
          {c.error}
        </p>
      )}
    </div>
  );
}
