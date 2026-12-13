"use client";

import * as React from "react";
import { ChevronDown, Search, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { Input } from "@/components/app/v2/ui/field";
import { Segmented } from "@/components/app/v2/ui/segmented";
import { Menu, MenuContent, MenuItem, MenuRadioGroup, MenuRadioItem, MenuSeparator, MenuTrigger } from "@/components/app/v2/ui/menu";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import type { JobsQuery, JobsView } from "@/lib/app/jobs-query";

type C = (typeof JOBS_COPY)["en"];

export type JobsAlerts = {
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
};

/** Distill 2026-12-13: "Vagas IA" and "Remotas" are toggles (one at a time: each is still its own list underneath). */
export type JobsKind = "ai" | "remote";

/** The views the bar shows (Para ti · Todas · Guardadas); Vagas IA and Remotas read as Todas with their toggle on. */
export function barView(view: JobsView): JobsView {
  return view === "ai" || view === "remote" ? "all" : view;
}

/** The kind toggle that is on for a view (old `?view=ai|remote` links land here as Todas + the toggle). */
export function barKind(view: JobsView): JobsKind | null {
  return view === "ai" || view === "remote" ? view : null;
}

export type JobsQuickFilters = {
  /** País: one chosen country (null: every country; `multi`: the panel chose several, the trigger says how many). */
  country: {
    label: string;
    value: string | null;
    multi: number;
    options: { value: string; label: string; count: string }[];
    onChange: (code: string | null) => void;
  };
  onFresh: (on: boolean) => void;
  onKind: (kind: JobsKind | null) => void;
};

export type JobsToolbarProps = {
  c: C;
  views: JobsView[];
  query: JobsQuery;
  /** What the search box shows (typed text); the list follows `query.q` after the debounce. */
  search: string;
  onSearch: (text: string) => void;
  onView: (view: JobsView) => void;
  /** "Filtros · N": the filters behind the panel only (the quick ones show their own state). */
  filterCount: number;
  /** APP-553: opens the filter panel (Só as que posso, Origem, cidade… visto; Alertas below 900 px). */
  onOpenFilters: () => void;
  quick: JobsQuickFilters;
};

/** A quick filter: a small secondary button that stays pressed (brand-soft) while on. */
function Toggle({ on, onChange, children }: { on: boolean; onChange: (on: boolean) => void; children: React.ReactNode }) {
  return (
    <Button variant="secondary" size="sm" aria-pressed={on} className="aria-pressed:border-transparent! aria-pressed:bg-v2-brand-soft! aria-pressed:text-v2-brand-text!" onClick={() => onChange(!on)}>
      {children}
    </Button>
  );
}

/**
 * Vagas bar (APP-516; distill 2026-12-13, Pedro): what I see (3 views: Para ti · Todas · Guardadas) is separate from how
 * I narrow it. First line: view · search · Filtros. Second line, the quick filters: País, Novas esta semana, Vagas IA,
 * Remotas; everything else stays behind Filtros (the panel). Narrow (< 560 px of App width): the view takes the whole
 * first line; the quick filters wrap.
 */
export function JobsToolbar({ c, views, query, search, onSearch, onView, filterCount, onOpenFilters, quick }: JobsToolbarProps) {
  const t = c.v2.bar;
  const kind = barKind(query.view);
  const ct = quick.country;
  const countryText = ct.multi > 1 ? `${ct.label} · ${ct.multi}` : ct.value ? (ct.options.find((o) => o.value === ct.value)?.label ?? ct.value) : ct.label;
  return (
    <div className="flex flex-col gap-2" data-slot="jobs-toolbar">
      <div className="flex flex-wrap items-center gap-2">
        {/* v3 level C: on desktop the views live in the shell's context column (v3-dup hides this copy there). */}
        <div className="v3-dup min-w-0 max-w-full @max-[560px]/app:basis-full">
          <Segmented<JobsView>
            block
            options={views.map((v) => ({ value: v, label: t.views[v] }))}
            value={barView(query.view)}
            onChange={onView}
            ariaLabel={t.viewLabel}
          />
        </div>
        {/* Search and Filtros stay together (QA M4): when the three do not fit, the view takes its own line. */}
        <div className="flex min-w-[min(100%,20rem)] flex-1 items-center gap-2">
          <Input
            // type="text" + role="searchbox": a native search field draws its own × next to ours.
            type="text"
            role="searchbox"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            className="min-w-0 flex-1 md:max-w-[360px] @max-[560px]/app:max-w-none"
            icon={<Search />}
            value={search}
            maxLength={80}
            placeholder={t.search}
            aria-label={t.searchLabel}
            onChange={(e) => onSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && search) {
                e.preventDefault();
                e.stopPropagation();
                onSearch("");
              }
            }}
            onClear={() => onSearch("")}
            clearLabel={t.clearSearch}
          />
          {/* APP-553: Filtros opens the filter panel (a Sheet: right side on wide screens, full screen on phones). */}
          <Button variant="secondary" onClick={onOpenFilters} aria-haspopup="dialog" data-filters-open="">
            <SlidersHorizontal aria-hidden="true" />
            {filterCount ? t.filtersCount.replace("{n}", String(filterCount)) : t.filters}
          </Button>
        </div>
      </div>
      {/* Phones: one line that scrolls sideways (never a second row of toggles); 2 px inset keeps the focus ring whole. */}
      <div role="group" aria-label={t.quickLabel} className="-m-0.5 flex flex-wrap items-center gap-2 p-0.5 *:shrink-0 @max-[560px]/app:flex-nowrap @max-[560px]/app:overflow-x-auto [scrollbar-width:none]">
        <Menu>
          <MenuTrigger asChild>
            <Button variant="secondary" size="sm" data-on={ct.value || ct.multi ? "" : undefined} className="data-on:border-transparent! data-on:bg-v2-brand-soft! data-on:text-v2-brand-text!">
              {countryText}
              <ChevronDown aria-hidden="true" />
            </Button>
          </MenuTrigger>
          <MenuContent align="start" className="max-h-[min(60vh,420px)] overflow-y-auto">
            <MenuRadioGroup value={ct.multi > 1 ? "" : (ct.value ?? "*")} onValueChange={(v) => ct.onChange(v === "*" ? null : v)}>
              <MenuRadioItem value="*">{t.countryAll}</MenuRadioItem>
              {ct.options.map((o) => (
                <MenuRadioItem key={o.value} value={o.value}>
                  <span className="flex w-full items-baseline justify-between gap-4">
                    <span>{o.label}</span>
                    <span className="v2-meta num">{o.count}</span>
                  </span>
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
            <MenuSeparator />
            <MenuItem onSelect={onOpenFilters}>{t.countryMore}</MenuItem>
          </MenuContent>
        </Menu>
        <Toggle on={query.fresh} onChange={quick.onFresh}>
          {t.fresh}
        </Toggle>
        <Toggle on={kind === "ai"} onChange={(on) => quick.onKind(on ? "ai" : null)}>
          {t.views.ai}
        </Toggle>
        <Toggle on={kind === "remote"} onChange={(on) => quick.onKind(on ? "remote" : null)}>
          {t.views.remote}
        </Toggle>
      </div>
    </div>
  );
}
