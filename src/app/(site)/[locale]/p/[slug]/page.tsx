import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { BadgeCheck } from "lucide-react";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { getAppSettings } from "@/lib/app/settings";
import { loadPublicProfile } from "@/lib/app/public-profile";
import { PUBLIC_PROFILE_COPY } from "@/lib/app/copy-public-profile";
import { appLocale } from "@/lib/app/copy";

export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string; slug: string }>;

async function load(slug: string) {
  if (!(await getAppSettings()).publicProfileEnabled) return null;
  return loadPublicProfile(slug.toLowerCase());
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const p = await load(slug);
  if (!p) return { robots: { index: false, follow: false } };
  return { title: p.headline ? `${p.name} · ${p.headline}` : p.name, robots: p.index ? { index: true, follow: false } : { index: false, follow: false } };
}

/** Public expert profile (spec 2026-11-18 §8). 404 unless the owner turned it on and the feature switch is on. */
export default async function PublicProfilePage({ params }: { params: Params }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const p = await load(slug);
  if (!p) notFound();
  const c = PUBLIC_PROFILE_COPY[appLocale(locale)].page;
  const langName = new Intl.DisplayNames([locale === "pt" ? "pt-PT" : locale], { type: "language" });
  return (
    <Container className="max-w-2xl py-16 sm:py-24">
      <h1 className="text-[clamp(30px,5vw,44px)] leading-tight font-semibold tracking-[-0.03em]">{p.name}</h1>
      {p.headline && <p className="mt-2 text-lg text-text-muted">{p.headline}</p>}
      <dl className="mt-10 grid gap-8">
        {p.skills.length > 0 && (
          <div>
            <dt className="text-sm font-semibold text-text-muted">{c.skills}</dt>
            <dd className="mt-2 flex flex-wrap gap-2">
              {p.skills.map((s) => (
                <span key={s} className="rounded-full border border-white/[0.14] px-3 py-1 text-sm">
                  {s}
                </span>
              ))}
            </dd>
          </div>
        )}
        {p.languages.length > 0 && (
          <div>
            <dt className="text-sm font-semibold text-text-muted">{c.languages}</dt>
            <dd className="mt-2 text-sm">{p.languages.map((x) => `${langName.of(x.code) ?? x.code}${x.level ? ` (${x.level})` : ""}`).join(" · ")}</dd>
          </div>
        )}
        {p.platforms.length > 0 && (
          <div>
            <dt className="text-sm font-semibold text-text-muted">{c.platforms}</dt>
            <dd className="mt-2 text-sm">{p.platforms.join(" · ")}</dd>
          </div>
        )}
        {p.certificate && (
          <div>
            <dt className="text-sm font-semibold text-text-muted">{c.certificate}</dt>
            <dd className="mt-2 flex items-center gap-2 text-sm">
              <BadgeCheck className="size-4 text-accent-strong" aria-hidden />
              <Link href={`/verify/${p.certificate.code}`} className="underline underline-offset-2">
                {c.verify}
              </Link>
            </dd>
          </div>
        )}
      </dl>
      <p className="mt-16 text-xs text-text-muted">{c.foot}</p>
    </Container>
  );
}
