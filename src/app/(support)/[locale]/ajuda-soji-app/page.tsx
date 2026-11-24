import { randomUUID } from "node:crypto";
import { connection } from "next/server";
import { cookies } from "next/headers";
import { appLocale } from "@/lib/app/copy";
import { EXTERNAL_SUPPORT_COPY } from "@/lib/app/copy-support-external";
import { isSupportPilotIntakeOpen } from "@/lib/app/settings";
import { SUPPORT_DRAFT_COOKIE } from "@/lib/app/support-external-keys";
import { externalSupportPath } from "@/lib/app/support-mail";
import { ExternalSupportForms } from "@/components/app/external-support-forms";
import { HelpCenter } from "@/components/app/help-center";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: EXTERNAL_SUPPORT_COPY[appLocale((await params).locale)].title };
}

export default async function ExternalSupportPage({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ check?: string | string[]; q?: string | string[] }>;
}) {
  await connection();
  const locale = appLocale((await params).locale);
  const c = EXTERNAL_SUPPORT_COPY[locale];
  const intakeOpen = await isSupportPilotIntakeOpen();
  const search = await searchParams;
  const waiting = search.check === "1";
  const query = (Array.isArray(search.q) ? search.q[0] : search.q ?? "").slice(0, 80);
  const resumeKey = waiting ? (await cookies()).get(SUPPORT_DRAFT_COOKIE)?.value : undefined;
  const draftKey = resumeKey && /^[a-f0-9-]{36}$/i.test(resumeKey) ? resumeKey : undefined;
  return (
    <>
      <header><h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>{intakeOpen && <p className="mt-1 text-sm text-muted-foreground">{c.intro}</p>}</header>
      {!waiting && <HelpCenter locale={locale} query={query} action={externalSupportPath(locale)} publicOnly
        articleHref={(slug) => `${externalSupportPath(locale)}/artigo/${slug}`} />}
      <ExternalSupportForms key={waiting ? "receipt" : "opening"} locale={locale} base={externalSupportPath(locale)}
        requestKey={waiting ? draftKey : randomUUID()} waiting={waiting} intakeOpen={intakeOpen} copy={c}
      />
    </>
  );
}
