"use client";

import * as React from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { Input } from "@/components/app/v2/ui/field";
import { Segmented } from "@/components/app/v2/ui/segmented";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import type { JobsQuery, JobsView } from "@/lib/app/jobs-query";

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
  /** "Filtros · N": every filter group on (Mostrar, Origem and the APP-553 panel). */
  filterCount: number;
  /** APP-553: opens the filter panel (Só as que posso, Novas, Origem, país… visto; Alertas below 900 px). */
  onOpenFilters: () => void;
};

/**
 * Vagas bar (APP-516, PLANO §6 Vagas): what I see (Segmented view) is separate from how I narrow it (search + Filtros).
 * Wide: one line, view · search (max 360 px) · Filtros. Narrow (< 560 px of App width): the view takes the whole first
 * line (scrolls inside itself if it must), search and Filtros share the second. 04/12: up to 6 views (Para ti · Todas ·
 * Vagas IA · Remotas · Guardadas · Preparadas); when they and the search do not fit on one line the view wraps to its own
 * line, and below its own width it scrolls inside the track (the Segmented keeps the checked view in view). APP-553: Filtros opens the filter panel
 * (`JobsFilters`, a Sheet) instead of a menu.
 */
export function JobsToolbar({ c, views, query, search, onSearch, onView, filterCount, onOpenFilters }: JobsToolbarProps) {
  const t = c.v2.bar;
  return (
    <div className="flex flex-wrap items-center gap-2" data-slot="jobs-toolbar">
      {/* v3 level C: on desktop the views live in the shell's context column (v3-dup hides this copy there). */}
      <div className="v3-dup min-w-0 max-w-full @max-[560px]/app:basis-full">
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
        {/* APP-553: Filtros opens the filter panel (a Sheet: right side on wide screens, full screen on phones). */}
        <Button variant="secondary" onClick={onOpenFilters} aria-haspopup="dialog" data-filters-open="">
          <SlidersHorizontal aria-hidden="true" />
          {filterCount ? t.filtersCount.replace("{n}", String(filterCount)) : t.filters}
        </Button>
      </div>
    </div>
  );
}
