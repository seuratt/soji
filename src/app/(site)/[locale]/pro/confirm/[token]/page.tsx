import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { ConfirmSeat } from "@/components/pro/confirm-seat";
import { proCopy } from "@/lib/pro/copy";
import { viewToken } from "@/lib/pro/waitlist";
import { PRO_WAVES } from "@/lib/pro/waves";
import { SAMPLE_COUNTRIES } from "@/lib/pro/sample";
import { JOB_CATEGORIES, pick } from "@/lib/job-taxonomy";
import { countryFromHeaders } from "@/lib/pro/regions";
import { headers } from "next/headers";
import { readPublicLaunch } from "@/lib/app/settings";
import { launchCopy } from "@/lib/pro/launch";

/** Landing page of the founder-list confirmation e-mail. Private: never indexed, the token is never logged. */
export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string; token: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  return { title: proCopy(locale).confirm.metaTitle, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default async function ConfirmPage({ params }: { params: Params }) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const c = proCopy(locale);
  const initial = await viewToken(token);
  const fmt = new Intl.NumberFormat(locale === "pt" ? "pt-PT" : locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  const prices = Object.fromEntries(PRO_WAVES.map((w, i) => [i + 1, fmt.format(w.month / 100)]));
  // "pt" alone gives Brazilian names ("Quênia"); the site is European Portuguese.
  const region = new Intl.DisplayNames([locale === "pt" ? "pt-PT" : locale], { type: "region" });
  const coll = new Intl.Collator(locale);
  const countries = SAMPLE_COUNTRIES.map((iso) => ({ value: iso, label: region.of(iso) ?? iso })).sort((a, b) => coll.compare(a.label, b.label));
  const fields = JOB_CATEGORIES.map((f) => ({ value: f.slug, label: pick(f.name, locale) })).sort((a, b) => coll.compare(a.label, b.label));
  const ip = countryFromHeaders(await headers());
  const defaultCountry = ip && SAMPLE_COUNTRIES.includes(ip) ? ip : "";
  // Public launch: an expired link offers a new one (the /pro form is gone). Off, the page is unchanged.
  const resend = initial.state === "expired" && (await readPublicLaunch()) ? launchCopy(locale).resend : null;
  return (
    <Container>
      <ConfirmSeat c={c} token={token} initial={initial} prices={prices} total={PRO_WAVES[0].size} sample={{ locale, countries, fields, defaultCountry }} {...(resend ? { resend } : {})} />
    </Container>
  );
}
