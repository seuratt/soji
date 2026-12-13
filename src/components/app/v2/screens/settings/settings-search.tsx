"use client";

/**
 * App v3 · search in Definições (Pedro, 2026-12-13, OpenBot's settings search): typing hides the sections that do not
 * contain the words (title, labels, hints), accents and case ignored. v3 only; nothing changes for v2.
 */
import * as React from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/app/v2/ui/field";
import { useV3 } from "@/components/app/v2/hooks/use-v3";
import { SHELL_V3_COPY } from "@/lib/app/copy-shell-v3";
import { appLocale } from "@/lib/app/copy";

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Every word of the query appears in the text (any order). Empty query matches all. */
export function settingsMatch(text: string, q: string): boolean {
  const words = fold(q).split(" ").filter(Boolean);
  if (!words.length) return true;
  const t = fold(text);
  return words.every((w) => t.includes(w));
}

export function SettingsSearch({ locale, scope }: { locale: string; scope: React.RefObject<HTMLElement | null> }) {
  const on = useV3();
  const c = SHELL_V3_COPY[appLocale(locale)].settingsSearch;
  const [q, setQ] = React.useState("");
  const [none, setNone] = React.useState(false);
  // Filters on each keystroke (event-driven): the sections belong to other components, only their `hidden` changes.
  const apply = (next: string) => {
    setQ(next);
    const root = scope.current;
    if (!root) return;
    let shown = 0;
    for (const s of root.querySelectorAll<HTMLElement>("section.v2-section")) {
      const hit = settingsMatch(s.textContent ?? "", next);
      s.hidden = !hit;
      if (hit) shown++;
    }
    setNone(!!next.trim() && shown === 0);
  };
  React.useEffect(() => {
    const root = scope.current;
    return () => root?.querySelectorAll<HTMLElement>("section.v2-section").forEach((s) => (s.hidden = false));
  }, [scope]);
  if (!on) return null;
  return (
    <div className="v3-settings-search" role="search">
      <Input
        icon={<Search aria-hidden="true" />}
        aria-label={c.label}
        placeholder={c.placeholder}
        value={q}
        autoComplete="off"
        onChange={(e) => apply(e.target.value)}
        onClear={() => apply("")}
        onKeyDown={(e) => e.key === "Escape" && apply("")}
      />
      {none && (
        <p className="v2-body v3-settings-search-empty" role="status">
          {c.empty.replace("{q}", q.trim())}
        </p>
      )}
    </div>
  );
}
