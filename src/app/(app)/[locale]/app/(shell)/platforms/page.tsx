import { v2Redirect } from "@/lib/app/v2-redirect-server";

export const dynamic = "force-dynamic";

/** Plataformas moved into Dinheiro (`/finance?tab=platforms`). Old links (e-mails, bookmarks) keep working with a 308 that keeps every query parameter (PLANO §5.2, APP-512). */
export default async function PlatformsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await v2Redirect("platforms", (await params).locale, searchParams);
}
