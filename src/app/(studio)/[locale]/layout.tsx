import { Inter } from "next/font/google";
import { notFound } from "next/navigation";
import { ThemeProvider } from "next-themes";
import { routing } from "@/i18n/routing";
import { ToasterV2 } from "@/components/app/v2/ui/toast";
import "../../(app)/app.css";

/**
 * Root layout of the public CV Studio (/cv-review/editor, Pedro 2026-12-14): the App's own components and styles (v2
 * library) on a public page, like the support pages ((support)/[locale]/layout.tsx). Light by default (site visitors).
 */
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export default async function PublicStudioLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!(routing.locales as readonly string[]).includes(locale)) notFound();
  return (
    <html lang={locale} className={`${inter.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="soji-app min-h-full" data-ui="v2">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
          {children}
          <ToasterV2 />
        </ThemeProvider>
      </body>
    </html>
  );
}
