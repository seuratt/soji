import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import { EmptyState } from "@/components/app/states";
import { SupportForm } from "@/components/app/support-form";
import { Button } from "@/components/ui/button";
import { APP_COPY, appLocale, appPath } from "@/lib/app/copy";
import { isSupportPilotIntakeOpen } from "@/lib/app/settings";
import { SUPPORT_COPY } from "@/lib/app/copy-support";
import { SUPPORT_CATEGORIES } from "@/lib/app/support-data";
import { readAccountSupportContext, readAccountSupportFollowUp, SupportError } from "@/lib/app/support";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { pageReady } from "@/lib/app/v2-screens";
import { NewRequestPage } from "@/components/app/v2/screens/help/help-pages";
import { toSearchParams } from "@/lib/app/v2-redirects";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Pick<Props, "params">) {
  return { title: SUPPORT_COPY[appLocale((await params).locale)].newTicket };
}

export default async function NewSupportRequestPage({ params, searchParams }: Props) {
  const locale = appLocale((await params).locale);
  const c = SUPPORT_COPY[locale];
  const base = appPath(locale, "/help");
  if (!(await isSupportPilotIntakeOpen())) {
    return <EmptyState icon={<LifeBuoy />} title={c.newTicket} body={c.intakePaused}
      action={<Button asChild variant="outline" className="min-h-11"><Link href={base}>{c.title}</Link></Button>}
    />;
  }
  const { contextKind, contextId, previous, category } = await searchParams;
  const defaultCategory = typeof category === "string" && (SUPPORT_CATEGORIES as readonly string[]).includes(category) ? category : undefined;
  let reference: Awaited<ReturnType<typeof readAccountSupportContext>> | undefined;
  let priorTicket: Awaited<ReturnType<typeof readAccountSupportFollowUp>> | undefined;

  try {
    if (contextKind !== undefined || contextId !== undefined) {
      reference = await readAccountSupportContext({ kind: contextKind, id: contextId });
    }
    if (previous !== undefined) {
      if (typeof previous !== "string") throw new SupportError("NOT_FOUND");
      priorTicket = await readAccountSupportFollowUp(previous);
    }
  } catch (error) {
    if (error instanceof SupportError && error.code === "SIGNED_OUT") return null;
    if (!(error instanceof SupportError) || error.code !== "NOT_FOUND") throw error;
    return (
      <EmptyState icon={<LifeBuoy />} title={c.missing} body={c.unavailable}
        action={<Button asChild variant="outline" className="min-h-11"><Link href={base}>{APP_COPY[locale].nav.help}</Link></Button>}
      />
    );
  }

  const query = new URLSearchParams();
  if (reference) {
    query.set("contextKind", reference.kind);
    query.set("contextId", reference.id);
  }
  if (priorTicket) query.set("previous", priorTicket.id);

  const next = `${base}/new${query.size ? `?${query}` : ""}`;
  if ((await currentUiVersion()) === "v2" && pageReady("help", toSearchParams(await searchParams))) {
    return (
      <NewRequestPage
        locale={locale}
        form={{
          copy: c,
          base,
          signInHref: appPath(locale, `/login?next=${encodeURIComponent(next)}`),
          context: reference,
          previous: priorTicket && { id: priorTicket.id, subject: priorTicket.subject, category: priorTicket.category },
          defaultCategory,
          backLabel: APP_COPY[locale].nav.help,
        }}
      />
    );
  }
  return (
    <div className="grid max-w-2xl gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">{c.newTicket}</h1>
      <div className="rounded-xl border bg-card p-4 text-card-foreground sm:p-5">
        <SupportForm
          copy={c}
          base={base}
          signInHref={appPath(locale, `/login?next=${encodeURIComponent(next)}`)}
          context={reference}
          previous={priorTicket && { id: priorTicket.id, subject: priorTicket.subject, category: priorTicket.category }}
          defaultCategory={defaultCategory}
          backLabel={c.title}
        />
      </div>
    </div>
  );
}
