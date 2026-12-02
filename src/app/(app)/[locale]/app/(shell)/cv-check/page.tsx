import { v2Redirect } from "@/lib/app/v2-redirect-server";

export const dynamic = "force-dynamic";

/** CV check moved into Perfil (`/profile?check=1` opens the dialog). Old links (e-mails, bookmarks) keep working with a 308 that keeps every query parameter (PLANO §5.2, APP-512). */
export default async function CvCheckPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await v2Redirect("cv-check", (await params).locale, searchParams);
}
