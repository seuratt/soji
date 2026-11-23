"use client";

import { usePathname } from "@/i18n/navigation";

/** The Academy's study pages (modules, my path, exam) have their own top bar: the site header, announcement bar, footer and popups step aside there. */
export const isAcademyStudyPath = (pathname: string) => /^\/academy\/(m|me|exam)(\/|$)/.test(pathname);

export function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return isAcademyStudyPath(pathname ?? "") ? null : <>{children}</>;
}
