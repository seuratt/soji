import { isAppAdmissionsOpen } from "@/lib/app/settings";
import { ondaBSite } from "@/lib/pro/onda-b-server";
import { ONDA_B_PRICE, eur, intlOf, savedPct, wasPrice } from "@/lib/pro/onda-b";
import { ONDA_B_APP, fillB, ondaBSiteCopy, withPrices } from "@/lib/pro/onda-b-copy";
import type { RegisterOndaB } from "@/components/app/v2/screens/auth/plan-summary";
import { entryJobRef } from "@/lib/app/preparation";
import { signupSrc } from "@/lib/app/signup-src";
import Link from "next/link";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { getAppSettings } from "@/lib/app/settings";
import { cvFirstLinks, siteLocaleOf } from "@/lib/app/cv-first/core";
import { appLocale, appPath } from "@/lib/app/copy";
import { APP_AUTH_COPY } from "@/lib/app/copy-auth";
import { getLearner } from "@/lib/academy/session";
import { AUTH_V2_COPY } from "@/lib/app/copy-auth-v2";
import { AuthHeading } from "@/components/app/v2/screens/auth/auth-shell";
import { RegisterFormV2 } from "@/components/app/v2/screens/auth/auth-forms";
import { RegisterPlanLine, RegisterPlanSummary } from "@/components/app/v2/screens/auth/plan-summary";
import { CodeAuthForm } from "@/components/app/v2/screens/auth/code-auth";
import { usingSupabaseAuth } from "@/lib/app/supabase-auth";
import { invitesOn } from "@/lib/app/invites/service";
import { PRO_NORMAL } from "@/lib/pro/waves";
import { planPriceText } from "@/lib/pro/account-price";
import { parsePlanIntent } from "@/lib/pro/plan-intent";
import { passwordAuthOn } from "@/lib/app/password-auth";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const c = APP_AUTH_COPY[appLocale((await params).locale)];
  return { title: { absolute: c.register.title } };
}

/** Onda B (public, no account yet): the plan lines and the monthly price with the old one struck through. */
function registerOndaB(l: "en" | "pt" | "es", anchor: boolean): RegisterOndaB {
  const b = ONDA_B_APP[l].register;
  const site = ondaBSiteCopy(l);
  const intl = intlOf(l);
  const was = wasPrice("month", anchor);
  const pct = savedPct("month");
  return {
    plan2: b.plan2,
    plan3: withPrices(b.plan3, l, anchor),
    founder: b.founder,
    tag: { price: eur(ONDA_B_PRICE.month, intl), unit: site.plans.month.unit, was: was ? eur(was, intl) : null, wasLabel: was ? fillB(site.was, { was: eur(was, intl) }) : null, save: was && pct ? fillB(site.save, { pct }) : null },
  };
}

