import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { notFound } from "next/navigation";
import { ThemeProvider } from "next-themes";
import { appLocale } from "@/lib/app/copy";
import "../../(app)/app.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "strict-origin" };

export default async function PublicSupportLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (appLocale(locale) !== locale) notFound();
  return (
    <html lang={locale} className={inter.variable} suppressHydrationWarning>
      <body className="soji-app min-h-screen bg-background text-foreground">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <main className="mx-auto grid w-full max-w-2xl gap-5 px-4 py-8 sm:py-14">
            <p className="font-semibold tracking-tight">SOJI App</p>
            {children}
          </main>
        </ThemeProvider>
      </body>
    </html>
  );
}
