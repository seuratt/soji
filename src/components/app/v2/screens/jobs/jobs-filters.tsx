"use client";

import * as React from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { Input } from "@/components/app/v2/ui/field";
import { Select } from "@/components/app/v2/ui/select";
import { Segmented } from "@/components/app/v2/ui/segmented";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/app/v2/ui/sheet";
import { FilterOption, FilterSection, FilterSubhead } from "@/components/app/v2/ui/filter-panel";
import { foldSearch } from "@/lib/app/jobs-query";
import { FILTER_AREAS, JOB_LEVELS, JOB_MODES, PAY_MINIMUMS, WORLDWIDE, type FacetCounts, type JobFilters, type PayPer } from "@/lib/app/job-filters";
import { SECTORS, WORK_TYPES } from "@/lib/app/profile-wizard";
import { VISA_STATES } from "@/lib/app/visa-status";
import type { JobFiltersCopy } from "@/lib/app/copy-job-filters";

export type JobsFiltersProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filters: JobFilters;
  onChange: (next: JobFilters) => void;
  onClear: () => void;
  counts: FacetCounts;
  /** Cities of the chosen countries (browser rows + the Worldwide snapshot), most first. */
  cities: { city: string; n: number }[];
  /** Rows shown with the current filters (the footer's "Ver N vagas"). */
  total: number;
  /** "N+" when Worldwide adds roles beyond the count (no exact Worldwide count). */
  totalAtLeast?: boolean;
  /** Worldwide counts left out (search, city or minimum on): said once, at the top. */
  noWorldCount?: boolean;
  /** Worldwide roles are in the list (their salary amounts are not counted, city counts ignore the other filters, QA M13). */
  worldIncluded?: boolean;
  /** The person's work rights (nationalities, authorisations): without them the visa section invites to fill the profile. */
  rights: ReadonlySet<string> | null;
  profileHref: string;
  v: JobFiltersCopy;
  locale: string;
  countryName: (code: string) => string;
  /** Sections before the APP-553 ones (Mostrar, Origem) and after them (Alertas below 900 px), built by the screen. */
  top?: React.ReactNode;
  bottom?: React.ReactNode;
};

const TOP = 8;

/**
 * Vagas › Filtros (APP-553): a `Sheet` with sections (right side on wide screens, full screen on phones). Every change
 * applies at once (the URL and the list follow; each change is a history entry, so "back" undoes it); the footer says how
 * many roles are shown and closes. Counts: each option with the other filters applied (`facetCounts`).
 */
