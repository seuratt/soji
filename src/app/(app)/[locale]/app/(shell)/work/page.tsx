import { v2Redirect } from "@/lib/app/v2-redirect-server";

export const dynamic = "force-dynamic";

/** "My work" moved into Dinheiro → Plataformas (`/finance?tab=platforms`). Old links (e-mails, bookmarks) keep working with a 308 that keeps every query parameter (PLANO §5.2, APP-512). */
export default async function WorkPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await v2Redirect("work", (await params).locale, searchParams);
}
