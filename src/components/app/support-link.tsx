import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import { APP_COPY, appPath } from "@/lib/app/copy";
import { cn } from "@/lib/utils";

export function SupportLink({ locale, className }: { locale: keyof typeof APP_COPY; className?: string }) {
  return (
    <Link href={appPath(locale, "/help")} className={cn("inline-flex min-h-11 w-fit items-center gap-2 text-sm font-medium text-brand underline-offset-4 hover:underline", className)}>
      <LifeBuoy aria-hidden className="size-4" />
      {APP_COPY[locale].nav.help}
    </Link>
  );
}