export default async function RegisterPage({ params, searchParams }: { searchParams: Promise<{ job?: string; ref?: string; plan?: string; src?: string; pw?: string }>; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const l = appLocale(locale);
  const sp = await searchParams;
  const job = entryJobRef(sp.job);
  // APP-554 phase 2: invite code from the link (only the format is checked here; the server checks the rest).
  const refCode = typeof sp.ref === "string" && /^[A-Z2-9]{8}$/.test(sp.ref) ? sp.ref : null;
  // /pro v3 (2026-12-11): the plan picked on the price cards (`plan=yearly`); a signed-in person goes straight to the Plan page.
  const plan = parsePlanIntent(sp.plan);
  const next = appPath(l, job ? `/prepare?job=${job}` : "");
  if (await getLearner()) redirect(plan === "year" && !job ? appPath(l, "/billing?plan=yearly") : next);
  // CV-first wizard (decision 17, 2026-12-16): with the switch fully on, every "Começar" lands on /start, in the site
  // language the person came from. A plan picked on /pro or an invite link keep this page.
  if (!plan && !refCode && sp.src !== "classic" && cvFirstLinks((await getAppSettings().catch(() => null)) ?? { cvFirst: "off" })) {
    const h = await headers();
    const site = siteLocaleOf(h.get("referer"), (await cookies()).get("NEXT_LOCALE")?.value, l, h.get("x-forwarded-host") ?? h.get("host"));
    redirect(`${site === "en" ? "" : `/${site}`}/start${job ? `?job=${encodeURIComponent(job)}` : ""}`);
  }
  const c = APP_AUTH_COPY[l];
  const intakeOpen = await isAppAdmissionsOpen();
  // The site terms carry the SOJI App subscription section (Onda 1, 2026-12-08; draft pending Pedro's approval).
  const legalHref = `${l === "en" ? "" : `/${l}`}/terms`;
  const pwq = sp.pw === "1" ? "pw=1" : "";
  const loginHref = job ? appPath(l, `/login?next=${encodeURIComponent(next)}${pwq ? `&${pwq}` : ""}`) : appPath(l, `/login${pwq ? `?${pwq}` : ""}`);
  // APP-534: v2 card, no upsell (the intro says what the account is for). Same action and honeypot.
  const v = AUTH_V2_COPY[l];
  // Code sign-in (Pedro 2026-12-13): the same e-mail → code form as the login (the code creates the account); the plan only
  // as one line, and only when coming from /pro with a plan picked.
  // Password sign-up (Pedro 17/12, switch password_auth): name, e-mail, password, confirmed by a link.
  const passwords = passwordAuthOn(await getAppSettings(), { query: sp.pw ?? null });
  if (usingSupabaseAuth() && intakeOpen && !passwords) {
    const prefix = l === "en" ? "" : `/${l}`;
    const b = plan ? await ondaBSite() : null;
    const from = b ? (b.on ? eur(ONDA_B_PRICE.pass, intlOf(l)) : planPriceText(PRO_NORMAL.month, l, "perMonth")) : null;
    return (
      <>
        <AuthHeading title={v.codeRegisterTitle} intro={v.codeIntro} />
        <CodeAuthForm
          c={c}
          v={v}
          locale={l}
          job={job}
          plan={plan}
          src={signupSrc(sp.src)}
          refCode={refCode}
          invites={await invitesOn().catch(() => false)}
          termsHref={legalHref}
          privacyHref={`${prefix}/privacy`}
          forgotHref={appPath(l, "/forgot")}
        />
        {from ? <RegisterPlanLine v={v} from={from} /> : null}
        <nav className="v2-auth-foot v3-auth-foot" aria-label={c.register.have}>
          <p className="v2-meta">
            {c.register.have}{" "}
            <Link className="v2-btn v2-btn--link" href={loginHref}>
              {c.register.login}
            </Link>
          </p>
        </nav>
      </>
    );
  }
  return (
    <>
      <AuthHeading title={c.register.title} intro={intakeOpen ? v.registerIntro : undefined} />
      {intakeOpen ? <RegisterPlanSummary v={v} price={plan === "year" ? planPriceText(PRO_NORMAL.year, l, "perYear") : planPriceText(PRO_NORMAL.month, l, "perMonth")} ondaB={(await ondaBSite()).on ? registerOndaB(l, (await ondaBSite()).settings.ondaBAnchor) : null} /> : null}
      {intakeOpen ? (
        <RegisterFormV2 c={c} v={v} locale={l} legalHref={legalHref} job={job} refCode={refCode} plan={plan} src={signupSrc(sp.src)} />
      ) : (
        <p role="status" className="v2-body">
          {v.paused}
        </p>
      )}
      <nav className="v2-auth-foot" aria-label={c.register.have}>
        <p className="v2-meta">
          {c.register.have}{" "}
          <Link className="v2-btn v2-btn--link" href={loginHref}>
            {c.register.login}
          </Link>
        </p>
      </nav>
    </>
  );
}
