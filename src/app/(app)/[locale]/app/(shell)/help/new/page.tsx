import { EmptyState } from "@/components/app/v2/ui/empty-state";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { APP_COPY, appLocale, appPath } from "@/lib/app/copy";
import { isSupportPilotIntakeOpen } from "@/lib/app/settings";
import { SUPPORT_COPY } from "@/lib/app/copy-support";
import { SUPPORT_CATEGORIES } from "@/lib/app/support-data";
import { readAccountSupportContext, readAccountSupportFollowUp, SupportError } from "@/lib/app/support";
import { NewRequestPage } from "@/components/app/v2/screens/help/help-pages";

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
    return (
      <>
        <PageHeader title={c.newTicket} back={{ href: base, label: APP_COPY[locale].nav.help }} />
        <EmptyState title={c.newTicket} body={c.intakePaused} primary={{ label: c.title, href: base }} />
      </>
    );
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
      <>
        <PageHeader title={APP_COPY[locale].nav.help} back={{ href: base, label: APP_COPY[locale].nav.help }} />
        <EmptyState title={c.missing} body={c.unavailable} primary={{ label: APP_COPY[locale].nav.help, href: base }} />
      </>
    );
  }

  const query = new URLSearchParams();
  if (reference) {
    query.set("contextKind", reference.kind);
    query.set("contextId", reference.id);
  }
  if (priorTicket) query.set("previous", priorTicket.id);

  const next = `${base}/new${query.size ? `?${query}` : ""}`;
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
