import { randomUUID } from "node:crypto";
import { connection } from "next/server";
import { cookies } from "next/headers";
import { appLocale } from "@/lib/app/copy";
import { EXTERNAL_SUPPORT_COPY } from "@/lib/app/copy-support-external";
import { isSupportPilotIntakeOpen } from "@/lib/app/settings";
import { SUPPORT_DRAFT_COOKIE } from "@/lib/app/support-external-keys";
import { externalSupportPath } from "@/lib/app/support-mail";
import { ExternalSupportForms } from "@/components/app/external-support-forms";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return { title: EXTERNAL_SUPPORT_COPY[appLocale((await params).locale)].title };
}

export default async function ExternalSupportPage({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ check?: string | string[] }>;
}) {
  await connection();
  const locale = appLocale((await params).locale);
  const c = EXTERNAL_SUPPORT_COPY[locale];
  const intakeOpen = await isSupportPilotIntakeOpen();
  const waiting = (await searchParams).check === "1";
  const resumeKey = waiting ? (await cookies()).get(SUPPORT_DRAFT_COOKIE)?.value : undefined;
  const draftKey = resumeKey && /^[a-f0-9-]{36}$/i.test(resumeKey) ? resumeKey : undefined;
  return (
    <>
      <header><h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>{intakeOpen && <p className="mt-1 text-sm text-muted-foreground">{c.intro}</p>}</header>
      <ExternalSupportForms key={waiting ? "receipt" : "opening"} locale={locale} base={externalSupportPath(locale)}
        requestKey={waiting ? draftKey : randomUUID()} waiting={waiting} intakeOpen={intakeOpen} copy={c}
      />
    </>
  );
}