export function JobsFilters({ open, onOpenChange, filters: f, onChange, onClear, counts, cities, total, totalAtLeast, noWorldCount, rights, profileHref, v, locale, countryName, top, bottom, worldIncluded = false }: JobsFiltersProps) {
  const nf = React.useMemo(() => new Intl.NumberFormat(locale === "pt" ? "pt-PT" : locale === "es" ? "es-ES" : "en"), [locale]);
  const fmt = (n: number | undefined) => nf.format(n ?? 0);
  const toggle = <K extends "countries" | "modes" | "kinds" | "areas" | "sectors" | "levels" | "visa">(k: K, value: JobFilters[K][number], on: boolean) => {
    const cur = f[k] as string[];
    const next = on ? [...cur.filter((x) => x !== value), value] : cur.filter((x) => x !== value);
    const patch = { ...f, [k]: next } as JobFilters;
    // A city belongs to the chosen countries.
    if (k === "countries" && !next.length) patch.city = null;
    onChange(patch);
  };
  const totalText = v.apply.replace("{n}", fmt(total) + (totalAtLeast ? "+" : ""));
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent aria-describedby="jf-desc">
        <SheetHeader closeLabel={v.close}>
          <SheetTitle>{v.title}</SheetTitle>
          <SheetDescription id="jf-desc" aria-live="polite">
            {v.results.replace("{n}", fmt(total) + (totalAtLeast ? "+" : ""))}
          </SheetDescription>
        </SheetHeader>
        <SheetBody>
          {noWorldCount && <p className="v2-caption mb-3">{v.noWorldCount}</p>}
          {top}
          <CountrySection f={f} counts={counts} rights={rights} v={v} fmt={fmt} countryName={countryName} onToggle={(c, on) => toggle("countries", c, on)} />
          <FilterSection title={v.sections.city} active={f.city ? 1 : 0} activeLabel={v.activeSr} defaultOpen={!!f.countries.length}>
            {f.countries.filter((c) => c !== WORLDWIDE).length ? (
              <div className="p-1">
                <Select
                  aria-label={v.sections.city}
                  value={f.city ?? "__any"}
                  onValueChange={(val) => onChange({ ...f, city: val === "__any" ? null : val })}
                  options={[{ value: "__any", label: v.cityAny }, ...withChosen(cities, f.city).map((c) => ({ value: c.city, label: `${c.city} · ${fmt(c.n)}` }))]}
                />
                {worldIncluded && <p className="v2-caption pt-1">{v.cityCountsNote}</p>}
              </div>
            ) : (
              <p className="v2-caption p-1">{v.cityHint}</p>
            )}
          </FilterSection>
          <FilterSection title={v.sections.mode} active={f.modes.length} activeLabel={v.activeSr}>
            {JOB_MODES.map((m) => (
              <FilterOption key={m} label={v.modes[m]} count={fmt(counts.mode[m])} checked={f.modes.includes(m)} onCheckedChange={(on) => toggle("modes", m, on)} />
            ))}
          </FilterSection>
          <FilterSection title={v.sections.kind} active={f.kinds.length} activeLabel={v.activeSr}>
            {WORK_TYPES.map((k) => (
              <FilterOption key={k} label={v.kinds[k]} count={fmt(counts.kind[k])} checked={f.kinds.includes(k)} onCheckedChange={(on) => toggle("kinds", k, on)} />
            ))}
          </FilterSection>
          <LongSection title={v.sections.area} keys={FILTER_AREAS} labels={v.areas} counts={counts.area} chosen={f.areas} fmt={fmt} v={v} onToggle={(k, on) => toggle("areas", k, on)} />
          <LongSection title={v.sections.sector} keys={SECTORS} labels={v.sectors} counts={counts.sector} chosen={f.sectors} fmt={fmt} v={v} onToggle={(k, on) => toggle("sectors", k, on)} defaultOpen={false} />
          <FilterSection title={v.sections.level} active={f.levels.length} activeLabel={v.activeSr}>
            {JOB_LEVELS.map((l) => (
              <FilterOption key={l} label={v.levels[l]} count={fmt(counts.level[l])} checked={f.levels.includes(l)} onCheckedChange={(on) => toggle("levels", l, on)} />
            ))}
          </FilterSection>
          <PaySection f={f} counts={counts} v={v} fmt={fmt} onChange={onChange} minCounts={!worldIncluded} />
          <FilterSection title={v.sections.visa} active={f.visa.length} activeLabel={v.activeSr}>
            {/* Lead 01/12: "Com apoio de visto" for everyone; the person's 4 states only when nationality / authorisation are known. */}
            <FilterOption label={v.visaSupport} count={fmt(counts.visa.support)} checked={f.visa.includes("support")} onCheckedChange={(on) => toggle("visa", "support", on)} />
            {rights ? (
              <>
                {VISA_STATES.map((st) => (
                  <FilterOption key={st} label={v.visaStates[st]} count={fmt(counts.visa[st])} checked={f.visa.includes(st)} onCheckedChange={(on) => toggle("visa", st, on)} />
                ))}
                <p className="v2-caption px-1 pt-1">{v.visaRule}</p>
              </>
            ) : (
              <div className="v2-finvite">
                <p>{v.visaInvite}</p>
                <Button variant="secondary" size="sm" asChild>
                  <Link href={profileHref}>{v.visaInviteCta}</Link>
                </Button>
              </div>
            )}
          </FilterSection>
          {bottom}
        </SheetBody>
        <SheetFooter>
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={onClear}>
              {v.clearAll}
            </Button>
            <Button className="flex-1" onClick={() => onOpenChange(false)}>
              {totalText}
            </Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

const withChosen = (list: { city: string; n: number }[], chosen: string | null) => (chosen && !list.some((c) => c.city === chosen) ? [{ city: chosen, n: 0 }, ...list] : list);

/** Countries grouped by visa ("Sem visto para ti" / "Precisas de visto") when the person's rights are known. */
function CountrySection({ f, counts, rights, v, fmt, countryName, onToggle }: { f: JobFilters; counts: FacetCounts; rights: ReadonlySet<string> | null; v: JobFiltersCopy; fmt: (n?: number) => string; countryName: (c: string) => string; onToggle: (c: string, on: boolean) => void }) {
  const [find, setFind] = React.useState("");
  const [all, setAll] = React.useState(false);
  const codes = React.useMemo(() => {
    const set = new Set([...Object.keys(counts.country).filter((c) => c !== WORLDWIDE && counts.country[c] > 0), ...f.countries.filter((c) => c !== WORLDWIDE)]);
    return [...set].sort((a, b) => (counts.country[b] ?? 0) - (counts.country[a] ?? 0) || countryName(a).localeCompare(countryName(b)));
  }, [counts.country, f.countries, countryName]);
  const needle = foldSearch(find.trim());
  const shown = needle ? codes.filter((c) => foldSearch(countryName(c)).includes(needle) || c.toLowerCase() === needle) : codes;
  const option = (c: string) => (
    <FilterOption
      key={c}
      label={countryName(c)}
      hint={counts.countrySponsors[c] ? (counts.countrySponsors[c] === 1 ? v.countrySponsorsOne : v.countrySponsors.replace("{n}", fmt(counts.countrySponsors[c]))) : undefined}
      count={fmt(counts.country[c])}
      checked={f.countries.includes(c)}
      onCheckedChange={(on) => onToggle(c, on)}
    />
  );
  const cap = (list: string[]) => (all || needle ? list : list.slice(0, TOP));
  const free = rights ? shown.filter((c) => rights.has(c)) : [];
  const visa = rights ? shown.filter((c) => !rights.has(c)) : shown;
  const hidden = !all && !needle && (rights ? free.length > TOP || visa.length > TOP : visa.length > TOP);
  return (
    <FilterSection title={v.sections.country} active={f.countries.length} activeLabel={v.activeSr}>
      <div className="p-1">
        <Input type="text" role="searchbox" icon={<Search />} value={find} onChange={(e) => setFind(e.target.value)} onClear={() => setFind("")} placeholder={v.countrySearch} aria-label={v.countrySearch} maxLength={40} />
      </div>
      {!needle && (
        <FilterOption label={v.worldwide} count={fmt(counts.country[WORLDWIDE])} checked={f.countries.includes(WORLDWIDE)} onCheckedChange={(on) => onToggle(WORLDWIDE, on)} />
      )}
      {rights ? (
        <>
          {free.length > 0 && <FilterSubhead>{v.noVisaFree}</FilterSubhead>}
          {cap(free).map(option)}
          {visa.length > 0 && <FilterSubhead>{v.needVisa}</FilterSubhead>}
          {cap(visa).map(option)}
        </>
      ) : (
        cap(visa).map(option)
      )}
      {needle && !shown.length && <p className="v2-caption p-1">{v.countryEmpty}</p>}
      {(hidden || all) && !needle && (
        <div className="p-1">
          <Button variant="link" size="sm" aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? v.moreLess.less : v.moreLess.more.replace("{n}", fmt(codes.length))}
          </Button>
        </div>
      )}
    </FilterSection>
  );
}

