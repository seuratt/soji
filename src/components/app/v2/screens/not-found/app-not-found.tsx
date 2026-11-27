"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { EmptyState } from "@/components/app/v2/ui/empty-state";
import { useInV2Shell } from "@/components/app/v2/hooks/page-title";

const COPY = {
  en: { title: "This page doesn't exist", body: "The link may be old or mistyped.", home: "Go to Today" },
  pt: { title: "Esta página não existe", body: "O link pode estar antigo ou mal escrito.", home: "Ir para Hoje" },
  es: { title: "Esta página no existe", body: "El enlace puede ser antiguo o estar mal escrito.", home: "Ir a Hoy" },
} as const;

/**
 * APP-545 QA M4 · the App's not-found. In the v2 shell: `EmptyState` with the `offline` illustration and one primary
 * ("Ir para Hoje"), focusable title. Outside it (v1 shell): the same words as plain text and a link, no v2 styles.
 */
export function AppNotFound() {
  const params = useParams<{ locale?: string }>();
  const locale = params?.locale === "pt" || params?.locale === "es" ? params.locale : "en";
  const c = COPY[locale];
  const home = locale === "en" ? "/app" : `/${locale}/app`;
  const v2 = useInV2Shell();
  if (!v2) {
    return (
      <div style={{ padding: "48px 16px", textAlign: "center" }}>
        <h1>{c.title}</h1>
        <p>{c.body}</p>
        <p><a href={home}>{c.home}</a></p>
      </div>
    );
  }
  return <EmptyState illustration="offline" title={c.title} body={c.body} primary={{ label: c.home, href: home }} headingLevel={1} />;
}
