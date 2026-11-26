import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { notFound, redirect } from "next/navigation";
import { ThemeProvider } from "next-themes";
import { setRequestLocale } from "next-intl/server";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { requireApp } from "@/lib/app/gate";
import { appLocale, appPath } from "@/lib/app/copy";
import { routing } from "@/i18n/routing";
import { PwaRegister } from "@/components/app/pwa";
import { headers } from "next/headers";
import { getAppSettings } from "@/lib/app/settings";
import { uiQueryFromPath, uiVersion } from "@/lib/app/ui-version";
import { getLearner } from "@/lib/academy/session";
import { UiVersionProvider } from "@/components/app/v2/ui-version-context";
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
  // The app exists in EN/PT/ES only: other site languages go to the English app.
  if (appLocale(locale) !== locale) redirect(appPath("en"));
  setRequestLocale(locale);
  // APP-500: v1 or v2 once per request. The session is only read in "preview" (the only mode that depends on who is signed in).
  const settings = await getAppSettings();
  const account = settings.uiV2 === "preview" ? await getLearner().catch(() => null) : null;
  const ui = uiVersion(settings, account, { query: uiQueryFromPath((await headers()).get("x-app-path")) });

  return (
    <html lang={locale} className={`${inter.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="soji-app min-h-full" data-ui={ui === "v2" ? "v2" : undefined}>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <UiVersionProvider value={ui}><TooltipProvider>{children}</TooltipProvider></UiVersionProvider>
          <Toaster richColors closeButton />
          {ui === "v2" && <ToasterV2 />}
          <PwaRegister />
        </ThemeProvider>
      </body>
    </html>
  );
}
