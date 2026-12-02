import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { notFound, redirect } from "next/navigation";
import { ThemeProvider } from "next-themes";
import { setRequestLocale } from "next-intl/server";
import { TooltipProvider } from "@/components/ui/tooltip";
import { requireApp } from "@/lib/app/gate";
import { appLocale } from "@/lib/app/copy";
import { englishAppPath } from "@/lib/app/v2-redirects";
import { headers } from "next/headers";
import { routing } from "@/i18n/routing";
import { PwaRegister } from "@/components/app/pwa";
import { ToasterV2 } from "@/components/app/v2/ui/toast";
import "../../app.css";

/**
 * Root layout of the SOJI App (third root layout next to the site and the admin; DECISIONS 2026-11-10, APP-021).
 * Private area: never indexed. Off until `app_enabled` (a signed-in admin can still open it).
 * Signed-in pages live in (shell) with the sidebar; sign-in pages in (auth) (APP-030).
 */
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "SOJI", template: "%s · SOJI" },
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  // Installable app (APP-131): manifest + home-screen icons.
  manifest: "/app/manifest.webmanifest",
  icons: { apple: "/app/icon-192.png" },
  appleWebApp: { capable: true, title: "SOJI", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f5f5" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export default async function AppRootLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!(routing.locales as readonly string[]).includes(locale)) notFound();
  await requireApp(locale);
  // The app exists in EN/PT/ES only: other site languages go to the same page of the English app (APP-539 QA M2).
  if (appLocale(locale) !== locale) redirect(englishAppPath((await headers()).get("x-app-path")));
  setRequestLocale(locale);

  return (
    <html lang={locale} className={`${inter.variable} h-full antialiased`} suppressHydrationWarning>
      {/* `data-ui="v2"` scopes every App style (app-v2.css). Since APP-539 v2 is the only UI, so it is always set. */}
      <body className="soji-app min-h-full" data-ui="v2">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <TooltipProvider>{children}</TooltipProvider>
          <ToasterV2 />
          <PwaRegister />
        </ThemeProvider>
      </body>
    </html>
  );
}
