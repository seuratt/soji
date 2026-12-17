import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Container } from "./container";

export function SiteFooter() {
  const t = useTranslations("footer");
  const tp = useTranslations("payIndex");
  const tod = useTranslations("openData");
  const tn = useTranslations("nav");
  const tpl = useTranslations("platforms");

  return (
    <footer className="border-t border-line-dark bg-ink text-text-inverse">
      <Container className="py-12">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <Image
              src="/logos/soji-wordmark-white.png"
              alt="SOJI"
              width={200}
              height={138}
              className="h-10 w-auto"
            />
            <p className="mt-3 max-w-sm text-sm text-text-inverse-muted">{t("tagline")}</p>
          </div>

          <div>
            <p id="footer-jobs" className="text-sm font-semibold text-text-inverse">{t("jobs")}</p>
            <nav aria-labelledby="footer-jobs">
            <ul className="mt-3 space-y-2 text-sm text-text-inverse-muted">
              <li>
                <Link href="/jobs" className="hover:text-text-inverse">
                  {t("jobs")}
                </Link>
              </li>
              <li>
                <Link href="/blog" className="hover:text-text-inverse">
                  {t("guides")}
                </Link>
              </li>
              <li>
                <Link href="/pay-index" className="hover:text-text-inverse">
                  {tp("footerLink")}
                </Link>
              </li>
              <li>
                <Link href="/platforms" className="hover:text-text-inverse">
                  {tpl("footerLink")}
                </Link>
              </li>
              <li>
                <Link href="/open-data" className="hover:text-text-inverse">
                  {tod("footerLink")}
                </Link>
              </li>
              <li>
                <a href="/feed/jobs.xml" className="hover:text-text-inverse">
                  RSS
                </a>
              </li>
              <li>
                <Link href="/freelance-calculator" className="hover:text-text-inverse">
                  {tn("calculator")}
                </Link>
              </li>
              <li>
                <Link href="/tools" className="hover:text-text-inverse">
                  {tn("tools")}
                </Link>
              </li>
            </ul>
            </nav>
          </div>

          <div>
            <p id="footer-legal" className="text-sm font-semibold text-text-inverse">{t("legal")}</p>
            <nav aria-labelledby="footer-legal">
            <ul className="mt-3 space-y-2 text-sm text-text-inverse-muted">
              <li>
                <Link href="/about" className="hover:text-text-inverse">
                  {t("about")}
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-text-inverse">
                  {t("privacy")}
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-text-inverse">
                  {t("terms")}
                </Link>
              </li>
              <li>
                {/* Pedro, 2026-12-17 (SEO audit): one discreet link to the B2B page; never from job pages or the newsletter. */}
                <Link href="/data-partners" className="hover:text-text-inverse">
                  {t("forCompanies")}
                </Link>
              </li>
            </ul>
            </nav>
          </div>
        </div>

        <div className="mt-10 border-t border-line-dark pt-6">
          <p className="max-w-3xl text-xs leading-relaxed text-text-inverse-muted">
            {t("disclosure")}
          </p>
          {/* Pedro, 2026-12-15: who makes SOJI, next to the copyright (same wording as the /pro FAQ line). */}
          <div className="mt-4 flex flex-col gap-1 text-xs text-text-inverse-muted sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between sm:gap-4">
            <p>© {new Date().getFullYear()} SOJI. {t("rights")}</p>
            <p>
              {t("madeBy")}{" "}
              <Link href="/about" className="underline underline-offset-2 hover:text-text-inverse">
                {t("aboutSoji")}
              </Link>
            </p>
          </div>
        </div>
      </Container>
    </footer>
  );
}
