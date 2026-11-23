import { redirect } from "next/navigation";
import { getLearner } from "@/lib/academy/session";
import { appPath } from "@/lib/app/copy";

/** Full-screen flows without the sidebar (onboarding, APP-060). Signed-in only. */
export default async function FlowLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!(await getLearner())) redirect(appPath(locale, "/login"));
  return <div className="min-h-screen bg-background">{children}</div>;
}
