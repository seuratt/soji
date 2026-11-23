"use client";

import { useState, useTransition } from "react";
import { Globe, MapPin } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { proSampleJobs } from "@/app/actions/pro-waitlist";
import { fill, type ProCopy } from "@/lib/pro/copy";
import type { SampleJob } from "@/lib/pro/sample";

type Option = { value: string; label: string };

/** After the seat is confirmed: pick a country (and a field) and see 3 open jobs the ad opens to that country (council 2026-11-16). */
export function SampleJobs({ c, token, locale, countries, fields, defaultCountry }: { c: ProCopy; token: string; locale: string; countries: Option[]; fields: Option[]; defaultCountry: string }) {
  const k = c.sample;
  const [country, setCountry] = useState(defaultCountry);
  const [field, setField] = useState("");
  const [jobs, setJobs] = useState<SampleJob[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const countryName = countries.find((o) => o.value === country)?.label ?? "";
  const select = "h-11 w-full rounded-xl border border-white/[0.14] bg-white/[0.035] px-3 text-sm text-text focus:border-accent/70 focus:outline-none";

  return (
    <section className="mt-14 rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-left sm:p-8" aria-labelledby="pro-sample-title">
      <h2 id="pro-sample-title" className="text-xl font-semibold tracking-[-0.02em]">
        {k.title}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-text-muted">{k.body}</p>
      <form
        className="mt-5 grid gap-3 sm:grid-cols-[1fr_1fr_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await proSampleJobs(token, locale, country, field);
            setFailed(r === null);
            setJobs(r ?? []);
          });
        }}
      >
        <label className="grid gap-1.5 text-[13px] text-text-muted">
          {k.country}
          <select value={country} onChange={(e) => setCountry(e.target.value)} className={select}>
            <option value="">{k.countryOther}</option>
            {countries.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-[13px] text-text-muted">
          {k.field}
          <select value={field} onChange={(e) => setField(e.target.value)} className={select}>
            <option value="">{k.fieldAny}</option>
            {fields.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={pending} className="h-11 self-end rounded-xl bg-white px-5 text-sm font-semibold text-[#09090b] hover:bg-white/90 disabled:opacity-70">
          {pending ? c.form.sending : k.button}
        </button>
      </form>
      <div aria-live="polite">
        {jobs && jobs.length > 0 && (
          <>
            <ul className="mt-6 flex flex-col gap-3">
              {jobs.map((j) => (
                <li key={j.slug}>
                  <Link href={`/jobs/${j.slug}`} className="block rounded-xl border border-white/10 p-4 hover:border-accent/50 hover:bg-white/[0.03]">
                    <span className="block font-medium">{j.title}</span>
                    <span className="mt-1 flex items-center gap-1.5 text-[13px] text-text-muted">
                      {j.company} ·{" "}
                      {j.reach === "country" ? <MapPin className="size-3.5 text-accent-strong" aria-hidden /> : <Globe className="size-3.5 text-accent-strong" aria-hidden />}
                      {j.reach === "country" && countryName ? fill(k.reachCountry, { country: countryName }) : k.reachWorld}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-text-muted">{k.note}</p>
          </>
        )}
        {jobs && jobs.length === 0 && <p className="mt-6 text-sm text-text-muted">{failed ? c.form.errors.server : k.empty}</p>}
      </div>
    </section>
  );
}
