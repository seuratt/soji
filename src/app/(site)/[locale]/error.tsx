"use client";

import { useEffect, useRef } from "react";
import { useLocale } from "next-intl";

const COPY: Record<string, { title: string; body: string; retry: string }> = {
  en: { title: "That page did not load", body: "It was probably a short hiccup. Try again.", retry: "Try again" },
  pt: { title: "Esta página não carregou", body: "Foi provavelmente uma falha breve. Tenta outra vez.", retry: "Tentar outra vez" },
  es: { title: "Esta página no cargó", body: "Probablemente fue un fallo breve. Inténtalo de nuevo.", retry: "Reintentar" },
  fr: { title: "Cette page ne s'est pas chargée", body: "C'était probablement un incident bref. Réessayez.", retry: "Réessayer" },
  de: { title: "Diese Seite wurde nicht geladen", body: "Wahrscheinlich ein kurzer Aussetzer. Bitte erneut versuchen.", retry: "Erneut versuchen" },
  it: { title: "Questa pagina non si è caricata", body: "Probabilmente un problema momentaneo. Riprova.", retry: "Riprova" },
  hi: { title: "यह पेज लोड नहीं हुआ", body: "शायद थोड़ी देर की गड़बड़ी थी। फिर से कोशिश करें।", retry: "फिर कोशिश करें" },
};

/**
 * Last line of defence for a page that failed while rendering. A short database or network hiccup used to leave visitors on the
 * framework's blank "Application error" screen until they refreshed. Now the page retries by itself (twice, quietly) and only then
 * asks the visitor to tap a button.
 */
export default function SiteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const locale = useLocale();
  const c = COPY[locale] ?? COPY.en;
  const tries = useRef(0);

  useEffect(() => {
    console.error(error);
    if (tries.current >= 2) return;
    tries.current += 1;
    const t = setTimeout(reset, 800 * tries.current);
    return () => clearTimeout(t);
  }, [error, reset]);

  return (
    <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center px-4 py-16 text-center">
      <h1 className="font-display text-2xl font-semibold text-text">{c.title}</h1>
      <p className="mt-2 text-text-muted">{c.body}</p>
      <button type="button" onClick={reset} className="mt-6 inline-flex min-h-12 items-center rounded-full bg-accent-button px-8 font-semibold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        {c.retry}
      </button>
    </div>
  );
}