/** Area and sector: the options with roles (or chosen), most first; the first 8 and "Ver todos". */
function LongSection<K extends string>({ title, keys, labels, counts, chosen, fmt, v, onToggle, defaultOpen = true }: { title: string; keys: readonly K[]; labels: Record<K, string>; counts: Record<string, number>; chosen: K[]; fmt: (n?: number) => string; v: JobFiltersCopy; onToggle: (k: K, on: boolean) => void; defaultOpen?: boolean }) {
  const [all, setAll] = React.useState(false);
  const list = keys.filter((k) => (counts[k] ?? 0) > 0 || chosen.includes(k)).sort((a, b) => (counts[b] ?? 0) - (counts[a] ?? 0));
  const shown = all ? list : list.slice(0, TOP);
  return (
    <FilterSection title={title} active={chosen.length} activeLabel={v.activeSr} defaultOpen={defaultOpen}>
      {shown.map((k) => (
        <FilterOption key={k} label={labels[k]} count={fmt(counts[k])} checked={chosen.includes(k)} onCheckedChange={(on) => onToggle(k, on)} />
      ))}
      {list.length > TOP && (
        <div className="p-1">
          <Button variant="link" size="sm" aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? v.moreLess.less : v.moreLess.more.replace("{n}", fmt(list.length))}
          </Button>
        </div>
      )}
    </FilterSection>
  );
}

function PaySection({ f, counts, v, fmt, onChange, minCounts }: { f: JobFilters; counts: FacetCounts; v: JobFiltersCopy; fmt: (n?: number) => string; onChange: (next: JobFilters) => void; /** QA M13: no counts on the minimums when Worldwide roles (no amounts in the summary) are in the list. */ minCounts: boolean }) {
  const currencies = [...new Set([f.cur, "EUR", "USD", "GBP", ...Object.keys(counts.pay.currencies).filter((c) => c)])];
  const sym = (n: number) => `${fmt(n)} ${f.cur}`;
  return (
    <FilterSection title={v.sections.pay} active={f.pay || f.min != null ? 1 : 0} activeLabel={v.activeSr}>
      <FilterOption label={v.payOnly} count={fmt(counts.pay.any)} checked={f.pay || f.min != null} onCheckedChange={(on) => onChange({ ...f, pay: on, min: on ? f.min : null })} />
      <div className="v2-fpay">
        <Segmented<PayPer>
          size="sm"
          ariaLabel={v.payMin}
          value={f.per}
          onChange={(per) => onChange({ ...f, per, min: null })}
          options={[
            { value: "year", label: v.payPer.year },
            { value: "hour", label: v.payPer.hour },
          ]}
        />
        <Select
          aria-label={v.payCurrency}
          value={f.cur}
          onValueChange={(cur) => onChange({ ...f, cur })}
          options={currencies.map((c) => ({ value: c, label: minCounts && counts.pay.currencies[c] ? `${c} · ${fmt(counts.pay.currencies[c])}` : c }))}
        />
        <Select
          aria-label={`${v.payMin} ${v.payPer[f.per]}`}
          value={f.min == null ? "__any" : String(f.min)}
          onValueChange={(val) => onChange({ ...f, min: val === "__any" ? null : Number(val), pay: val === "__any" ? f.pay : true })}
          options={[{ value: "__any", label: v.payAny }, ...PAY_MINIMUMS[f.per].map((m) => ({ value: String(m), label: `≥ ${sym(m)}${minCounts && counts.pay.min[String(m)] != null ? ` · ${fmt(counts.pay.min[String(m)])}` : ""}` }))]}
        />
      </div>
      <p className="v2-caption px-1">{v.payNoConvert.replace("{cur}", f.cur)}</p>
    </FilterSection>
  );
}
