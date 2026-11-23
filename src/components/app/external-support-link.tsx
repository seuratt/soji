import Link from "next/link";
import type { AppLocale } from "@/lib/app/copy";
import { EXTERNAL_SUPPORT_COPY } from "@/lib/app/copy-support-external";
import { externalSupportPath } from "@/lib/app/support-mail";

export function ExternalSupportLink({ locale }: { locale: AppLocale }) {
  return <Link href={externalSupportPath(locale)} className="mt-3 inline-flex min-h-11 w-fit items-center text-sm text-brand underline-offset-4 hover:underline">{EXTERNAL_SUPPORT_COPY[locale].title}</Link>;
}
