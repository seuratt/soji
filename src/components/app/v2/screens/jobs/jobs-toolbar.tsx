"use client";

import * as React from "react";
import { Lock, Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { Input } from "@/components/app/v2/ui/field";
import { Segmented } from "@/components/app/v2/ui/segmented";
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@/components/app/v2/ui/menu";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import type { JobsOrigin, JobsQuery, JobsView } from "@/lib/app/jobs-query";

type C = (typeof JOBS_COPY)["en"];

export type JobsAlerts = {
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
};

export type JobsToolbarProps = {
  c: C;
  views: JobsView[];
  query: JobsQuery;
  /** What the search box shows (typed text); the list follows `query.q` after the debounce. */
  search: string;
  onSearch: (text: string) => void;
  onView: (view: JobsView) => void;
  onFilters: (
    patch: Partial<Pick<JobsQuery, "can" | "fresh" | "origin">>,
  ) => void;
  /** "Limpar filtros" at the end of the menu: filters only (the search has its own ×). */
  onClearFilters: () => void;
  filterCount: number;
  /** Paid plan: "Só as que posso" works. Free: it shows locked and opens the plan page (R4: explained, never grey). */
  scored: boolean;
  onLocked: () => void;
  hasTech: boolean;
  /** APP-549 · rows per origin (IA, Tech & Startups, Pelo mundo); an origin with 0 is not offered. */
  /**
   * APP-549 · counts per origin with the current view, filters and search (QA I3). `worldAtLeast`: the Worldwide count
   * is a lower bound ("1 200+"); `worldOn`: the account can reach Worldwide roles at all (the item stays while a search
   * finds none).
   */
  origins?: { soji: number; tech: number; world: number; worldAtLeast?: boolean; worldOn?: boolean };
  /** For the counts' digit grouping (same on the server and the browser). */
  locale?: string;
  /** Below 900 px the header shows no actions, so Alertas becomes the last group of Filtros (narrow only). */
  alerts?: JobsAlerts;
};

/**
 * Vagas bar (APP-516, PLANO §6 Vagas): what I see (Segmented view) is separate from how I narrow it (search + Filtros).
 * Wide: one line, view · search (max 360 px) · Filtros. Narrow (< 560 px of App width): the view takes the whole first
 * line (scrolls inside itself if it must), search and Filtros share the second.
 */
export function JobsToolbar(props: JobsToolbarProps) {
  const {
    c,
    views,
    query,
    search,
    onSearch,
    onView,
    onFilters,
    onClearFilters,
    filterCount,
    scored,
    onLocked,
    hasTech,
    origins,
    locale = "en",
    alerts,
  } = props;
  const fmt = new Intl.NumberFormat(locale === "pt" ? "pt-PT" : locale === "es" ? "es-ES" : "en");
  const count = (n: number) => c.v2.bar.originCount.replace("{n}", fmt.format(n));
  // The menu shows the origin group when more than one origin has roles (or when Tech exists, as before APP-549).
  const worldOn = !!origins && (origins.worldOn ?? origins.world > 0);
  const showOrigins = origins ? worldOn || hasTech || [origins.soji, origins.tech].filter((n) => n > 0).length > 1 : hasTech;
  const t = c.v2.bar;
  const keep = (e: Event) => e.preventDefault(); // checkbox and radio items keep the menu open
  return (
    <div className="flex flex-wrap items-center gap-2" data-slot="jobs-toolbar">
      <div className="min-w-0 @max-[560px]/app:basis-full">
        <Segmented<JobsView>
          block
          options={views.map((v) => ({ value: v, label: t.views[v] }))}
          value={query.view}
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
        <Menu>
          <MenuTrigger asChild>
            <Button variant="secondary">
              <SlidersHorizontal aria-hidden="true" />
              {filterCount
                ? t.filtersCount.replace("{n}", String(filterCount))
                : t.filters}
            </Button>
          </MenuTrigger>
          <MenuContent className="min-w-60">
            <MenuLabel>{t.filters}</MenuLabel>
            {scored ? (
              <MenuCheckboxItem
                checked={query.can}
                onSelect={keep}
                onCheckedChange={(on) => onFilters({ can: on === true })}
              >
                {t.can}
              </MenuCheckboxItem>
            ) : (
              <MenuItem icon={<Lock />} onSelect={onLocked}>
                {t.can} · {t.canLocked}
              </MenuItem>
            )}
            <MenuCheckboxItem
              checked={query.fresh}
              onSelect={keep}
              onCheckedChange={(on) => onFilters({ fresh: on === true })}
            >
              {t.fresh}
            </MenuCheckboxItem>
            {showOrigins && (
              <>
                <MenuSeparator />
                <MenuLabel>{t.origin}</MenuLabel>
                <MenuRadioGroup
                  value={query.origin ?? "any"}
                  onValueChange={(v) =>
                    onFilters({
                      origin: v === "any" ? null : (v as JobsOrigin),
                    })
                  }
                >
                  <MenuRadioItem value="any" onSelect={keep}>
                    {t.originAny}
                  </MenuRadioItem>
                  <MenuRadioItem value="soji" onSelect={keep}>
                    {t.originSoji}
                    {origins && <span className="v2-meta ml-auto pl-3 tabular-nums">{count(origins.soji)}</span>}
                  </MenuRadioItem>
                  {(!origins || origins.tech > 0 || hasTech) && (
                    <MenuRadioItem value="tech" onSelect={keep}>
                      {c.source.tech}
                      {origins && <span className="v2-meta ml-auto pl-3 tabular-nums">{count(origins.tech)}</span>}
                    </MenuRadioItem>
                  )}
                  {origins && worldOn && (
                    <MenuRadioItem value="world" onSelect={keep}>
                      {c.source.world}
                      <span className="v2-meta ml-auto pl-3 tabular-nums">
                        {count(origins.world)}
                        {origins.worldAtLeast ? "+" : ""}
                      </span>
                    </MenuRadioItem>
                  )}
                </MenuRadioGroup>
              </>
            )}
            {filterCount > 0 && (
              <>
                <MenuSeparator />
                <MenuItem icon={<X />} onSelect={onClearFilters}>
                  {t.clear}
                </MenuItem>
              </>
            )}
            {alerts && (
              <>
                <MenuSeparator className="v2-ph-narrow-item" />
                <MenuLabel className="v2-ph-narrow-item">
                  {t.alertsHeading}
                </MenuLabel>
                <MenuRadioGroup
                  value={alerts.value}
                  onValueChange={alerts.onChange}
                >
                  {alerts.options.map((o) => (
                    <MenuRadioItem
                      key={o.value}
                      value={o.value}
                      className="v2-ph-narrow-item"
                    >
                      {o.label}
                    </MenuRadioItem>
                  ))}
                </MenuRadioGroup>
              </>
            )}
          </MenuContent>
        </Menu>
      </div>
    </div>
  );
}
